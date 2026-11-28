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
  return { effects, registrations };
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
    stt: { available: true, name: 'Parakeet', modelDirectory: '/models/parakeet', executable: '/bin/parakeet', hasExecutable: true, maxDurationSeconds: 60 },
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
  assert.match(settings, /aria-label="ttsVoice"/u);
  assert.match(settings, />Noémie</u);
  assert.doesNotMatch(settings, />Zoey</u);
  assert.match(settings, />licenseNote</u);
});
