import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreamingManager, MAX_STREAM_CHUNKS, MAX_STREAM_CHUNK_BYTES, STREAM_SAMPLE_RATE } from '../lib/stt/streaming.js';
import { encodePcm16Wave, validateWave } from '../lib/wav.js';

const config = { maxAudioBytes: 4 * 1024 * 1024, maxDurationSeconds: 60 };
const signal = new AbortController().signal;
const pcm = (seconds = 1) => Buffer.alloc(Math.round(seconds * STREAM_SAMPLE_RATE) * 2);

function fixture(options = {}) {
  const calls = [];
  const provider = {
    info: { languages: ['auto', 'fr'] },
    async transcribe(input, abort) {
      abort.throwIfAborted();
      const audio = validateWave(input.audio, 60);
      calls.push({ audio: audio.audioSeconds, language: input.language, bytes: input.audio.length });
      if (options.defer) return await options.defer(calls.length, abort);
      return { text: `transcription ${calls.length}`, audioSeconds: audio.audioSeconds, inferenceSeconds: 0.01 };
    },
  };
  const manager = createStreamingManager({ provider, config: options.config ?? config, maxSessions: options.maxSessions, idleMs: options.idleMs });
  return { manager, calls, provider };
}

test('PCM16 WAV encoding is canonical and preserves signed samples', () => {
  const source = Buffer.from([0x00, 0x80, 0xff, 0x7f, 0x34, 0x12]);
  const wave = encodePcm16Wave(source);
  assert.deepEqual(validateWave(wave, 1), { encoding: 1, channels: 1, sampleRate: 16000, bits: 16, dataBytes: 6, audioSeconds: 6 / 2 / 16000 });
  assert.equal(wave.readInt16LE(44), -32768);
  assert.equal(wave.readInt16LE(46), 32767);
  assert.equal(wave.readInt16LE(48), 0x1234);
  assert.throws(() => encodePcm16Wave(Buffer.alloc(0)), { code: 'INVALID_AUDIO' });
  assert.throws(() => encodePcm16Wave(Buffer.alloc(3)), { code: 'INVALID_AUDIO' });
  const maximum = encodePcm16Wave(Buffer.alloc(8 * 1024 * 1024 - 44));
  assert.equal(maximum.length, 8 * 1024 * 1024);
  assert.equal(validateWave(maximum, 300).dataBytes, 8 * 1024 * 1024 - 44);
  assert.throws(() => encodePcm16Wave(Buffer.alloc(8 * 1024 * 1024 - 43)), { code: 'INVALID_AUDIO' });
});

test('streaming emits provisional text while recording and cancels before the batch final', async () => {
  const { manager, calls, provider } = fixture();
  const session = manager.start('fr');
  assert.equal(session.protocol, 'pcm16-http');
  assert.equal(session.sampleRate, 16000);
  assert.equal(session.partials, true);

  assert.equal((await manager.append(session.id, 0, pcm(0.5), signal)).type, 'accepted');
  assert.equal(calls.length, 0);
  const first = await manager.append(session.id, 1, pcm(0.5), signal);
  assert.equal(first.type, 'partial');
  assert.equal(first.text, 'transcription 1');
  assert.equal(first.audioSeconds, 1);

  assert.equal((await manager.append(session.id, 2, pcm(1.5), signal)).type, 'accepted');
  const second = await manager.append(session.id, 3, pcm(0.5), signal);
  assert.equal(second.type, 'partial');
  assert.equal(second.text, 'transcription 2');
  assert.equal(second.audioSeconds, 3);

  assert.equal(manager.cancel(session.id).cancelled, true);
  assert.deepEqual(calls.map(call => call.audio), [1, 3]);
  assert.equal(manager.size(), 0);
  const finalAudio = encodePcm16Wave(pcm(3));
  const final = await provider.transcribe({ audio: finalAudio, language: 'fr' }, signal);
  assert.equal(final.text, 'transcription 3');
  assert.equal(final.audioSeconds, 3);
});

test('sequence mismatch closes the stream instead of accepting reordered audio', async () => {
  const { manager } = fixture();
  const session = manager.start('auto');
  await assert.rejects(manager.append(session.id, 1, pcm(0.1), signal), { status: 409, code: 'STREAM_SEQUENCE' });
  assert.equal(manager.size(), 0);
  await assert.rejects(manager.append(session.id, 0, pcm(0.1), signal), { status: 404, code: 'STREAM_NOT_FOUND' });
});

test('invalid PCM, oversized chunks and duration overflow fail closed', async () => {
  for (const body of [Buffer.alloc(0), Buffer.alloc(3), Buffer.alloc(MAX_STREAM_CHUNK_BYTES + 2)]) {
    const { manager } = fixture();
    const session = manager.start('fr');
    await assert.rejects(manager.append(session.id, 0, body, signal), error => error.status === 400 || error.status === 413);
    assert.equal(manager.size(), 0);
  }
  const { manager } = fixture({ config: { maxAudioBytes: 4 * 1024 * 1024, maxDurationSeconds: 1 } });
  const session = manager.start('fr');
  await assert.rejects(manager.append(session.id, 0, pcm(1.1), signal), { status: 413, code: 'STREAM_TOO_LARGE' });
  assert.equal(manager.size(), 0);
});

test('a runaway stream cannot allocate unbounded chunk objects', async () => {
  const { manager } = fixture();
  const session = manager.start('fr');
  for (let seq = 0; seq < MAX_STREAM_CHUNKS; seq++) await manager.append(session.id, seq, Buffer.alloc(2), signal);
  await assert.rejects(manager.append(session.id, MAX_STREAM_CHUNKS, Buffer.alloc(2), signal), { status: 413, code: 'STREAM_TOO_LARGE' });
  assert.equal(manager.size(), 0);
});

test('cancel aborts an in-flight provisional transcription and frees the session', async () => {
  let started;
  const began = new Promise(resolve => { started = resolve; });
  const { manager } = fixture({ defer: async (_call, abort) => {
    started();
    await new Promise((_resolve, reject) => abort.addEventListener('abort', () => reject(abort.reason), { once: true }));
  } });
  const session = manager.start('fr');
  const pending = manager.append(session.id, 0, pcm(1), signal);
  await began;
  assert.equal(manager.cancel(session.id).cancelled, true);
  await assert.rejects(pending, error => error?.name === 'AbortError' || error?.code === 'ABORT_ERR' || error?.message === 'streaming session closed');
  assert.equal(manager.size(), 0);
});

test('a late provisional result cannot revive a cancelled stream', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const { manager } = fixture({ defer: async () => { await gate; return { text: 'late', audioSeconds: 1, inferenceSeconds: 0.01 }; } });
  const session = manager.start('fr');
  const pending = manager.append(session.id, 0, pcm(1), signal);
  await new Promise(resolve => setTimeout(resolve, 0));
  manager.cancel(session.id);
  release();
  await assert.rejects(pending);
  assert.equal(manager.size(), 0);
});

test('session count, idle expiry and disposal are bounded', async () => {
  const limited = fixture({ maxSessions: 1 });
  limited.manager.start('fr');
  assert.throws(() => limited.manager.start('fr'), { status: 503, code: 'STREAM_LIMIT' });
  limited.manager.dispose();
  assert.equal(limited.manager.size(), 0);

  const idle = fixture({ idleMs: 10 });
  const session = idle.manager.start('fr');
  await new Promise(resolve => setTimeout(resolve, 30));
  await assert.rejects(idle.manager.append(session.id, 0, pcm(0.1), signal), { status: 404, code: 'STREAM_NOT_FOUND' });
});

test('unsupported languages and malformed session ids are rejected', async () => {
  const { manager } = fixture();
  assert.throws(() => manager.start('zz'), { status: 400, code: 'INVALID_REQUEST' });
  assert.throws(() => manager.cancel(''), { status: 400, code: 'INVALID_REQUEST' });
  await assert.rejects(manager.append('x'.repeat(101), 0, pcm(0.1), signal), { status: 400, code: 'INVALID_REQUEST' });
  assert.equal(manager.size(), 0);
});
