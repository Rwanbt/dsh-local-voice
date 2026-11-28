import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, mkdtemp, open, readFile, rename, rm, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { normalizeConfig } from './defaults.js';
import { runProcess } from './process.js';
import { resolveBundledBinary } from './platform.js';
import { extractZip, inspectZip } from './zip.js';

export const PARAKEET_MANIFEST = Object.freeze({
  source: 'https://github.com/Kieirra/murmure-model/releases/download/1.0.0/parakeet-tdt-0.6b-v3-int8.zip',
  archiveSha256: 'c5d0197e0b98552d8b88c569dbd9715199b68f6d0de17045b96e8541d4f75c03',
  archiveBytes: 463_415_355,
  maxUncompressedBytes: 3_221_225_472,
  files: Object.freeze({
    'nemo128.onnx': 'a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f',
    'encoder-model.int8.onnx': '6139d2fa7e1b086097b277c7149725edbab89cc7c7ae64b23c741be4055aff09',
    'decoder_joint-model.int8.onnx': 'eea7483ee3d1a30375daedc8ed83e3960c91b098812127a0d99d1c8977667a70',
    'vocab.txt': 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d',
  }),
});

const PHONON_LANGUAGES = Object.freeze(['en', 'fr', 'de', 'es', 'pt']);
const MAX_PHONON_WAV_BYTES = 32 * 1024 * 1024;
const MAX_SAMPLE_CHARACTERS = 512;

function voiceError(code, message, cause) {
  return Object.assign(new Error(message, cause === undefined ? undefined : { cause }), { code });
}

function abortError(signal) {
  return voiceError('ABORT_ERR', 'Operation cancelled', signal?.reason);
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError(signal);
}

function clampProgress(value) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function snapshotStatus(status) {
  return {
    parakeet: { ...status.parakeet },
    phonon: { ...status.phonon },
  };
}

/** Resolve the platform cache location at call time, including XDG_CACHE_HOME. */
export function defaultParakeetModelDirectory(env = process.env) {
  let cache;
  if (process.platform === 'win32' && typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA !== '') {
    cache = env.LOCALAPPDATA;
  } else if (process.platform === 'darwin') {
    cache = join(homedir(), 'Library', 'Caches');
  } else {
    cache = typeof env.XDG_CACHE_HOME === 'string' && env.XDG_CACHE_HOME !== ''
      ? env.XDG_CACHE_HOME
      : join(homedir(), '.cache');
  }
  return resolve(cache, 'dsh-local-voice', 'models', 'parakeet');
}

function validateManifest(value) {
  if (!value || typeof value !== 'object') throw voiceError('MANIFEST_INVALID', 'A model manifest is required');
  const files = value.files;
  if (!files || typeof files !== 'object' || Array.isArray(files) || Object.keys(files).length === 0) {
    throw voiceError('MANIFEST_INVALID', 'The model manifest has no required files');
  }
  if (typeof value.source !== 'string' || !/^https?:\/\//u.test(value.source)) {
    throw voiceError('MANIFEST_INVALID', 'The model source must be an HTTP(S) URL');
  }
  if (!Number.isSafeInteger(value.archiveBytes) || value.archiveBytes <= 0) {
    throw voiceError('MANIFEST_INVALID', 'The archive size must be a positive safe integer');
  }
  if (!Number.isSafeInteger(value.maxUncompressedBytes) || value.maxUncompressedBytes < 0) {
    throw voiceError('MANIFEST_INVALID', 'The uncompressed size limit must be a non-negative safe integer');
  }
  if (typeof value.archiveSha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(value.archiveSha256)) {
    throw voiceError('MANIFEST_INVALID', 'The archive SHA-256 is invalid');
  }
  const required = Object.create(null);
  for (const [name, hash] of Object.entries(files)) {
    if (name === '' || basename(name) !== name || name.includes('\\') || name.includes('/') || name === '.' || name === '..') {
      throw voiceError('MANIFEST_INVALID', `Unsafe required filename: ${name}`);
    }
    if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/u.test(hash)) {
      throw voiceError('MANIFEST_INVALID', `Invalid SHA-256 for ${name}`);
    }
    required[name] = hash;
  }
  return Object.freeze({
    source: value.source,
    archiveSha256: value.archiveSha256,
    archiveBytes: value.archiveBytes,
    maxUncompressedBytes: value.maxUncompressedBytes,
    files: Object.freeze(required),
  });
}

async function hashFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function optionalLstat(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return null;
    throw error;
  }
}

async function optionalStat(path) {
  try {
    return await stat(path);
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return null;
    throw error;
  }
}

async function inspectParakeet(directory, manifest) {
  try {
    const root = await optionalLstat(directory);
    if (root === null) {
      return { phase: 'missing', progress: 0, message: 'Parakeet model is not installed.', error: 'MODEL_MISSING' };
    }
    if (!root.isDirectory() || root.isSymbolicLink()) {
      return { phase: 'failed', progress: 0, message: 'Parakeet model path is not a regular directory.', error: 'MODEL_INVALID' };
    }
    for (const [name, expected] of Object.entries(manifest.files)) {
      const path = join(directory, name);
      const file = await optionalLstat(path);
      if (file === null) {
        return { phase: 'missing', progress: 0, message: `Parakeet model file is missing: ${name}`, error: 'MODEL_MISSING' };
      }
      if (!file.isFile() || file.isSymbolicLink()) {
        return { phase: 'failed', progress: 0, message: `Parakeet model file is not regular: ${name}`, error: 'MODEL_INVALID' };
      }
      if (await hashFile(path) !== expected) {
        return { phase: 'failed', progress: 0, message: `Parakeet model hash mismatch: ${name}`, error: 'MODEL_HASH_MISMATCH' };
      }
    }
    return { phase: 'ready', progress: 1, message: 'Parakeet model is installed and verified.' };
  } catch (cause) {
    return { phase: 'failed', progress: 0, message: 'Parakeet model could not be inspected.', error: cause?.code ?? 'MODEL_INVALID' };
  }
}

async function authenticationConfigured(env) {
  if ((typeof env.HF_TOKEN === 'string' && env.HF_TOKEN !== '')
    || (typeof env.HUGGING_FACE_HUB_TOKEN === 'string' && env.HUGGING_FACE_HUB_TOKEN !== '')) return true;
  const cache = typeof env.XDG_CACHE_HOME === 'string' && env.XDG_CACHE_HOME !== ''
    ? env.XDG_CACHE_HOME
    : join(homedir(), '.cache');
  try {
    const token = await stat(join(cache, 'huggingface', 'token'));
    return token.isFile() && token.size > 0;
  } catch (error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return false;
    throw error;
  }
}

async function inspectPhonon(config, env) {
  try {
    const executable = config.ttsExecutable !== '' ? resolve(config.ttsExecutable) : await resolveBundledBinary('ptts');
    const binary = await optionalStat(executable);
    if (binary === null || !binary.isFile()) {
      return {
        phase: 'failed', progress: 0, executable,
        message: 'Configured Phonon executable is missing.', error: 'ENGINE_FAILED',
      };
    }
    if (config.ttsModel.startsWith('hf://')) {
      if (!await authenticationConfigured(env)) {
        return {
          phase: 'auth_required', progress: 0, executable,
          message: 'Accept the Phonon model terms and configure Hugging Face authentication.',
          error: 'MODEL_AUTH_REQUIRED',
        };
      }
    } else {
      const model = await optionalStat(config.ttsModel);
      if (model === null) {
        return {
          phase: 'missing', progress: 0, executable,
          message: 'Configured Phonon model is missing.', error: 'MODEL_MISSING',
        };
      }
    }
    return { phase: 'missing', progress: 0, executable, message: 'Phonon is configured. Run Prepare Phonon to download and test the model.' };
  } catch (cause) {
    return {
      phase: 'failed', progress: 0,
      message: 'Phonon configuration could not be inspected.', error: cause?.code ?? 'ENGINE_FAILED',
    };
  }
}

/** Download exactly one pinned file with a streaming byte cap and SHA-256. */
export async function downloadPinnedFile({
  url,
  destination,
  expectedBytes,
  expectedSha256,
  signal,
  onProgress,
  fetchImpl = globalThis.fetch,
  timeoutMs = 120_000,
}) {
  throwIfAborted(signal);
  if (typeof fetchImpl !== 'function') throw voiceError('DOWNLOAD_FAILED', 'No fetch implementation is available');
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 0) {
    throw voiceError('DOWNLOAD_FAILED', 'Expected download size is invalid');
  }
  if (typeof expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/u.test(expectedSha256)) {
    throw voiceError('DOWNLOAD_FAILED', 'Expected download hash is invalid');
  }
  const controller = new AbortController();
  let timedOut = false;
  let timer;
  const abort = () => controller.abort(signal.reason);
  if (signal) signal.addEventListener('abort', abort, { once: true });
  if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
    timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    timer.unref?.();
  }
  let created = false;
  let completed = false;
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: { accept: 'application/octet-stream', 'user-agent': 'dsh-local-voice-setup' },
      redirect: 'follow',
    });
    throwIfAborted(signal);
    if (timedOut) throw voiceError('DOWNLOAD_TIMEOUT', 'Model download timed out');
    if (response?.ok === false || (response?.status !== undefined && (response.status < 200 || response.status >= 300))) {
      throw voiceError('DOWNLOAD_FAILED', `Model download failed with HTTP ${response?.status ?? 'error'}`);
    }
    const declared = response.headers?.get?.('content-length');
    if (declared !== null && declared !== undefined && /^\d+$/u.test(declared)) {
      const length = Number(declared);
      if (length > expectedBytes) throw voiceError('ARCHIVE_TOO_LARGE', 'Download exceeds its pinned size');
      if (length < expectedBytes) throw voiceError('ARCHIVE_SIZE_MISMATCH', 'Download is shorter than its pinned size');
    }
    if (response.body === null || response.body === undefined || typeof response.body[Symbol.asyncIterator] !== 'function') {
      throw voiceError('DOWNLOAD_FAILED', 'Model download has no readable body');
    }
    const handle = await open(destination, 'wx', 0o600);
    created = true;
    const hash = createHash('sha256');
    let downloadedBytes = 0;
    try {
      for await (const chunk of response.body) {
        throwIfAborted(signal);
        if (timedOut) throw voiceError('DOWNLOAD_TIMEOUT', 'Model download timed out');
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        downloadedBytes += bytes.byteLength;
        if (!Number.isSafeInteger(downloadedBytes) || downloadedBytes > expectedBytes) {
          throw voiceError('ARCHIVE_TOO_LARGE', 'Download exceeds its pinned size');
        }
        hash.update(bytes);
        await handle.writeFile(bytes);
        onProgress?.({
          phase: 'downloading',
          progress: clampProgress(downloadedBytes / expectedBytes),
          downloadedBytes,
          totalBytes: expectedBytes,
        });
      }
    } finally {
      await handle.close();
    }
    if (downloadedBytes !== expectedBytes) {
      throw voiceError('ARCHIVE_SIZE_MISMATCH', 'Download size does not match its pinned size');
    }
    if (hash.digest('hex') !== expectedSha256) {
      throw voiceError('ARCHIVE_HASH_MISMATCH', 'Download SHA-256 does not match its pinned hash');
    }
    completed = true;
    onProgress?.({ phase: 'verifying', progress: 1, downloadedBytes, totalBytes: expectedBytes });
  } catch (cause) {
    if (signal?.aborted || cause?.name === 'AbortError') throw abortError(signal);
    if (timedOut) throw voiceError('DOWNLOAD_TIMEOUT', 'Model download timed out', cause);
    if (cause?.code) throw cause;
    throw voiceError('DOWNLOAD_FAILED', 'Model download failed', cause);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
    if (created && !completed) {
      try { await rm(destination, { force: true }); } catch { /* temporary-root cleanup also runs */ }
    }
  }
}

function validateWave(bytes) {
  const fail = message => { throw voiceError('ENGINE_FAILED', message); };
  if (!Buffer.isBuffer(bytes) || bytes.byteLength < 44 || bytes.toString('ascii', 0, 4) !== 'RIFF'
    || bytes.toString('ascii', 8, 12) !== 'WAVE') fail('Phonon returned invalid WAV data');
  const riffSize = bytes.readUInt32LE(4);
  const end = riffSize + 8;
  if (riffSize < 36 || end !== bytes.byteLength) fail('Phonon returned an inconsistent RIFF length');
  let format = null;
  let dataBytes = null;
  let offset = 12;
  while (offset + 8 <= end) {
    const kind = bytes.toString('ascii', offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (!Number.isSafeInteger(start + size) || start + size > end) fail('Phonon returned a truncated WAV chunk');
    if (kind === 'fmt ') {
      if (format !== null || size < 16) fail('Phonon returned an invalid WAV format chunk');
      format = {
        encoding: bytes.readUInt16LE(start),
        channels: bytes.readUInt16LE(start + 2),
        sampleRate: bytes.readUInt32LE(start + 4),
        byteRate: bytes.readUInt32LE(start + 8),
        blockAlign: bytes.readUInt16LE(start + 12),
        bits: bytes.readUInt16LE(start + 14),
      };
    } else if (kind === 'data') {
      if (dataBytes !== null) fail('Phonon returned multiple WAV data chunks');
      dataBytes = size;
    }
    offset = start + size + (size % 2);
    if (offset > end) fail('Phonon returned a missing WAV padding byte');
  }
  if (offset !== end || format === null || dataBytes === null || dataBytes === 0 || dataBytes % 2 !== 0
    || format.encoding !== 1 || format.channels !== 1 || format.sampleRate !== 24_000
    || format.bits !== 16 || format.blockAlign !== 2 || format.byteRate !== 48_000) {
    fail('Phonon WAV must be PCM16 mono at 24 kHz');
  }
  return { sampleRate: format.sampleRate, dataBytes, audioSeconds: dataBytes / 2 / format.sampleRate };
}

function classifyPhononFailure(error) {
  if (error?.code === 'ABORT_ERR' || error?.name === 'AbortError') return abortError(error.signal);
  if (error?.code === 'MODEL_AUTH_REQUIRED' || error?.code === 'MODEL_MISSING'
    || error?.code === 'INVALID_REQUEST') return error;
  const diagnostics = String(error?.stderr ?? error?.cause?.stderr ?? '');
  if (/GatedRepo|Authentication required|401 Unauthorized|403 Forbidden|unauthorized|access denied|log ?in|auth(?:entication)? token/iu.test(diagnostics)) {
    return voiceError('MODEL_AUTH_REQUIRED', 'Phonon model authentication is required', error);
  }
  if (/model (?:was )?not found|checkpoint (?:was )?not found|no such file|cannot find|ENOENT|404 Not Found/iu.test(diagnostics)) {
    return voiceError('MODEL_MISSING', 'Phonon model is missing or unavailable', error);
  }
  if (error?.code === 'ENGINE_FAILED') return error;
  return voiceError('ENGINE_FAILED', 'Phonon sample synthesis failed', error);
}

function sampleText(text, language) {
  if (text === undefined || text === null || text === '') {
    return language === 'fr' ? 'Bonjour, ceci est un test de la voix locale.' : 'Hello, this is a local voice setup test.';
  }
  if (typeof text !== 'string') throw voiceError('INVALID_REQUEST', 'Phonon sample text must be a string');
  const shortened = Array.from(text.trim()).slice(0, MAX_SAMPLE_CHARACTERS).join('');
  if (shortened === '') throw voiceError('INVALID_REQUEST', 'Phonon sample text is empty');
  return shortened;
}

/** Create a Host-facing setup manager. No DSH service is required to use it. */
export function createSetupManager(options = {}) {
  const env = options.env ?? process.env;
  const manifest = validateManifest(options.manifest ?? PARAKEET_MANIFEST);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const runProcessImpl = options.runProcessImpl ?? runProcess;
  const downloadTimeoutMs = options.downloadTimeoutMs ?? 30 * 60_000;
  const baseConfig = normalizeConfig(options.config ?? {});
  if (options.modelDirectory !== undefined) {
    if (typeof options.modelDirectory !== 'string' || options.modelDirectory === '') {
      throw voiceError('INVALID_REQUEST', 'modelDirectory must be a non-empty path');
    }
    baseConfig.parakeetModelDirectory = options.modelDirectory;
  } else if (!options.config?.parakeetModelDirectory) {
    baseConfig.parakeetModelDirectory = defaultParakeetModelDirectory(env);
  }
  const modelDirectory = resolve(baseConfig.parakeetModelDirectory);
  baseConfig.parakeetModelDirectory = modelDirectory;

  let status = {
    parakeet: { phase: 'missing', progress: 0, message: 'Parakeet model has not been checked.' },
    phonon: { phase: 'missing', progress: 0, message: 'Phonon has not been checked.' },
  };
  let parakeetTouched = false;
  let phononTouched = false;
  let installPromise = null;
  let checkingParakeet = null;
  let checkingPhonon = null;
  const progressListeners = new Set();

  const publicState = value => {
    const result = { phase: value.phase, progress: clampProgress(value.progress) };
    if (value.message !== undefined) result.message = value.message;
    if (value.error !== undefined) result.error = value.error;
    return result;
  };
  const setParakeet = value => { status.parakeet = publicState(value); };
  const setPhonon = value => { status.phonon = publicState(value); };
  const report = (phase, progress, message, extra = {}) => {
    setParakeet({ phase, progress, message, ...extra });
    const event = { phase, progress: clampProgress(progress), message, ...extra };
    for (const listener of progressListeners) {
      try { listener(event); } catch { /* progress observers cannot break installation */ }
    }
  };

  const refreshParakeet = async () => {
    if (installPromise !== null || parakeetTouched || status.parakeet.phase === 'ready') return;
    if (checkingParakeet === null) {
      checkingParakeet = inspectParakeet(modelDirectory, manifest).then(result => {
        if (installPromise === null && !parakeetTouched) setParakeet(result);
      }).finally(() => { checkingParakeet = null; });
    }
    await checkingParakeet;
  };

  const refreshPhonon = async () => {
    if (phononTouched || status.phonon.phase === 'installing') return;
    if (checkingPhonon === null) {
      checkingPhonon = inspectPhonon(baseConfig, env).then(result => {
        if (!phononTouched && status.phonon.phase !== 'installing') setPhonon(result);
      }).finally(() => { checkingPhonon = null; });
    }
    await checkingPhonon;
  };

  const getStatus = async () => {
    await Promise.all([refreshParakeet(), refreshPhonon()]);
    return snapshotStatus(status);
  };

  const recheckPhonon = async () => {
    phononTouched = false;
    await refreshPhonon();
    return snapshotStatus(status).phonon;
  };

  const performInstall = async signal => {
    let temporary = null;
    try {
      throwIfAborted(signal);
      const existing = await inspectParakeet(modelDirectory, manifest);
      if (existing.phase === 'ready') {
        parakeetTouched = true;
        setParakeet(existing);
        return snapshotStatus(status);
      }
      const destination = await optionalLstat(modelDirectory);
      if (destination !== null) {
        throw voiceError('DESTINATION_EXISTS', 'Refusing to replace an existing Parakeet model directory', existing.error);
      }
      parakeetTouched = true;
      report('installing', 0, 'Preparing Parakeet download.');
      await mkdir(resolve(modelDirectory, '..'), { recursive: true });
      temporary = await mkdtemp(join(resolve(modelDirectory, '..'), '.dsh-local-voice-parakeet-'));
      const archivePath = join(temporary, 'model.zip');
      const staging = join(temporary, 'model');
      await mkdir(staging, { mode: 0o700 });
      await downloadPinnedFile({
        url: manifest.source,
        destination: archivePath,
        expectedBytes: manifest.archiveBytes,
        expectedSha256: manifest.archiveSha256,
        signal,
        onProgress: event => report('installing', event.progress * 0.7, 'Downloading Parakeet model.', {
          downloadedBytes: event.downloadedBytes,
          totalBytes: event.totalBytes,
        }),
        fetchImpl,
        timeoutMs: downloadTimeoutMs,
      });
      throwIfAborted(signal);
      report('installing', 0.72, 'Inspecting Parakeet archive.');
      const archive = await readFile(archivePath);
      const inspected = inspectZip(archive, {
        maxArchiveBytes: manifest.archiveBytes,
        maxUncompressedBytes: manifest.maxUncompressedBytes,
      });
      const required = new Set(Object.keys(manifest.files));
      const matches = new Map();
      for (const entry of inspected.entries) {
        if (entry.directory) continue;
        const name = basename(entry.name);
        if (!required.has(name)) continue;
        if (matches.has(name)) {
          throw Object.assign(new Error(`Duplicate required model member: ${name}`), { code: 'ZIP_DUPLICATE_ENTRY' });
        }
        matches.set(name, entry);
      }
      const missing = [...required].filter(name => !matches.has(name));
      if (missing.length > 0) {
        throw Object.assign(new Error(`Missing required model members: ${missing.join(', ')}`), { code: 'ZIP_MISSING_ENTRY' });
      }
      throwIfAborted(signal);
      report('installing', 0.75, 'Extracting Parakeet model.');
      await extractZip(archive, {
        directory: staging,
        maxArchiveBytes: manifest.archiveBytes,
        maxUncompressedBytes: manifest.maxUncompressedBytes,
        select: entry => !entry.directory && required.has(basename(entry.name)),
        targetName: entry => basename(entry.name),
        onProgress: event => report('installing', 0.75 + event.progress * 0.2, 'Extracting Parakeet model.'),
      });
      throwIfAborted(signal);
      report('installing', 0.96, 'Verifying Parakeet model files.');
      for (const [name, expected] of Object.entries(manifest.files)) {
        const path = join(staging, name);
        const file = await lstat(path);
        if (!file.isFile() || file.isSymbolicLink() || await hashFile(path) !== expected) {
          throw voiceError('MODEL_HASH_MISMATCH', `Parakeet model hash mismatch: ${name}`);
        }
      }
      throwIfAborted(signal);
      if (await optionalLstat(modelDirectory) !== null) {
        throw voiceError('DESTINATION_EXISTS', 'Refusing to replace an existing Parakeet model directory');
      }
      await rename(staging, modelDirectory);
      report('ready', 1, 'Parakeet model installed and verified.');
      return snapshotStatus(status);
    } catch (cause) {
      const error = cause?.code === 'ABORT_ERR' || cause?.name === 'AbortError'
        ? abortError(signal)
        : cause?.code ? cause : voiceError('INSTALL_FAILED', 'Parakeet installation failed', cause);
      setParakeet({
        phase: 'failed',
        progress: status.parakeet.progress,
        message: error.message,
        error: error.code,
      });
      throw error;
    } finally {
      if (temporary !== null) await rm(temporary, { recursive: true, force: true });
      installPromise = null;
    }
  };

  const installParakeet = ({ signal, onProgress } = {}) => {
    if (signal?.aborted) return Promise.reject(abortError(signal));
    if (typeof onProgress === 'function') progressListeners.add(onProgress);
    if (installPromise !== null) {
      return installPromise.finally(() => { progressListeners.delete(onProgress); });
    }
    const operation = performInstall(signal).finally(() => {
      if (typeof onProgress === 'function') progressListeners.delete(onProgress);
    });
    installPromise = operation;
    return operation;
  };

  const preparePhonon = async ({ config, text, onProgress, signal } = {}) => {
    throwIfAborted(signal);
    phononTouched = true;
    const configured = normalizeConfig({ ...baseConfig, ...(config ?? {}) });
    if (!configured.ttsModel.startsWith('hf://')) configured.ttsModel = resolve(configured.ttsModel);
    const emit = (phase, progress, message) => {
      setPhonon({ phase: phase === 'complete' ? 'ready' : 'installing', progress, message });
      try {
        onProgress?.({ phase, progress: clampProgress(progress), message });
      } catch { /* progress observers cannot break preparation */ }
    };
    let temporary = null;
    try {
      const language = configured.ttsLanguage;
      if (!PHONON_LANGUAGES.includes(language)) throw voiceError('INVALID_REQUEST', 'Unsupported Phonon language');
      const sample = sampleText(text, language);
      emit('checking', 0, 'Checking Phonon configuration.');
      const inspection = await inspectPhonon(configured, env);
      if (inspection.phase === 'failed' || inspection.phase === 'auth_required'
        || (inspection.phase === 'missing' && inspection.error !== undefined)) {
        setPhonon(inspection);
        throw voiceError(inspection.error, inspection.message);
      }
      throwIfAborted(signal);
      temporary = await mkdtemp(join(tmpdir(), 'dsh-local-voice-phonon-'));
      const output = join(temporary, 'speech.wav');
      const args = [
        '--model', configured.ttsModel,
        '--voice-catalog', configured.ttsVoiceCatalog,
        '--lang', language,
        '--quant', configured.ttsQuant,
        '--threads', '4',
      ];
      if (configured.ttsVoice && configured.ttsVoice !== 'default') args.push('--voice', configured.ttsVoice);
      const configuredDelta = Number.isFinite(configured.ttsDurationDelta) ? configured.ttsDurationDelta : 0;
      const durationDelta = Math.max(-1, Math.min(1, configuredDelta));
      if (durationDelta !== 0) args.push('--condition', `duration_delta=${durationDelta}`);
      args.push(sample, '-o', output);
      emit('synthesizing', 0.1, 'Running a short Phonon sample.');
      let result;
      try {
        result = await runProcessImpl(inspection.executable, args, {
          signal,
          timeoutMs: Number.isFinite(configured.synthesisTimeoutMs) && configured.synthesisTimeoutMs > 0
            ? configured.synthesisTimeoutMs
            : 600_000,
          maximumOutputBytes: 128 * 1024,
          cwd: temporary,
        });
      } catch (error) {
        throw classifyPhononFailure(error);
      }
      throwIfAborted(signal);
      emit('verifying', 0.9, 'Validating Phonon WAV output.');
      const file = await optionalLstat(output);
      const configuredMaximum = Number.isFinite(configured.maxAudioBytes) && configured.maxAudioBytes > 0
        ? configured.maxAudioBytes
        : 4 * 1024 * 1024;
      const maximumBytes = Math.max(44, Math.min(MAX_PHONON_WAV_BYTES, configuredMaximum));
      if (file === null || !file.isFile() || file.isSymbolicLink() || file.size > maximumBytes) {
        throw voiceError('ENGINE_FAILED', 'Phonon did not return a bounded WAV file');
      }
      const bytes = await readFile(output);
      const wave = validateWave(bytes);
      emit('complete', 1, 'Phonon sample is ready.');
      return { bytes, contentType: 'audio/wav', engine: 'phonon', sampleRate: wave.sampleRate };
    } catch (cause) {
      const error = cause?.code === 'ABORT_ERR' || cause?.name === 'AbortError'
        ? abortError(signal)
        : classifyPhononFailure(cause);
      setPhonon({ phase: error.code === 'MODEL_MISSING' ? 'missing' : error.code === 'MODEL_AUTH_REQUIRED' ? 'auth_required' : 'failed', progress: 0, message: error.message, error: error.code });
      throw error;
    } finally {
      if (temporary !== null) await rm(temporary, { recursive: true, force: true });
    }
  };

  return Object.freeze({ getStatus, recheckPhonon, installParakeet, preparePhonon });
}

export const setupManager = createSetupManager();
