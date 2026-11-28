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

test('client streaming path integrates provisional text into the draft and replaces it at final', async () => {
  const { source } = await loadClient();
  assert.match(source, /AudioWorkletNode/u);
  assert.match(source, /rate \/ 16000/u);
  assert.match(source, /createScriptProcessor/u);
  assert.match(source, /api\/local-voice\/stt\/stream/u);
  assert.match(source, /api\/local-voice\/stt\/chunk/u);
  assert.match(source, /api\/local-voice\/stt\/cancel/u);
  assert.match(source, /application\/octet-stream/u);
  assert.match(source, /class DraftPreview/u);
  assert.match(source, /active\.preview\.update\(text\)/u);
  assert.match(source, /active\.preview\.finish\(text\)/u);
  assert.match(source, /active\.preview\.clear\(\)/u);
  assert.match(source, /previewSelection/u);
  assert.match(source, /previewCleanup/u);
  assert.match(source, /!retryBlocked/u);
  assert.match(source, /cleanupDone/u);
  assert.match(source, /acknowledgeCleanup/u);
  assert.match(source, /active\.uploader\?\.cancel\(\)/u);
  assert.match(source, /api\/local-voice\/stt\?language/u);
  assert.doesNotMatch(source, /insertText\(preview/u);
});

function loadDraftPreview(source) {
  const start = source.indexOf('    class DraftPreview {');
  const end = source.indexOf('    function VoiceControls', start);
  assert.ok(start >= 0 && end > start, 'draft preview helper is present');
  const context = {};
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.DraftPreview = DraftPreview;`, context);
  return context;
}

function previewEditor(initialDraft, initialSpan) {
  let draft = initialDraft;
  let revision = 0;
  let caret = initialSpan.end;
  const inputActions = {
    captureInsertion: () => ({ start: caret, end: caret, draftRev: revision }),
    insertText(text, span) {
      if (span.draftRev !== revision || span.start < 0 || span.end < span.start || span.end > draft.length) return false;
      draft = draft.slice(0, span.start) + text + draft.slice(span.end);
      revision += 1;
      caret = span.start + text.length;
      return true;
    },
  };
  return {
    inputActions,
    readInput: () => ({ draft, draftRev: revision, occurrences: [] }),
    get draft() { return draft; },
    editBeforePreview() { draft = `Edit ${draft}`; revision += 1; caret += 5; },
    editInsidePreview() { draft = draft.replace('Bonjour', 'Bonsoir'); revision += 1; },
    editSecondOccurrence() { const at = draft.lastIndexOf('Bonjour'); draft = draft.slice(0, at) + 'Bonsoir' + draft.slice(at + 7); revision += 1; },
  };
}

test('DraftPreview inserts, grows and finalizes text inside the composer draft', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  assert.equal(preview.update('Bonjour'), true);
  assert.equal(editor.draft, 'Before Bonjour');
  assert.equal(preview.update('Bonjour le'), true);
  assert.equal(editor.draft, 'Before Bonjour le');
  assert.equal(preview.finish('Bonjour le monde'), true);
  assert.equal(editor.draft, 'Before Bonjour le monde');
  assert.equal(preview.active, true);
});

test('DraftPreview detects a manual edit even when the next partial text is unchanged', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  preview.update('Bonjour');
  editor.editBeforePreview();
  assert.equal(preview.update('Bonjour'), false);
  assert.equal(preview.conflicted, true);
  assert.equal(editor.draft, 'Edit Before Bonjour');
});

test('DraftPreview stops on any manual edit instead of guessing the provisional range', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  preview.update('Bonjour');
  editor.editBeforePreview();
  assert.equal(preview.update('Bonjour le'), false);
  assert.equal(preview.conflicted, true);
  assert.equal(editor.draft, 'Edit Before Bonjour');
});

test('DraftPreview stops instead of overwriting a user edit inside the preview', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  preview.update('Bonjour');
  editor.editInsidePreview();
  assert.equal(preview.update('Bonjour le'), false);
  assert.equal(preview.conflicted, true);
  assert.equal(editor.draft, 'Before Bonsoir');
});

test('DraftPreview never overwrites an identical user occurrence after an internal edit', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Bonjour ', { start: 8, end: 8, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 8, end: 8, draftRev: 0 });
  preview.update('Bonjour');
  assert.equal(editor.draft, 'Bonjour Bonjour');
  editor.editSecondOccurrence();
  assert.equal(preview.update('Bonjour le'), false);
  assert.equal(editor.draft, 'Bonjour Bonsoir');
});

test('DraftPreview cancel removes only an unchanged provisional range', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  preview.update('Bonjour');
  assert.equal(preview.clear(), true);
  assert.equal(editor.draft, 'Before ');
  assert.equal(preview.active, false);
});

test('DraftPreview reports failure when cancel cannot safely remove an edited preview', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before ', { start: 7, end: 7, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 7, draftRev: 0 });
  preview.update('Bonjour');
  editor.editInsidePreview();
  assert.equal(preview.clear(), false);
  assert.equal(editor.draft, 'Before Bonsoir');
});

test('DraftPreview does not alter a non-collapsed structured selection', () => {
  const { DraftPreview } = loadDraftPreview(loadClientSource);
  const editor = previewEditor('Before selected After', { start: 7, end: 15, draftRev: 0 });
  const preview = new DraftPreview(editor.inputActions, { start: 7, end: 15, draftRev: 0 });
  assert.equal(preview.supported, false);
  assert.equal(preview.update('Bonjour'), false);
  assert.equal(editor.draft, 'Before selected After');
});

const loadClientSource = await readFile(new URL('../client.js', import.meta.url), 'utf8');

function loadWorklet(source, rate = 48000) {
  const start = source.indexOf('    class PcmResampler {');
  const end = source.indexOf('    function encodePcmWave', start);
  assert.ok(start >= 0 && end > start, 'PCM resampler and worklet source are present');
  const build = { Float32Array, Int16Array, Math, Number };
  vm.runInNewContext(`${source.slice(start, end)}\nglobalThis.PCM_WORKLET = PCM_WORKLET;`, build, { filename: 'pcm-worklet-build.js' });
  let Processor;
  const messages = [];
  class FakeProcessor {
    constructor() {
      this.port = { postMessage: value => messages.push(value) };
    }
  }
  vm.runInNewContext(build.PCM_WORKLET, {
    AudioWorkletProcessor: FakeProcessor,
    sampleRate: rate,
    Int16Array,
    Math,
    Number,
    registerProcessor(_name, implementation) { Processor = implementation; },
  }, { filename: 'pcm-worklet.js' });
  return { processor: new Processor(), messages };
}

test('PcmResampler produces identical output for 128 and 4096 sample blocks', async () => {
  const { source } = await loadClient();
  const match = source.match(/    class PcmResampler \{[\s\S]*?\n    \}\n\n    const PCM_WORKLET_BODY/u);
  assert.ok(match);
  const context = { Float32Array, Int16Array, Math, Number };
  vm.runInNewContext(`${match[0].replace(/\n\n    const PCM_WORKLET_BODY$/u, '')}\nglobalThis.PcmResampler = PcmResampler;`, context);
  const run = size => {
    const resampler = new context.PcmResampler(48000);
    const output = [];
    const input = new Float32Array(size);
    for (let at = 0; at < 48000; at += size) {
      const count = Math.min(size, 48000 - at);
      for (let index = 0; index < count; index++) input[index] = Math.sin(2 * Math.PI * 440 * (at + index) / 48000);
      resampler.push(input.subarray(0, count), samples => output.push(...samples));
    }
    resampler.finish(samples => output.push(...samples));
    return Int16Array.from(output);
  };
  const small = run(128);
  const large = run(4096);
  assert.equal(small.length, 16000);
  assert.equal(large.length, 16000);
  assert.deepEqual(large, small);
});

test('worklet runtime failure switches to ScriptProcessor without losing capture', async () => {
  const { source } = await loadClient();
  const start = source.indexOf('    class Recording {');
  const end = source.indexOf('    class StreamingUploader', start);
  const resampler = source.match(/    class PcmResampler \{[\s\S]*?\n    \}\n\n    const PCM_WORKLET_BODY/u);
  const workletSource = source.match(/    const PCM_WORKLET_BODY = `[\s\S]*?`;\n    const PCM_WORKLET = [^\n]+/u);
  assert.ok(resampler && workletSource);
  const modes = [];
  const context = {
    sampleRate: 48000,
    audioWorklet: { addModule: async () => {} },
    resume: async () => {},
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createScriptProcessor: () => ({ connect() {}, disconnect() {}, onaudioprocess: null }),
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    destination: {},
    close: async () => {},
  };
  const worklet = { port: { postMessage() {} }, connect() {}, disconnect() {}, onerror: null };
  const stream = { getTracks: () => [{ stop() {}, addEventListener() {} }] };
  const sandbox = {
    AudioWorkletNode: function () { return worklet; },
    MediaRecorder: undefined,
    navigator: { mediaDevices: { getUserMedia: async () => stream }, wakeLock: undefined },
    window: { AudioContext: function () { return context; } },
    AbortController, Int16Array, Float32Array, Uint8Array, DataView, Math, Number, ArrayBuffer,
    encodePcmWave: () => new Uint8Array(100), encodeWave: () => new Uint8Array(),
    OfflineAudioContext: undefined, Blob, URL, setTimeout, clearTimeout, console,
  };
  vm.runInNewContext(`${resampler[0].replace(/\n\n    const PCM_WORKLET_BODY$/u, '')}\n${workletSource[0]}\n${source.slice(start, end)}\nglobalThis.Recording = Recording;`, sandbox);
  const recording = new sandbox.Recording(() => {}, () => {}, () => { throw new Error('capture should recover'); }, mode => modes.push(mode));
  await recording.start();
  assert.equal(recording.mode, 'worklet');
  worklet.onerror();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(recording.mode, 'script');
  assert.deepEqual(modes, ['worklet', 'script']);
  await recording.stop(1);
});

test('wake lock requested during disposal is still released', async () => {
  const { source } = await loadClient();
  const start = source.indexOf('    class Recording {');
  const end = source.indexOf('    class StreamingUploader', start);
  const resampler = source.match(/    class PcmResampler \{[\s\S]*?\n    \}\n\n    const PCM_WORKLET_BODY/u);
  assert.ok(resampler);
  let release;
  const wake = new Promise(resolve => { release = resolve; });
  let released = 0;
  const context = {
    sampleRate: 48000,
    resume: async () => {},
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createScriptProcessor: () => ({ connect() {}, disconnect() {}, onaudioprocess: null }),
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    destination: {}, close: async () => {},
  };
  const stream = { getTracks: () => [{ stop() {}, addEventListener() {} }] };
  const sandbox = {
    AudioContext: function () { return context; },
    MediaRecorder: undefined,
    navigator: { mediaDevices: { getUserMedia: async () => stream }, wakeLock: { request: () => wake } },
    window: { AudioContext: function () { return context; } },
    AbortController, Int16Array, Float32Array, Uint8Array, DataView, Math, Number, ArrayBuffer,
    encodePcmWave: () => new Uint8Array(100), encodeWave: () => new Uint8Array(),
    OfflineAudioContext: undefined, Blob, URL, setTimeout, clearTimeout, console,
  };
  vm.runInNewContext(`${resampler[0].replace(/\n\n    const PCM_WORKLET_BODY$/u, '')}\n${source.slice(start, end)}\nglobalThis.Recording = Recording;`, sandbox);
  const recording = new sandbox.Recording(() => {}, () => {});
  const starting = recording.start();
  await new Promise(resolve => setTimeout(resolve, 0));
  const disposing = recording.dispose();
  release({ release: async () => { released += 1; } });
  await starting;
  await disposing;
  assert.equal(released, 1);
});

test('ScriptProcessor fallback emits PCM16 frames with the shared resampler', async () => {
  const { source } = await loadClient();
  const start = source.indexOf('    class Recording {');
  const end = source.indexOf('    class StreamingUploader', start);
  const resampler = source.match(/    class PcmResampler \{[\s\S]*?\n    \}\n\n    const PCM_WORKLET_BODY/u);
  assert.ok(resampler);
  const chunks = [];
  const context = {
    sampleRate: 48000,
    resume: async () => {},
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createScriptProcessor: () => ({ connect() {}, disconnect() {}, onaudioprocess: null }),
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    destination: {},
    close: async () => {},
  };
  const stream = { getTracks: () => [{ stop() {}, addEventListener() {} }] };
  const sandbox = {
    PcmResampler: undefined,
    AudioContext: function () { return context; },
    MediaRecorder: undefined,
    navigator: { mediaDevices: { getUserMedia: async () => stream }, wakeLock: undefined },
    window: { AudioContext: function () { return context; } },
    AbortController, Int16Array, Float32Array, Uint8Array, DataView, Math, Number, ArrayBuffer,
    encodePcmWave: chunksToEncode,
    encodeWave: () => new Uint8Array(),
    OfflineAudioContext: undefined,
    Blob, URL,
    setTimeout, clearTimeout,
    console,
  };
  function chunksToEncode(items) { chunks.push(items); return new Uint8Array(44 + items.reduce((sum, item) => sum + item.length, 0) * 2); }
  vm.runInNewContext(`${resampler[0].replace(/\n\n    const PCM_WORKLET_BODY$/u, '')}\n${source.slice(start, end)}\nglobalThis.Recording = Recording;`, sandbox);
  const recording = new sandbox.Recording(() => {}, samples => chunks.push(samples));
  await recording.start();
  assert.equal(recording.mode, 'script');
  const input = new Float32Array(4096); input.fill(0.5);
  recording.processor.onaudioprocess({ inputBuffer: { getChannelData: () => input } });
  recording.processor.onaudioprocess({ inputBuffer: { getChannelData: () => input } });
  assert.ok(chunks.length > 0);
  assert.ok(chunks[0] instanceof Int16Array || ArrayBuffer.isView(chunks[0]));
  await recording.stop(1);
});

function loadRecorderPreviewer(source, voiceFetch) {
  const start = source.indexOf('    class RecorderPreviewer {');
  const end = source.indexOf('    function linkedSignal', start);
  const signalStart = source.indexOf('    function linkedSignal');
  const signalEnd = source.indexOf('    async function voiceFetch', signalStart);
  assert.ok(start >= 0 && end > start && signalEnd > signalStart);
  const context = { voiceFetch, AbortController, AbortSignal, encodeURIComponent, setInterval, clearInterval, console };
  vm.runInNewContext(`${source.slice(signalStart, signalEnd)}\n${source.slice(start, end)}\nglobalThis.RecorderPreviewer = RecorderPreviewer;`, context);
  return context.RecorderPreviewer;
}

test('MediaRecorder preview sends growing WAV snapshots and ignores stale results', async () => {
  const { source } = await loadClient();
  const calls = [];
  const partials = [];
  const Previewer = loadRecorderPreviewer(source, async (path, options) => {
    calls.push({ path, options, bytes: options.body.length });
    return { json: async () => ({ text: `preview ${calls.length}` }) };
  });
  let count = 1;
  const recording = { preview: async () => ({ audio: new Uint8Array(44 + count * 3200), chunkCount: count }) };
  const previewer = new Previewer(recording, 'fr', 60, text => partials.push(text), () => {}, new AbortController().signal);
  await previewer.tick();
  assert.equal(calls.length, 1);
  assert.deepEqual(partials, ['preview 1']);
  await previewer.tick();
  assert.equal(calls.length, 1);
  count = 2;
  await previewer.tick();
  assert.equal(calls.length, 2);
  assert.deepEqual(partials, ['preview 1', 'preview 2']);
  previewer.cancel();
});

test('MediaRecorder preview cancellation aborts an in-flight request', async () => {
  const { source } = await loadClient();
  let requestSignal;
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const Previewer = loadRecorderPreviewer(source, async (_path, options) => {
    requestSignal = options.signal;
    await pending;
    return { json: async () => ({ text: 'late' }) };
  });
  const recording = { preview: async () => ({ audio: new Uint8Array(100), chunkCount: 1 }) };
  const partials = [];
  const previewer = new Previewer(recording, 'fr', 60, text => partials.push(text), () => {}, new AbortController().signal);
  const ticking = previewer.tick();
  await new Promise(resolve => setTimeout(resolve, 0));
  const cancelled = previewer.cancel();
  assert.equal(requestSignal.aborted, true);
  release();
  await cancelled;
  await ticking;
  assert.deepEqual(partials, []);
});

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
