import { access } from 'node:fs/promises';
import { runProcess } from '../process.js';

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

function isWave(bytes) {
  return bytes.byteLength >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
}

export async function describe(config) {
  const available = config.ttsCommand !== '' && await exists(config.ttsCommand);
  return {
    engine: 'command',
    available,
    reason: available ? null : 'Set ttsCommand to a local executable that reads UTF-8 text on stdin and writes WAV on stdout.',
    executable: config.ttsCommand,
    languages: ['auto'],
    sampleRate: 24000,
    streaming: false,
  };
}

export async function synthesize(config, request, signal) {
  if (config.ttsCommand === '') throw Object.assign(new Error('TTS command is not configured'), { code: 'ENGINE_UNAVAILABLE' });
  const result = await runProcess(config.ttsCommand, config.ttsCommandArgs, {
    input: Buffer.from(request.text, 'utf8'),
    signal,
    timeoutMs: config.synthesisTimeoutMs,
    maximumOutputBytes: 32 * 1024 * 1024,
  });
  if (!isWave(result.stdout)) throw Object.assign(new Error('TTS command returned invalid WAV data'), { code: 'ENGINE_FAILED' });
  return { bytes: result.stdout, contentType: 'audio/wav', engine: 'command', sampleRate: 24000 };
}
