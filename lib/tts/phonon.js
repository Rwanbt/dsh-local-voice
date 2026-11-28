import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { PLATFORM_KEY, resolveBundledBinary } from '../platform.js';
import { runProcess } from '../process.js';
export const LANGUAGES = Object.freeze(['en', 'fr', 'de', 'es', 'pt']);
const MAX_VOICES = 512;
const voiceCache = new Map();

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

export async function executable(config) {
  return config.ttsExecutable !== '' ? config.ttsExecutable : await resolveBundledBinary('ptts');
}

export async function describe(config) {
  const path = await executable(config);
  const available = await exists(path);
  const remote = config.ttsModel.startsWith('hf://');
  const tokenPath = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'huggingface', 'token');
  const authConfigured = Boolean(process.env.HF_TOKEN || process.env.HUGGING_FACE_HUB_TOKEN) || await exists(tokenPath);
  return {
    engine: 'phonon',
    available,
    authConfigured,
    reason: !available
      ? `Phonon executable is missing for ${PLATFORM_KEY}. Run Quick Start or set ttsExecutable.`
      : remote && !authConfigured
        ? 'Hugging Face authentication not detected. Accept the Phonon 40m terms and run hf auth login or set HF_TOKEN.'
        : null,
    executable: path,
    model: config.ttsModel,
    voice: config.ttsVoice,
    voiceCatalog: config.ttsVoiceCatalog,
    languages: LANGUAGES,
    sampleRate: 24000,
    streaming: false,
  };
}

export function parseVoiceCatalog(output) {
  const voices = [{ id: 'default', name: 'default', language: 'auto', description: 'Checkpoint default voice' }];
  const seen = new Set(['default']);
  for (const line of String(output).split(/\r?\n/u)) {
    if (line.trim() === '') continue;
    const [name, language, id, ...description] = line.split('\t');
    if (!name || !language || !id || seen.has(id)) continue;
    seen.add(id);
    voices.push({ id, name, language, description: description.join('\t').trim() });
    if (voices.length >= MAX_VOICES) break;
  }
  return voices;
}

export async function listVoices(config, signal) {
  const path = await executable(config);
  if (!await exists(path)) throw Object.assign(new Error('Phonon executable is missing'), { code: 'ENGINE_UNAVAILABLE' });
  const key = JSON.stringify([path, config.ttsModel, config.ttsVoiceCatalog]);
  const cached = voiceCache.get(key);
  if (cached !== undefined && Date.now() - cached.at < 5 * 60_000) return cached.voices;
  const args = ['--model', config.ttsModel, '--voice-catalog', config.ttsVoiceCatalog, '--list-voices'];
  const result = await runProcess(path, args, {
    signal,
    timeoutMs: Math.min(120_000, Math.max(1_000, config.synthesisTimeoutMs)),
    maximumOutputBytes: 512 * 1024,
  });
  const voices = parseVoiceCatalog(result.stdout.toString('utf8'));
  voiceCache.set(key, { at: Date.now(), voices });
  if (voiceCache.size > 8) voiceCache.delete(voiceCache.keys().next().value);
  return voices;
}

function isWave(bytes) {
  return bytes.byteLength >= 44 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WAVE';
}

export async function synthesize(config, request, signal) {
  const path = await executable(config);
  if (!await exists(path)) throw Object.assign(new Error('Phonon executable is missing'), { code: 'ENGINE_UNAVAILABLE' });
  const language = request.language || config.ttsLanguage;
  if (!LANGUAGES.includes(language)) throw Object.assign(new Error('unsupported language'), { code: 'INVALID_REQUEST' });
  const voice = request.voice || config.ttsVoice;
  const speed = Number.isFinite(request.speed) ? request.speed : 1;
  const durationDelta = Math.max(-1, Math.min(1, config.ttsDurationDelta + (1 - speed) * 0.3));
  const directory = await mkdtemp(join(tmpdir(), 'dsh-voice-phonon-'));
  const output = join(directory, 'speech.wav');
  try {
    const args = ['--model', config.ttsModel, '--voice-catalog', config.ttsVoiceCatalog, '--lang', language, '--quant', config.ttsQuant, '--threads', '4'];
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
