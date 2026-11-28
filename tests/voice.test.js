import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeConfig } from '../lib/defaults.js';
import { runProcess } from '../lib/process.js';
import { assistantText, speechText } from '../lib/text.js';
import { validateWave } from '../lib/wav.js';
import { synthesize as commandTts } from '../lib/tts/command.js';
import { createParakeetProvider } from '../lib/stt/parakeet.js';

function wave(sampleRate = 16000, channels = 1, bits = 16, frames = 1600) {
  const dataBytes = frames * channels * bits / 8;
  const bytes = Buffer.alloc(44 + dataBytes);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVE', 8); bytes.write('fmt ', 12);
  bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(channels, 22);
  bytes.writeUInt32LE(sampleRate, 24); bytes.writeUInt32LE(sampleRate * channels * bits / 8, 28);
  bytes.writeUInt16LE(channels * bits / 8, 32); bytes.writeUInt16LE(bits, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(dataBytes, 40);
  return bytes;
}

async function temporary(run) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-voice-test-'));
  try { return await run(root); } finally { await rm(root, { recursive: true, force: true }); }
}

test('canonical WAV is accepted and malformed input is refused', () => {
  const audio = wave();
  assert.deepEqual(validateWave(audio, 1), { encoding: 1, channels: 1, sampleRate: 16000, bits: 16, dataBytes: 3200, audioSeconds: 0.1 });
  assert.throws(() => validateWave(wave(44100), 1), { code: 'INVALID_AUDIO' });
  assert.throws(() => validateWave(wave(16000, 2), 1), { code: 'INVALID_AUDIO' });
  assert.throws(() => validateWave(audio.subarray(0, 43), 1), { code: 'INVALID_AUDIO' });
  assert.throws(() => validateWave(wave(16000, 1, 16, 16001), 1), { code: 'INVALID_AUDIO' });
});

test('Markdown cleanup keeps prose and removes code syntax', () => {
  const text = speechText('# Title\n\n**Hello** `world` [link](https://example.test).\n\n```js\nconsole.log("no")\n```\n\n- item', 200);
  assert.equal(text, 'Title\n\nHello world link.\nitem');
  assert.equal(assistantText([{ type: 'text', text: 'one' }, { type: 'tool-call' }, { type: 'text', text: 'two' }]), 'one\n\ntwo');
  assert.equal(Array.from(speechText('abcdef', 4)).length, 4);
});

test('bounded process runner joins stdin/stdout and cancellation', async () => {
  const result = await runProcess(process.execPath, ['-e', 'process.stdin.pipe(process.stdout)'], { input: Buffer.from('hello'), timeoutMs: 5000 });
  assert.equal(result.stdout.toString(), 'hello');
  const controller = new AbortController();
  const pending = runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { signal: controller.signal, timeoutMs: 5000 });
  controller.abort();
  await assert.rejects(pending, { code: 'ABORT_ERR' });
});

test('command TTS adapter accepts a WAV-producing executable', async () => {
  const config = normalizeConfig({
    ttsCommand: process.execPath,
    ttsCommandArgs: ['-e', 'let b="";process.stdin.on("data",c=>b+=c);process.stdin.on("end",()=>{const w=Buffer.alloc(44);w.write("RIFF");w.write("WAVE",8);process.stdout.write(w)})'],
    synthesisTimeoutMs: 5000,
  });
  const result = await commandTts(config, { text: 'hello' }, new AbortController().signal);
  assert.equal(result.engine, 'command');
  assert.equal(result.bytes.toString('ascii', 0, 4), 'RIFF');
});

test('Parakeet provider prepares a persistent worker and resolves matching responses', async () => temporary(async root => {
  const model = join(root, 'model');
  await mkdir(model);
  for (const name of ['nemo128.onnx', 'encoder-model.int8.onnx', 'decoder_joint-model.int8.onnx', 'vocab.txt']) await writeFile(join(model, name), 'fixture');
  const worker = join(root, 'worker.mjs');
  await writeFile(worker, `
import readline from 'node:readline';
const rl=readline.createInterface({input:process.stdin});
console.log(JSON.stringify({type:'ready'}));
rl.on('line',line=>{const r=JSON.parse(line);console.log(JSON.stringify({type:'result',id:r.id,text:'bonjour',audioSeconds:.1,inferenceSeconds:.01}))});
`);
  const config = normalizeConfig({ parakeetExecutable: process.execPath, parakeetModelDirectory: model, parakeetThreads: 1, synthesisTimeoutMs: 5000, maxDurationSeconds: 1 });
  // The provider owns its argv; use a small executable wrapper script for the fixture.
  const wrapper = join(root, 'worker.sh');
  await writeFile(wrapper, `#!/bin/sh\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(worker)}\n`, { mode: 0o755 });
  config.parakeetExecutable = wrapper;
  const provider = createParakeetProvider(config);
  try {
    const transcript = await provider.transcribe({ audio: wave(), language: 'auto' }, new AbortController().signal);
    assert.equal(transcript.text, 'bonjour');
    assert.equal(transcript.audioSeconds, 0.1);
  } finally { await provider.cancel(); }
}));
