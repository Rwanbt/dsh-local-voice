import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { PLATFORM_KEY, resolveBundledBinary } from '../platform.js';
import { validateWave } from '../wav.js';
const REQUIRED_FILES = ['nemo128.onnx', 'encoder-model.int8.onnx', 'decoder_joint-model.int8.onnx', 'vocab.txt'];
export const LANGUAGES = Object.freeze([
  'auto', 'bg', 'hr', 'cs', 'da', 'nl', 'en', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'it', 'lv', 'lt', 'mt',
  'pl', 'pt', 'ro', 'sk', 'sl', 'es', 'sv', 'ru', 'uk',
]);

async function exists(path) {
  try { await access(path); return true; } catch { return false; }
}

async function resolveExecutable(config) {
  if (config.parakeetExecutable !== '') return config.parakeetExecutable;
  return await resolveBundledBinary('dsh-parakeet-stt');
}

async function modelReady(directory) {
  if (directory === '') return false;
  return (await Promise.all(REQUIRED_FILES.map(name => exists(`${directory.replace(/[\\/]+$/u, '')}/${name}`)))).every(Boolean);
}

function safeMessage(error) {
  if (error?.code === 'MODEL_MISSING') return 'Parakeet model files are missing. Set parakeetModelDirectory to the extracted model folder.';
  if (error?.code === 'ENGINE_UNAVAILABLE') return `The Parakeet executable is unavailable for ${PLATFORM_KEY}. Run Quick Start or set parakeetExecutable.`;
  if (error?.name === 'AbortError' || error?.code === 'ABORT_ERR') return 'Parakeet preparation was cancelled.';
  return 'Parakeet could not load the local model. Check the model files and executable compatibility.';
}

class ParakeetWorker {
  constructor(config) {
    this.config = config;
    this.listeners = new Set();
    this.state = { phase: 'unprepared' };
    this.child = null;
    this.starting = null;
    this.stopping = null;
    this.pending = new Map();
    this.stdout = '';
    this.stderr = '';
    this.lastError = null;
  }

  snapshot() { return this.lastError === null ? this.state : { ...this.state, lastError: this.lastError }; }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setState(state) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }

  recordError(error) {
    this.lastError = error?.code === 'INVALID_AUDIO'
      ? 'The recording was not canonical PCM16 mono 16 kHz WAV.'
      : 'The last Parakeet inference failed. Run Test speech recognition for details.';
    for (const listener of this.listeners) listener();
  }

  clearError() {
    if (this.lastError === null) return;
    this.lastError = null;
    for (const listener of this.listeners) listener();
  }

  async inspect() {
    const executable = await resolveExecutable(this.config);
    const hasExecutable = await exists(executable);
    const hasModel = await modelReady(this.config.parakeetModelDirectory);
    return { executable, hasExecutable, hasModel };
  }

  async prepare() {
    if (this.state.phase === 'ready') return;
    if (this.starting) return this.starting;
    if (this.stopping) await this.stopping;
    this.starting = this.start().finally(() => { this.starting = null; });
    return this.starting;
  }

  async start() {
    const { executable, hasExecutable, hasModel } = await this.inspect();
    if (!hasExecutable) {
      const error = Object.assign(new Error('Parakeet executable missing'), { code: 'ENGINE_UNAVAILABLE' });
      this.setState({ phase: 'failed', message: safeMessage(error) });
      throw error;
    }
    if (!hasModel) {
      const error = Object.assign(new Error('Parakeet model missing'), { code: 'MODEL_MISSING' });
      this.setState({ phase: 'unprepared', message: safeMessage(error) });
      throw error;
    }
    this.setState({ phase: 'loading', startedAt: Date.now() });
    const child = spawn(executable, ['--model-dir', this.config.parakeetModelDirectory, '--threads', String(this.config.parakeetThreads)], {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child = child;
    this.stdout = '';
    this.stderr = '';
    const ready = Promise.withResolvers();
    let readySettled = false;
    const settleReady = (error, value) => {
      if (readySettled) return;
      readySettled = true;
      if (error) ready.reject(error);
      else ready.resolve(value);
    };

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      this.stdout = (this.stdout + chunk).slice(-1024 * 1024);
      let newline;
      while ((newline = this.stdout.indexOf('\n')) >= 0) {
        const line = this.stdout.slice(0, newline);
        this.stdout = this.stdout.slice(newline + 1);
        this.handleLine(line, settleReady);
      }
    });
    child.stderr.on('data', chunk => { this.stderr = (this.stderr + chunk).slice(-64 * 1024); });
    child.on('error', cause => {
      const error = Object.assign(new Error('Parakeet process failed'), { code: cause?.code === 'ENOENT' ? 'ENGINE_UNAVAILABLE' : 'ENGINE_FAILED', cause });
      settleReady(error);
      this.failPending(error);
      if (this.child === child) this.child = null;
      if (!readySettled || this.state.phase !== 'ready') this.setState({ phase: 'failed', message: safeMessage(error) });
    });
    child.on('close', (code, exitSignal) => {
      if (this.child === child) this.child = null;
      const error = Object.assign(new Error(`Parakeet exited with ${exitSignal ?? code}`), { code: 'ENGINE_FAILED' });
      settleReady(error);
      this.failPending(error);
      if (this.state.phase === 'ready' || this.state.phase === 'loading') this.setState({ phase: 'failed', message: safeMessage(error) });
    });
    child.stdin.on('error', () => { /* close/error events own the failure */ });

    const timeout = setTimeout(() => {
      const error = Object.assign(new Error('Parakeet load timed out'), { code: 'ENGINE_FAILED' });
      settleReady(error);
      try { child.kill('SIGTERM'); } catch { /* best effort */ }
    }, this.config.synthesisTimeoutMs);
    timeout.unref?.();
    try {
      await ready.promise;
      this.setState({ phase: 'ready' });
    } finally {
      clearTimeout(timeout);
    }
  }

  handleLine(line, settleReady) {
    if (line.trim() === '') return;
    let message;
    try { message = JSON.parse(line); } catch { return; }
    if (message.type === 'ready') {
      settleReady(null, true);
      return;
    }
    if (message.type === 'fatal') {
      const error = Object.assign(new Error('Parakeet load failed'), { code: 'ENGINE_FAILED' });
      settleReady(error);
      this.setState({ phase: 'failed', message: safeMessage(error) });
      return;
    }
    const pending = this.pending.get(message.id);
    if (pending === undefined) return;
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    if (message.type === 'result') pending.resolve({ text: String(message.text ?? ''), audioSeconds: Number(message.audioSeconds ?? 0), inferenceSeconds: Number(message.inferenceSeconds ?? 0) });
    else pending.reject(Object.assign(new Error('Parakeet inference failed'), { code: 'ENGINE_FAILED' }));
  }

  failPending(error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  async transcribe(audio, language, signal) {
    const wave = validateWave(audio, this.config.maxDurationSeconds);
    signal.throwIfAborted();
    await this.prepare();
    signal.throwIfAborted();
    const child = this.child;
    if (!child || child.stdin.destroyed || !child.stdin.writable) throw Object.assign(new Error('Parakeet worker unavailable'), { code: 'ENGINE_FAILED' });
    const id = randomUUID();
    const line = `${JSON.stringify({ id, wav: Buffer.from(audio).toString('base64') })}\n`;
    const result = new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.get(id) !== pending) return;
        this.pending.delete(id);
        reject(Object.assign(new Error('Parakeet inference timed out'), { code: 'ENGINE_FAILED' }));
      }, this.config.synthesisTimeoutMs);
      timer.unref?.();
      const pending = { resolve, reject, timer };
      this.pending.set(id, pending);
      const abort = () => {
        if (this.pending.get(id) !== pending) return;
        this.pending.delete(id);
        clearTimeout(timer);
        reject(Object.assign(new Error('cancelled'), { name: 'AbortError', code: 'ABORT_ERR' }));
      };
      signal.addEventListener('abort', abort, { once: true });
      pending.cleanup = () => signal.removeEventListener('abort', abort);
      const originalResolve = pending.resolve;
      pending.resolve = value => { pending.cleanup?.(); originalResolve(value); };
      const originalReject = pending.reject;
      pending.reject = error => { pending.cleanup?.(); originalReject(error); };
    });
    try {
      if (!child.stdin.write(line)) await once(child.stdin, 'drain');
      signal.throwIfAborted();
      return await result;
    } catch (error) {
      const pending = this.pending.get(id);
      if (pending) {
        this.pending.delete(id);
        clearTimeout(pending.timer);
        pending.cleanup?.();
      }
      throw error;
    }
  }

  async cancel() {
    const child = this.child;
    if (!child) {
      this.setState({ phase: 'cancelled' });
      return;
    }
    if (this.stopping) return this.stopping;
    this.stopping = (async () => {
      this.setState({ phase: 'cancelling', startedAt: Date.now() });
      const closed = once(child, 'close');
      try { child.kill('SIGTERM'); } catch { /* best effort */ }
      await Promise.race([closed, new Promise(resolve => setTimeout(resolve, 3000))]);
      if (child.exitCode === null && child.signalCode === null) {
        try { child.kill('SIGKILL'); } catch { /* best effort */ }
        await Promise.race([once(child, 'close'), new Promise(resolve => setTimeout(resolve, 1000))]);
      }
      this.failPending(Object.assign(new Error('cancelled'), { name: 'AbortError', code: 'ABORT_ERR' }));
      this.setState({ phase: 'cancelled' });
    })().finally(() => { this.stopping = null; });
    return this.stopping;
  }
}

export function createParakeetProvider(config) {
  const worker = new ParakeetWorker(config);
  return {
    info: {
      id: 'parakeet-local',
      name: 'Parakeet TDT 0.6B v3 (local)',
      location: 'host-local',
      languages: LANGUAGES,
      setupEstimate: {
        recommendedDiskBytes: 500 * 1024 * 1024,
        expectedMemoryBytes: 2 * 1024 * 1024 * 1024,
        minimumMinutes: 2,
        maximumMinutes: 10,
      },
    },
    preparation: {
      snapshot: () => worker.snapshot(),
      subscribe: listener => worker.subscribe(listener),
      prepare: () => { void worker.prepare().catch(() => undefined); },
      cancel: () => worker.cancel(),
    },
    async transcribe(input, signal) {
      try {
        const result = await worker.transcribe(input.audio, input.language, signal);
        worker.clearError();
        return { text: result.text.trim(), audioSeconds: result.audioSeconds || validateWave(input.audio, config.maxDurationSeconds).audioSeconds, inferenceSeconds: result.inferenceSeconds };
      } catch (error) {
        worker.recordError(error);
        throw error;
      }
    },
    async describe() { return await worker.inspect(); },
    async prepare() { await worker.prepare(); },
    async cancel() { await worker.cancel(); },
  };
}
