import { spawn } from 'node:child_process';

export class ProcessFailure extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'ProcessFailure';
    this.code = code;
  }
}

/** Run one untrusted-output process with bounded buffers and joined cancellation. */
export function runProcess(command, args, options = {}) {
  const {
    input,
    signal,
    timeoutMs = 600000,
    maximumOutputBytes = 64 * 1024,
    cwd,
    env = process.env,
  } = options;
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ProcessFailure('ABORT_ERR', 'cancelled'));
      return;
    }
    let child;
    try {
      child = spawn(command, args, {
        cwd,
        env,
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (cause) {
      reject(new ProcessFailure('ENGINE_UNAVAILABLE', 'engine executable is unavailable', { cause }));
      return;
    }

    const stdout = [];
    const stderr = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let settled = false;
    let timer;
    let abortHandler;
    let failure = null;

    const cleanup = () => {
      if (timer !== undefined) clearTimeout(timer);
      if (abortHandler && signal) signal.removeEventListener('abort', abortHandler);
    };
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(value);
    };
    const stop = code => {
      failure = new ProcessFailure(code, code === 'SYNTHESIS_TIMEOUT' ? 'engine timed out' : 'cancelled');
      try { child.kill('SIGTERM'); } catch { /* process may already have exited */ }
      const killTimer = setTimeout(() => {
        try { child.kill('SIGKILL'); } catch { /* best effort */ }
      }, 2000);
      killTimer.unref?.();
    };
    const collect = (target, chunk, maximum, setSize) => {
      const current = target.reduce((total, item) => total + item.byteLength, 0);
      const next = current + chunk.byteLength;
      if (next > maximum) {
        stop('ENGINE_OUTPUT_TOO_LARGE');
        return;
      }
      target.push(chunk);
      setSize(next);
    };

    child.stdout.on('data', chunk => collect(stdout, chunk, maximumOutputBytes, value => { stdoutBytes = value; }));
    child.stderr.on('data', chunk => collect(stderr, chunk, maximumOutputBytes, value => { stderrBytes = value; }));
    child.on('error', cause => {
      failure = new ProcessFailure(cause?.code === 'ENOENT' ? 'ENGINE_UNAVAILABLE' : 'ENGINE_FAILED', 'engine process failed', { cause });
    });
    child.on('close', (code, exitSignal) => {
      if (settled) return;
      if (failure) finish(failure);
      else if (code !== 0) {
        const error = new ProcessFailure('ENGINE_FAILED', `engine exited with ${exitSignal ?? code}`);
        error.stderr = Buffer.concat(stderr, stderrBytes).toString('utf8');
        finish(error);
      } else finish(null, {
        stdout: Buffer.concat(stdout, stdoutBytes),
        stderr: Buffer.concat(stderr, stderrBytes),
      });
    });

    timer = setTimeout(() => stop('SYNTHESIS_TIMEOUT'), timeoutMs);
    timer.unref?.();
    if (signal) {
      abortHandler = () => stop('ABORT_ERR');
      signal.addEventListener('abort', abortHandler, { once: true });
    }
    if (input !== undefined) {
      child.stdin.on('error', () => { /* child close owns the final error */ });
      child.stdin.end(input);
    } else {
      child.stdin.end();
    }
  });
}
