import * as phonon from './phonon.js';
import * as openai from './openai.js';
import * as command from './command.js';

const ENGINES = { phonon, openai, command };

export function ttsEngine(config) {
  const engine = ENGINES[config.ttsEngine];
  if (engine === undefined) throw Object.assign(new Error(`unsupported TTS engine: ${config.ttsEngine}`), { code: 'INVALID_REQUEST' });
  return engine;
}

export function describeTts(config) {
  return ttsEngine(config).describe(config);
}

export function synthesize(config, request, signal) {
  return ttsEngine(config).synthesize(config, request, signal);
}

export function listVoices(config, signal) {
  const engine = ttsEngine(config);
  if (typeof engine.listVoices !== 'function') return Promise.resolve([]);
  return engine.listVoices(config, signal);
}
