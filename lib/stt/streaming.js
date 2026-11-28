import { randomUUID } from 'node:crypto';
import { encodePcm16Wave } from '../wav.js';

export const STREAM_SAMPLE_RATE = 16000;
export const MAX_STREAM_CHUNK_BYTES = 256 * 1024;
export const MAX_STREAM_CHUNKS = 4096;
export const STREAMING_CAPABILITIES = Object.freeze({
  available: true,
  protocol: 'pcm16-http',
  encoding: 'pcm16le',
  sampleRate: STREAM_SAMPLE_RATE,
  partials: true,
  finalPass: true,
  finalTransport: 'complete-wav',
});

function failure(message, status, code) {
  return Object.assign(new Error(message), { status, code });
}

function nextPartialSeconds(seconds) {
  if (seconds <= 0) return 1;
  return seconds < 15 ? seconds + 2 : seconds + 10;
}

/**
 * Bounded, memory-only PCM streaming sessions in front of a batch recognizer.
 * Parakeet periodically re-reads the captured prefix for provisional text.
 * Stop cancels this preview session; the caller then transcribes its locally
 * retained complete WAV through the existing batch provider.
 */
export function createStreamingManager({ provider, config, maxSessions = 4, idleMs = 45_000 }) {
  const sessions = new Map();

  function destroy(session) {
    if (sessions.get(session.id) !== session) return;
    sessions.delete(session.id);
    clearTimeout(session.timer);
    session.controller.abort(Object.assign(new Error('streaming session closed'), { name: 'AbortError', code: 'ABORT_ERR' }));
  }

  function touch(session) {
    clearTimeout(session.timer);
    session.timer = setTimeout(() => destroy(session), idleMs);
    session.timer.unref?.();
  }

  function get(id) {
    if (typeof id !== 'string' || id === '' || id.length > 100) throw failure('invalid stream id', 400, 'INVALID_REQUEST');
    const session = sessions.get(id);
    if (session === undefined) throw failure('streaming session not found', 404, 'STREAM_NOT_FOUND');
    return session;
  }

  function start(language) {
    if (!provider.info.languages.includes(language)) throw failure('unsupported language', 400, 'INVALID_REQUEST');
    if (sessions.size >= maxSessions) throw failure('too many streaming sessions', 503, 'STREAM_LIMIT');
    const session = {
      id: randomUUID(), language, chunks: [], bytes: 0, nextSeq: 0,
      nextPartialSeconds: 1, text: '', busy: false,
      controller: new AbortController(), timer: null,
    };
    sessions.set(session.id, session);
    touch(session);
    return { id: session.id, ...STREAMING_CAPABILITIES, maxDurationSeconds: config.maxDurationSeconds };
  }

  async function append(id, seq, pcm, signal) {
    const session = get(id);
    signal.throwIfAborted();
    if (session.busy) throw failure('streaming session is busy', 409, 'STREAM_BUSY');
    if (!Number.isSafeInteger(seq) || seq < 0 || seq !== session.nextSeq) {
      destroy(session);
      throw failure('streaming sequence mismatch', 409, 'STREAM_SEQUENCE');
    }
    const bytes = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm);
    if (bytes.byteLength === 0 || bytes.byteLength % 2 !== 0) {
      destroy(session);
      throw failure('invalid PCM16 chunk', 400, 'INVALID_AUDIO');
    }
    if (bytes.byteLength > MAX_STREAM_CHUNK_BYTES) {
      destroy(session);
      throw failure('PCM16 chunk is too large', 413, 'STREAM_TOO_LARGE');
    }
    const total = session.bytes + bytes.byteLength;
    const seconds = total / 2 / STREAM_SAMPLE_RATE;
    if (session.chunks.length >= MAX_STREAM_CHUNKS || total > config.maxAudioBytes || seconds > config.maxDurationSeconds) {
      destroy(session);
      throw failure('streaming recording exceeds the configured limit', 413, 'STREAM_TOO_LARGE');
    }

    session.busy = true;
    session.nextSeq += 1;
    session.chunks.push(Buffer.from(bytes));
    session.bytes = total;
    clearTimeout(session.timer);
    session.timer = null;
    try {
      let value = { type: 'accepted', id: session.id, seq, audioSeconds: seconds };
      if (seconds >= session.nextPartialSeconds) {
        const audio = encodePcm16Wave(Buffer.concat(session.chunks, total));
        const result = await provider.transcribe({ audio, language: session.language }, AbortSignal.any([signal, session.controller.signal]));
        signal.throwIfAborted();
        session.controller.signal.throwIfAborted();
        const text = String(result.text ?? '').trim();
        if (text !== '') session.text = text;
        session.nextPartialSeconds = nextPartialSeconds(seconds);
        value = {
          type: 'partial', id: session.id, seq, text: session.text,
          audioSeconds: result.audioSeconds || seconds,
          inferenceSeconds: result.inferenceSeconds,
        };
      }
      return value;
    } catch (error) {
      destroy(session);
      throw error;
    } finally {
      session.busy = false;
      if (sessions.get(session.id) === session) touch(session);
    }
  }

  function cancel(id) {
    if (typeof id !== 'string' || id === '' || id.length > 100) throw failure('invalid stream id', 400, 'INVALID_REQUEST');
    const session = sessions.get(id);
    if (session === undefined) return { cancelled: false };
    destroy(session);
    return { cancelled: true };
  }

  function dispose() {
    for (const session of [...sessions.values()]) destroy(session);
  }

  return { start, append, cancel, dispose, size: () => sessions.size };
}
