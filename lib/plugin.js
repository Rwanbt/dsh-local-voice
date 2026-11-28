import { randomUUID } from 'node:crypto';
import { normalizeConfig } from './defaults.js';
import { errorStatus, publicErrorCode, readBody, readJson, requestLifetime, sendBytes, sendFailure, sendJson } from './http.js';
import { saveHuggingFaceToken, verifyHuggingFaceToken } from './huggingface.js';
import { PLATFORM_KEY } from './platform.js';
import { createSetupManager } from './setup.js';
import { createParakeetProvider, LANGUAGES as STT_LANGUAGES } from './stt/parakeet.js';
import { createStreamingManager, MAX_STREAM_CHUNK_BYTES, STREAMING_CAPABILITIES } from './stt/streaming.js';
import { assistantText, speechText } from './text.js';
import { describeTts, listVoices, synthesize } from './tts/index.js';
import { validateWave } from './wav.js';

export const inject = ['speechToText', 'webServer', 'sessionQuery'];

const JSON_LIMIT = 64 * 1024;

function method(req, res, expected) {
  if (req.method === expected) return true;
  sendFailure(res, 405, 'method_not_allowed');
  return false;
}

function languageOf(value, fallback = 'auto') {
  const language = String(value || fallback);
  if (!STT_LANGUAGES.includes(language)) throw Object.assign(new Error('unsupported language'), { code: 'INVALID_REQUEST' });
  return language;
}

function sequenceOf(value) {
  if ((typeof value !== 'string' && typeof value !== 'number') || !/^\d+$/u.test(String(value))) {
    throw Object.assign(new Error('invalid sequence'), { code: 'INVALID_REQUEST' });
  }
  const sequence = Number(value);
  if (!Number.isSafeInteger(sequence) || sequence < 0) throw Object.assign(new Error('invalid sequence'), { code: 'INVALID_REQUEST' });
  return sequence;
}

function textRequest(value, config) {
  if (typeof value.text !== 'string' || value.text.trim() === '') throw Object.assign(new Error('text is required'), { code: 'INVALID_REQUEST' });
  const text = speechText(value.text, config.maxTextCharacters);
  if (text === '') throw Object.assign(new Error('text contains no speakable content'), { code: 'INVALID_REQUEST' });
  return {
    text,
    language: typeof value.language === 'string' && value.language !== '' ? value.language : config.ttsLanguage,
    voice: typeof value.voice === 'string' && value.voice !== '' ? value.voice : config.ttsVoice,
    speed: typeof value.speed === 'number' && Number.isFinite(value.speed) ? Math.max(0.25, Math.min(4, value.speed)) : 1,
  };
}

async function messageSpeech(ctx, value, config) {
  if (typeof value.sessionId !== 'string' || value.sessionId.length === 0 || value.sessionId.length > 200
    || typeof value.messageId !== 'string' || value.messageId.length === 0 || value.messageId.length > 200) {
    throw Object.assign(new Error('sessionId and messageId are required'), { code: 'INVALID_REQUEST' });
  }
  const snapshot = await ctx.sessionQuery.readSession(value.sessionId);
  const event = snapshot.events.find(candidate => candidate.type === 'assistant/message'
    && candidate.data?.message?.id === value.messageId);
  if (event === undefined) throw Object.assign(new Error('assistant message not found'), { status: 404 });
  const markdown = assistantText(event.data.message.content);
  const text = speechText(markdown, config.maxTextCharacters);
  if (text === '') throw Object.assign(new Error('assistant message contains no speakable text'), { code: 'INVALID_REQUEST' });
  return {
    text,
    language: typeof value.language === 'string' && value.language !== '' ? value.language : config.ttsLanguage,
    voice: typeof value.voice === 'string' && value.voice !== '' ? value.voice : config.ttsVoice,
    speed: typeof value.speed === 'number' && Number.isFinite(value.speed) ? Math.max(0.25, Math.min(4, value.speed)) : 1,
  };
}

async function statusPayload(config, provider, setup) {
  const [tts, setupStatus, diagnostics] = await Promise.all([
    describeTts(config),
    setup.getStatus(),
    provider.describe(),
  ]);
  const preparation = provider.preparation.snapshot();
  return {
    platform: PLATFORM_KEY,
    setup: setupStatus,
    stt: {
      provider: provider.info.id,
      name: provider.info.name,
      available: preparation.phase === 'ready',
      preparation,
      languages: STT_LANGUAGES,
      modelDirectory: config.parakeetModelDirectory,
      executable: diagnostics.executable,
      hasExecutable: diagnostics.hasExecutable,
      hasModel: diagnostics.hasModel,
      maxAudioBytes: config.maxAudioBytes,
      maxDurationSeconds: config.maxDurationSeconds,
      streaming: { ...STREAMING_CAPABILITIES, available: preparation.phase === 'ready' },
    },
    tts: { ...tts, maxTextCharacters: config.maxTextCharacters },
  };
}

function handleEvents(req, res, clients) {
  if (req.method !== 'GET') { sendFailure(res, 405, 'method_not_allowed'); return; }
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(200, {
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-type': 'text/event-stream; charset=utf-8',
    connection: 'keep-alive',
  });
  res.write(': connected\nretry: 3000\n\n');
  clients.add(res);
  const heartbeat = setInterval(() => {
    if (res.destroyed || res.writableEnded) return;
    try { res.write(': heartbeat\n\n'); } catch { cleanup(); }
  }, 15000);
  heartbeat.unref?.();
  const cleanup = () => {
    clearInterval(heartbeat);
    clients.delete(res);
    req.off('aborted', cleanup);
    res.off('close', cleanup);
  };
  req.on('aborted', cleanup);
  res.on('close', cleanup);
}

async function handle(ctx, config, provider, setup, setupSignal, setupOperations, clients, streaming, req, res) {
  const url = new URL(req.url ?? '/', 'http://local-voice');
  if (url.pathname === '/api/local-voice/events') { handleEvents(req, res, clients); return; }
  const lifetime = requestLifetime(req, res);
  try {
    if (url.pathname === '/api/local-voice/status') {
      if (!method(req, res, 'GET')) return;
      sendJson(res, 200, await statusPayload(config, provider, setup));
      return;
    }

    if (url.pathname === '/api/local-voice/setup/parakeet' || url.pathname === '/api/local-voice/setup/phonon') {
      if (!method(req, res, 'POST')) return;
      if (url.pathname.endsWith('/parakeet')) {
        const diagnostics = await provider.describe();
        if (!diagnostics.hasExecutable) throw Object.assign(new Error('Parakeet executable is unavailable for this platform'), { code: 'ENGINE_UNAVAILABLE' });
      }
      const controller = new AbortController();
      const operationId = randomUUID();
      const operationSignal = AbortSignal.any([controller.signal, setupSignal]);
      const work = url.pathname.endsWith('/parakeet')
        ? setup.installParakeet({ signal: operationSignal }).then(() => provider.prepare())
        : setup.preparePhonon({ config, signal: operationSignal });
      const promise = work.catch(() => undefined).finally(() => { setupOperations.delete(operationId); });
      setupOperations.set(operationId, { controller, promise });
      sendJson(res, 202, { operationId, ...await setup.getStatus() });
      return;
    }

    if (url.pathname === '/api/local-voice/setup/cancel') {
      if (!method(req, res, 'POST')) return;
      const value = await readJson(req, JSON_LIMIT);
      const operation = setupOperations.get(value.operationId);
      if (operation === undefined) { sendJson(res, 404, { cancelled: false }); return; }
      operation.controller.abort();
      sendJson(res, 200, { cancelled: true });
      return;
    }

    if (url.pathname === '/api/local-voice/prepare') {
      if (!method(req, res, 'POST')) return;
      await provider.prepare();
      sendJson(res, 200, await statusPayload(config, provider, setup));
      return;
    }

    if (url.pathname === '/api/local-voice/stt') {
      if (!method(req, res, 'POST')) return;
      const type = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase();
      if (!['audio/wav', 'audio/x-wav', 'application/octet-stream'].includes(type)) {
        sendFailure(res, 415, 'unsupported_media_type');
        return;
      }
      const audio = await readBody(req, config.maxAudioBytes);
      validateWave(audio, config.maxDurationSeconds);
      const language = languageOf(url.searchParams.get('language'));
      const spec = ctx.speechToText.resolve({ audio, providerId: provider.info.id, language });
      const transcript = await ctx.speechToText.transcribe(spec, lifetime.signal);
      sendJson(res, 200, transcript);
      return;
    }

    if (url.pathname === '/api/local-voice/stt/stream') {
      if (!method(req, res, 'POST')) return;
      const value = await readJson(req, JSON_LIMIT);
      const language = languageOf(value.language);
      await provider.prepare();
      lifetime.signal.throwIfAborted();
      sendJson(res, 201, streaming.start(language));
      return;
    }

    if (url.pathname === '/api/local-voice/stt/chunk') {
      if (!method(req, res, 'POST')) return;
      const type = String(req.headers['content-type'] ?? '').split(';', 1)[0].trim().toLowerCase();
      if (type !== 'application/octet-stream') { sendFailure(res, 415, 'unsupported_media_type'); return; }
      const id = url.searchParams.get('id');
      if (typeof id !== 'string' || id === '' || id.length > 100) throw Object.assign(new Error('invalid stream id'), { code: 'INVALID_REQUEST' });
      const sequence = sequenceOf(url.searchParams.get('seq'));
      const pcm = await readBody(req, MAX_STREAM_CHUNK_BYTES);
      sendJson(res, 200, await streaming.append(id, sequence, pcm, lifetime.signal));
      return;
    }

    if (url.pathname === '/api/local-voice/stt/cancel') {
      if (!method(req, res, 'POST')) return;
      const value = await readJson(req, JSON_LIMIT);
      if (typeof value.id !== 'string' || value.id === '' || value.id.length > 100) throw Object.assign(new Error('invalid stream id'), { code: 'INVALID_REQUEST' });
      sendJson(res, 200, streaming.cancel(value.id));
      return;
    }

    if (url.pathname === '/api/local-voice/hf-token') {
      if (!method(req, res, 'POST')) return;
      const value = await readJson(req, JSON_LIMIT);
      const account = await verifyHuggingFaceToken(value.token, lifetime.signal);
      await saveHuggingFaceToken(value.token);
      await setup.recheckPhonon();
      sendJson(res, 200, { authConfigured: true, account });
      return;
    }

    if (url.pathname === '/api/local-voice/voices') {
      if (!method(req, res, 'GET')) return;
      sendJson(res, 200, { voices: await listVoices(config, lifetime.signal) });
      return;
    }

    if (url.pathname === '/api/local-voice/tts' || url.pathname === '/api/local-voice/speak') {
      if (!method(req, res, 'POST')) return;
      const value = await readJson(req, JSON_LIMIT);
      const request = url.pathname.endsWith('/speak')
        ? await messageSpeech(ctx, value, config)
        : textRequest(value, config);
      const audio = await synthesize(config, request, lifetime.signal);
      sendBytes(res, 200, audio.bytes, audio.contentType, {
        'x-dsh-voice-engine': audio.engine,
        'content-disposition': 'inline; filename="dsh-voice.wav"',
      });
      return;
    }

    sendFailure(res, 404, 'not_found');
  } catch (error) {
    if (lifetime.signal.aborted) {
      sendFailure(res, 499, 'cancelled');
      return;
    }
    const status = errorStatus(error);
    if (status >= 500) console.warn(`[local-voice] ${publicErrorCode(error)}`);
    sendFailure(res, status, publicErrorCode(error));
  } finally {
    lifetime.dispose();
  }
}

/** Compose the local recognizer, interchangeable synthesizer and authenticated browser routes. */
export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig);
  const provider = createParakeetProvider(config);
  const streaming = createStreamingManager({ provider, config });
  const setup = createSetupManager({ config });
  const setupSignal = new AbortController();
  const setupOperations = new Map();
  const clients = new Set();
  ctx.effect(() => ctx.on('session/event', (session, event) => {
    if (event.type !== 'assistant/message' || event.data?.interrupted === true) return;
    const messageId = event.data?.message?.id;
    if (typeof messageId !== 'string' || messageId === '') return;
    const payload = `data: ${JSON.stringify({ sessionId: session.id, messageId })}\n\n`;
    for (const res of clients) {
      if (res.destroyed || res.writableEnded) { clients.delete(res); continue; }
      try { res.write(payload); } catch { clients.delete(res); }
    }
  }), 'local-voice: assistant events');
  ctx.effect(() => () => {
    for (const res of clients) { try { res.end(); } catch { /* best effort */ } }
    clients.clear();
  }, 'local-voice: event clients');
  ctx.effect(() => ctx.speechToText.register(provider), 'local-voice: parakeet provider');
  ctx.effect(() => () => streaming.dispose(), 'local-voice: streaming sessions');
  ctx.effect(() => async () => { await provider.cancel(); }, 'local-voice: parakeet worker');
  ctx.effect(() => () => {
    setupSignal.abort();
    for (const operation of setupOperations.values()) operation.controller.abort();
    setupOperations.clear();
  }, 'local-voice: setup lifetime');
  void provider.prepare().catch(error => {
    console.warn(`[local-voice] automatic Parakeet preparation: ${error?.code ?? 'failed'}`);
  });

  for (const path of [
    '/api/local-voice/status', '/api/local-voice/events', '/api/local-voice/setup/parakeet',
    '/api/local-voice/setup/phonon', '/api/local-voice/setup/cancel', '/api/local-voice/prepare', '/api/local-voice/stt',
    '/api/local-voice/stt/stream', '/api/local-voice/stt/chunk', '/api/local-voice/stt/cancel',
    '/api/local-voice/hf-token', '/api/local-voice/voices', '/api/local-voice/tts', '/api/local-voice/speak',
  ]) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path,
      handler: (req, res) => handle(ctx, config, provider, setup, setupSignal.signal, setupOperations, clients, streaming, req, res),
    }), `local-voice: route ${path}`);
  }
}
