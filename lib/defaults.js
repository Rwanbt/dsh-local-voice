import { homedir } from 'node:os';
import { join } from 'node:path';

function cacheRoot() {
  if (process.platform === 'win32' && process.env.LOCALAPPDATA) return process.env.LOCALAPPDATA;
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Caches');
  return process.env.XDG_CACHE_HOME || join(homedir(), '.cache');
}

export const DEFAULT_PARAKEET_MODEL_DIRECTORY = join(cacheRoot(), 'dsh-local-voice', 'models', 'parakeet');
export const DEFAULT_VOICE_CATALOG = 'hf://gradium/phonon-voices@da6c9ec0d47be8df5c87c730a3aa97187f3229c3';

export function normalizeConfig(value = {}) {
  return {
    parakeetExecutable: String(value.parakeetExecutable ?? ''),
    parakeetModelDirectory: String(value.parakeetModelDirectory ?? '') || DEFAULT_PARAKEET_MODEL_DIRECTORY,
    parakeetThreads: Number(value.parakeetThreads ?? 4),
    ttsEngine: value.ttsEngine ?? 'phonon',
    ttsExecutable: String(value.ttsExecutable ?? ''),
    ttsEndpoint: String(value.ttsEndpoint ?? ''),
    ttsCommand: String(value.ttsCommand ?? ''),
    ttsCommandArgs: Array.isArray(value.ttsCommandArgs) ? value.ttsCommandArgs.map(String) : [],
    ttsModel: String(value.ttsModel ?? 'hf://gradium/phonon-40m-multilingual'),
    ttsQuant: String(value.ttsQuant ?? 'q8'),
    ttsLanguage: String(value.ttsLanguage ?? 'fr'),
    ttsVoice: String(value.ttsVoice ?? 'default'),
    ttsVoiceCatalog: String(value.ttsVoiceCatalog ?? '') || DEFAULT_VOICE_CATALOG,
    ttsDurationDelta: Number(value.ttsDurationDelta ?? 0),
    maxAudioBytes: Number(value.maxAudioBytes ?? 4 * 1024 * 1024),
    maxDurationSeconds: Number(value.maxDurationSeconds ?? 60),
    maxTextCharacters: Number(value.maxTextCharacters ?? 4096),
    synthesisTimeoutMs: Number(value.synthesisTimeoutMs ?? 600000),
  };
}
