import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runProcess } from '../process.js';

const BUNDLED = fileURLToPath(new URL('../../bin/ptts', import.meta.url));
export const LANGUAGES = Object.freeze(['en', 'fr', 'de', 'es', 'pt']);

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

export function executable(config) {
  return config.ttsExecutable !== '' ? config.ttsExecutable : BUNDLED;
}

export async function describe(config) {
  const path = executable(config);
  const available = await exists(path);
  const remote = config.ttsModel.startsWith('hf://');
  const tokenPath = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'huggingface', 'token');
  const authConfigured = Boolean(process.env.HF_TOKEN || process.env.HUGGING_FACE_HUB_TOKEN) || await exists(tokenPath);
  return {
    engine: 'phonon',
    available,
    authConfigured,
    reason: !available
      ? 'Phonon executable is missing; set ttsExecutable or install the bundled Linux binary.'
      : remote && !authConfigured
        ? 'Hugging Face authentication not detected. Accept the Phonon 40m terms and run hf auth login or set HF_TOKEN.'
        : null,
    executable: path,
    model: config.ttsModel,
    languages: LANGUAGES,
    sampleRate: 24000,
    streaming: false,
  };
}

function isWave(bytes) {
  return bytes.byteLength >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
}

export async function synthesize(config, request, signal) {
  const path = executable(config);
  if (!await exists(path)) throw Object.assign(new Error('Phonon executable is missing'), { code: 'ENGINE_UNAVAILABLE' });
  const language = request.language || config.ttsLanguage;
  if (!LANGUAGES.includes(language)) throw Object.assign(new Error('unsupported language'), { code: 'INVALID_REQUEST' });
  const voice = request.voice || config.ttsVoice;
  const speed = Number.isFinite(request.speed) ? request.speed : 1;
  const durationDelta = Math.max(-1, Math.min(1, config.ttsDurationDelta + (1 - speed) * 0.3));
  const directory = await mkdtemp(join(tmpdir(), 'dsh-voice-phonon-'));
  const output = join(directory, 'speech.wav');
  try {
    const args = ['--model', config.ttsModel, '--lang', language, '--quant', config.ttsQuant, '--threads', '4'];
    if (voice && voice !== 'default') args.push('--voice', voice);
    if (durationDelta !== 0) args.push('--condition', `duration_delta=${durationDelta}`);
    args.push(request.text, '-o', output);
    try {
      await runProcess(path, args, {
        signal,
        timeoutMs: config.synthesisTimeoutMs,
        maximumOutputBytes: 128 * 1024,
        cwd: directory,
      });
    } catch (error) {
      const diagnostics = String(error.stderr ?? '');
      if (/GatedRepo|Authentication required|401 Unauthorized|403 Forbidden/u.test(diagnostics)) {
        throw Object.assign(new Error('Phonon model authentication is required'), { code: 'MODEL_AUTH_REQUIRED' });
      }
      throw error;
    }
    const bytes = await readFile(output);
    if (!isWave(bytes)) throw Object.assign(new Error('Phonon returned invalid WAV data'), { code: 'ENGINE_FAILED' });
    return { bytes, contentType: 'audio/wav', engine: 'phonon', sampleRate: 24000 };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
