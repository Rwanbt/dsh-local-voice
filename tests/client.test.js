import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const mobileRequire = createRequire('/mnt/stockage/App/dsh-mobile/package.json');
const React = mobileRequire('react');
const { renderToStaticMarkup } = mobileRequire('react-dom/server');

function store(value) {
  return { getSnapshot: () => value, subscribe: () => () => {} };
}

async function loadClient() {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
  let loaded;
  const effects = [];
  const registrations = [];
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load(definition) { loaded = definition; } } },
    localStorage: { getItem() { return null; }, setItem() {} },
    console, setTimeout, clearTimeout, setInterval, clearInterval,
  }, { filename: 'client.js' });
  const module = loaded.factory(() => React);
  module.apply({
    effect(effect) { effects.push(effect); return () => {}; },
    locale: { register() { return () => {}; } },
    slots: {
      inject(_key, callback) { callback(); return () => {}; },
      register(definition, component) { registrations.push({ ...definition, component }); return () => {}; },
    },
  });
  return { effects, registrations, source };
}

test('client module loads and registers composer, answer and settings surfaces', async () => {
  const { effects, registrations } = await loadClient();
  assert.equal(effects.length, 5);
  assert.deepEqual(registrations.map(item => [item.name, item.id ?? item.key]), [
    ['conversation.input.activity', 'local-voice'],
    ['conversation.chat.assistant-actions', 'local-voice-speak'],
    ['plugins.bundle.config', '@local/dsh-voice'],
  ]);
});

test('voice components render accessible controls without a live browser', async () => {
  const { registrations } = await loadClient();
  const status = store({
    stt: { available: true, name: 'Parakeet', modelDirectory: '/models/parakeet', executable: '/bin/parakeet', hasExecutable: true, maxDurationSeconds: 60, streaming: { available: true } },
    tts: { available: true, engine: 'phonon', model: 'hf://gradium/phonon-40m-multilingual', authConfigured: false },
    setup: { parakeet: { phase: 'ready' }, phonon: { phase: 'auth_required' } },
  });
  const autoRead = store(false);
  const activeSession = store('session');
  const sttLanguage = store('auto');
  const ttsLanguage = store('fr');
  const ttsVoice = store('default');
  const voiceCatalog = store({ voices: [
    { id: 'default', name: 'default', language: 'auto', description: '' },
    { id: 'fr-1', name: 'Noémie', language: 'fr', description: 'French voice' },
    { id: 'en-1', name: 'Zoey', language: 'en', description: 'English voice' },
  ], loading: false, error: '' });
  const loadVoices = async () => {};
  const refresh = async () => {};
  const stopAuto = () => {};
  const setAutoRead = () => {};
  const useChat = selector => selector({
    order: ['node'],
    nodes: { get: () => ({ kind: 'assistant-step', data: { blocks: [{ kind: 'text', text: 'Answer preview' }], finalNode: { messageId: 'message', time: 1 } } }) },
  });
  const t = key => key;
  const common = { status, autoRead, setAutoRead, activeSession, sttLanguage, ttsLanguage, ttsVoice, voiceCatalog, loadVoices, refresh, stopAuto, useChat, t };
  const composer = renderToStaticMarkup(React.createElement(registrations[0].component, {
    ...common, sessionId: 'session', locked: false, onActiveChange() {}, openSettings() {}, stopAuto() {},
    inputActions: { captureInsertion: () => ({}), insertText: () => true },
  }));
  assert.match(composer, /aria-label="dictate"/u);
  assert.doesNotMatch(composer, /aria-pressed=/u);
  const answer = renderToStaticMarkup(React.createElement(registrations[1].component, {
    ...common, sessionId: 'session', messageId: 'message',
  }));
  assert.match(answer, /aria-label="speak"/u);
  assert.match(answer, /aria-label="autoDevice"/u);
  assert.match(answer, /aria-pressed="false"/u);
  assert.match(answer, />A</u);
  const settings = renderToStaticMarkup(React.createElement(registrations[2].component, common));
  assert.match(settings, />settings</u);
  assert.match(settings, /data-quick-start/u);
  assert.match(settings, />liveTranscription</u);
  assert.match(settings, /aria-label="ttsVoice"/u);
  assert.match(settings, />Noémie</u);
  assert.doesNotMatch(settings, />Zoey</u);
  assert.match(settings, /licenseNote/u);
});

test('client streaming path uses PCM16 HTTP chunks and keeps previews separate from final insertion', async () => {
  const { source } = await loadClient();
  assert.match(source, /AudioWorkletNode/u);
  assert.match(source, /sampleRate \/ 16000/u);
  assert.match(source, /api\/local-voice\/stt\/stream/u);
  assert.match(source, /api\/local-voice\/stt\/chunk/u);
  assert.match(source, /api\/local-voice\/stt\/cancel/u);
  assert.match(source, /application\/octet-stream/u);
  assert.match(source, /setPreview\(text\)/u);
  assert.match(source, /active\.uploader\?\.cancel\(\)/u);
  assert.match(source, /api\/local-voice\/stt\?language/u);
  assert.doesNotMatch(source, /insertText\(preview/u);
});

function loadWorklet(source, rate = 48000) {
  const match = source.match(/const PCM_WORKLET = `([\s\S]*?)`;/u);
  assert.ok(match, 'PCM worklet source is present');
  let Processor;
  const messages = [];
  class FakeProcessor {
    constructor() {
      this.port = { postMessage: value => messages.push(value) };
    }
  }
  vm.runInNewContext(match[1], {
    AudioWorkletProcessor: FakeProcessor,
    sampleRate: rate,
    Int16Array,
    Math,
    Number,
    registerProcessor(_name, implementation) { Processor = implementation; },
  }, { filename: 'pcm-worklet.js' });
  return { processor: new Processor(), messages };
}

test('PCM worklet resamples 48 kHz to 16 kHz and flushes the final remainder', async () => {
  const { source } = await loadClient();
  const { processor, messages } = loadWorklet(source);
  const input = new Float32Array(128);
  input.fill(0.5);
  for (let index = 0; index < 375; index++) processor.process([[input]]);
  const total = messages.reduce((sum, message) => sum + (message.type === 'pcm' ? message.length : 0), 0);
  assert.equal(total, 16000);
  assert.equal(messages.filter(message => message.type === 'pcm').length, 10);
  processor.port.onmessage({ data: { type: 'flush' } });
  assert.equal(messages.at(-1).type, 'flushed');
});

test('PCM worklet flush preserves a partial 100 ms frame', async () => {
  const { source } = await loadClient();
  const { processor, messages } = loadWorklet(source);
  const input = new Float32Array(128);
  input.fill(0.25);
  for (let index = 0; index < 10; index++) processor.process([[input]]);
  processor.port.onmessage({ data: { type: 'flush' } });
  assert.equal(messages[0].type, 'pcm');
  assert.equal(messages[0].length, 427);
  assert.equal(messages[1].type, 'flushed');
});

function loadUploader(source, voiceFetch) {
  const start = source.indexOf('    class StreamingUploader {');
  const end = source.indexOf('    async function voiceFetch', start);
  assert.ok(start >= 0 && end > start, 'streaming uploader source is present');
  const context = { voiceFetch, Uint8Array, encodeURIComponent, AbortController, AbortSignal, console };
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.StreamingUploader = StreamingUploader;`, context, { filename: 'streaming-uploader.js' });
  return context.StreamingUploader;
}

test('PCM worklet resamples 44.1 kHz with a non-constant signal', async () => {
  const { source } = await loadClient();
  const { processor, messages } = loadWorklet(source, 44100);
  const input = new Float32Array(128);
  for (let index = 0; index < 345; index++) {
    for (let sample = 0; sample < input.length; sample++) input[sample] = Math.sin(2 * Math.PI * 440 * (index * input.length + sample) / 44100);
    processor.process([[input]]);
  }
  const total = messages.reduce((sum, message) => sum + (message.type === 'pcm' ? message.length : 0), 0);
  assert.equal(total, 16000);
  const values = messages.filter(message => message.type === 'pcm').flatMap(message => Array.from(new Int16Array(message.buffer, 0, message.length)));
  assert.ok(Math.max(...values) > 10000);
  assert.ok(Math.min(...values) < -10000);
});

test('PCM worklet attenuates frequencies above the 8 kHz Nyquist target', async () => {
  const { source } = await loadClient();
  const { processor, messages } = loadWorklet(source);
  const input = new Float32Array(128);
  for (let index = 0; index < 375; index++) {
    for (let sample = 0; sample < input.length; sample++) input[sample] = 0.8 * Math.sin(2 * Math.PI * 12000 * (index * input.length + sample) / 48000);
    processor.process([[input]]);
  }
  const values = messages.filter(message => message.type === 'pcm').flatMap(message => Array.from(new Int16Array(message.buffer, 0, message.length)));
  const rms = Math.sqrt(values.reduce((sum, value) => sum + (value / 32768) ** 2, 0) / values.length);
  assert.ok(rms < 0.2, `aliased RMS ${rms}`);
});

test('capture limit honors both configured duration and WAV byte cap', async () => {
  const { source } = await loadClient();
  const start = source.indexOf('    function captureLimit(');
  const end = source.indexOf('    function VoiceControls', start);
  const context = {};
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.captureLimit = captureLimit;`, context);
  assert.equal(context.captureLimit({ maxDurationSeconds: 60, maxAudioBytes: 4194304 }), 60);
  assert.equal(context.captureLimit({ maxDurationSeconds: 60, maxAudioBytes: 44 + 32000 }), 1);
  assert.equal(context.captureLimit({ maxDurationSeconds: 0.5, maxAudioBytes: 4194304 }), 0.5);
});

test('streaming uploader queues PCM before open, orders chunks, forwards partials and cancels', async () => {
  const { source } = await loadClient();
  const calls = [];
  const partials = [];
  const Uploader = loadUploader(source, async (path, options) => {
    calls.push({ path, options });
    if (path.endsWith('/stt/stream')) return { json: async () => ({ id: 'session' }) };
    if (path.includes('/stt/chunk')) return { json: async () => ({ type: 'partial', text: 'bonjour' }) };
    return { json: async () => ({ type: 'final', text: 'bonjour le monde' }) };
  });
  const uploader = new Uploader('fr', text => partials.push(text), () => {}, new AbortController().signal);
  uploader.push(new Int16Array(1600));
  uploader.push(new Int16Array(1600));
  await uploader.start();
  while (uploader.flushing) await uploader.flushing;
  const chunk = calls.find(call => call.path.includes('/stt/chunk'));
  assert.match(chunk.path, /seq=0/u);
  assert.equal(chunk.options.body.byteLength, 6400);
  assert.deepEqual(partials, ['bonjour']);
  uploader.cancel();
  const cancel = calls.find(call => call.path.endsWith('/stt/cancel'));
  assert.deepEqual(JSON.parse(cancel.options.body), { id: 'session' });
  assert.equal(calls.some(call => call.path.endsWith('/stt/finish')), false);
});

test('linked AbortSignal fallback works without AbortSignal.any', async () => {
  const { source } = await loadClient();
  const start = source.indexOf('    function linkedSignal(');
  const end = source.indexOf('    async function voiceFetch', start);
  const context = { AbortController, AbortSignal: {} };
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.linkedSignal = linkedSignal;`, context);
  const first = new AbortController();
  const second = new AbortController();
  const linked = context.linkedSignal(first.signal, second.signal);
  assert.equal(linked.aborted, false);
  second.abort(new Error('cancel'));
  assert.equal(linked.aborted, true);
  assert.equal(linked.reason.message, 'cancel');
});

test('streaming uploader closes a late-open session after cancellation', async () => {
  const { source } = await loadClient();
  let release;
  const opened = new Promise(resolve => { release = resolve; });
  const calls = [];
  const Uploader = loadUploader(source, async (path, options) => {
    calls.push({ path, options });
    if (path.endsWith('/stt/stream')) { await opened; return { json: async () => ({ id: 'late-session' }) }; }
    return { json: async () => ({ cancelled: true }) };
  });
  const uploader = new Uploader('fr', () => {}, () => {}, new AbortController().signal);
  const starting = uploader.start();
  uploader.cancel();
  release();
  await starting;
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(calls.some(call => call.path.includes('/stt/chunk')), false);
  const cancel = calls.find(call => call.path.endsWith('/stt/cancel'));
  assert.deepEqual(JSON.parse(cancel.options.body), { id: 'late-session' });
});

test('streaming uploader failure is reported and the session is cancelled', async () => {
  const { source } = await loadClient();
  const calls = [];
  const failures = [];
  const Uploader = loadUploader(source, async (path) => {
    calls.push(path);
    if (path.endsWith('/stt/stream')) return { json: async () => ({ id: 'session' }) };
    if (path.includes('/stt/chunk')) throw new Error('network');
    return { json: async () => ({ cancelled: true }) };
  });
  const uploader = new Uploader('fr', () => {}, error => failures.push(error.message), new AbortController().signal);
  await uploader.start();
  uploader.push(new Int16Array(1600));
  while (uploader.flushing) await uploader.flushing;
  assert.deepEqual(failures, ['network']);
  assert.equal(calls.some(path => path.endsWith('/stt/cancel')), true);
  assert.equal(uploader.active, false);
  assert.equal(uploader.failed.message, 'network');
});
