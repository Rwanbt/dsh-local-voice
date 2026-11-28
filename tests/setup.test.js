import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { runProcess } from '../lib/process.js';
import {
  createSetupManager,
  defaultParakeetModelDirectory,
  downloadPinnedFile,
} from '../lib/setup.js';
import { crc32, extractZip, inspectZip } from '../lib/zip.js';

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function wave(sampleRate = 24_000, frames = 240) {
  const dataBytes = frames * 2;
  const bytes = Buffer.alloc(44 + dataBytes);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVE', 8);
  bytes.write('fmt ', 12);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(sampleRate, 24);
  bytes.writeUInt32LE(sampleRate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(dataBytes, 40);
  return bytes;
}

function makeZip(entries, { descriptors = false } = {}) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const item of entries) {
    const name = Buffer.from(item.name, 'utf8');
    const data = Buffer.isBuffer(item.data) ? item.data : Buffer.from(item.data ?? '');
    const directory = item.directory === true || item.name.endsWith('/');
    const method = item.method ?? 8;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const checksum = crc32(data);
    const flags = 0x0800 | (descriptors ? 0x0008 : 0);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(descriptors ? 0 : checksum, 14);
    local.writeUInt32LE(descriptors ? 0 : compressed.length, 18);
    local.writeUInt32LE(descriptors ? 0 : data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, compressed);
    if (descriptors) {
      const descriptor = Buffer.alloc(16);
      descriptor.writeUInt32LE(0x08074b50, 0);
      descriptor.writeUInt32LE(checksum, 4);
      descriptor.writeUInt32LE(compressed.length, 8);
      descriptor.writeUInt32LE(data.length, 12);
      localParts.push(descriptor);
    }

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(item.attributes ?? (((directory ? 0o040755 : 0o100644) << 16) >>> 0), 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + compressed.length + (descriptors ? 16 : 0);
  }
  const central = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, central, end]);
}

function response(bytes, options = {}) {
  const chunks = options.chunks ?? [bytes];
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  return new Response(body, {
    status: options.status ?? 200,
    headers: options.headers ?? { 'content-length': String(bytes.length) },
  });
}

const MODEL_CONTENTS = Object.freeze({
  'nemo128.onnx': Buffer.from('fixture nemo model\n'),
  'encoder-model.int8.onnx': Buffer.from('fixture encoder model\n'),
  'decoder_joint-model.int8.onnx': Buffer.from('fixture decoder joint model\n'),
  'vocab.txt': Buffer.from('fixture vocabulary\n'),
});

function modelArchive(extra = []) {
  return makeZip([
    ...Object.entries(MODEL_CONTENTS).map(([name, data]) => ({ name, data })),
    ...extra,
  ]);
}

function fixtureManifest(archive, overrides = {}) {
  const files = Object.fromEntries(Object.entries(MODEL_CONTENTS).map(([name, data]) => [name, sha256(data)]));
  return {
    source: 'https://example.test/parakeet.zip',
    archiveBytes: archive.length,
    archiveSha256: sha256(archive),
    maxUncompressedBytes: 1024 * 1024,
    files,
    ...overrides,
  };
}

async function temporary(run) {
  const root = await mkdtemp(join(tmpdir(), 'dsh-voice-setup-test-'));
  try {
    return await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function makeFakePhonon(root, mode = 'valid') {
  const executable = join(root, 'fake-ptts.mjs');
  const record = join(root, 'ptts-record.json');
  const source = `#!/usr/bin/env node
import fs from 'node:fs';
const args = process.argv.slice(2);
fs.writeFileSync(${JSON.stringify(record)}, JSON.stringify({args, cwd: process.cwd()}));
const output = args[args.indexOf('-o') + 1];
if (${JSON.stringify(mode)} === 'auth') {
  console.error('401 Unauthorized: Authentication required');
  process.exit(1);
}
if (${JSON.stringify(mode)} === 'missing') {
  console.error('model not found: 404 Not Found');
  process.exit(1);
}
if (${JSON.stringify(mode)} === 'failed') {
  console.error('engine crashed');
  process.exit(2);
}
if (${JSON.stringify(mode)} === 'hang') {
  setInterval(() => {}, 1000);
} else if (${JSON.stringify(mode)} === 'invalid') {
  fs.writeFileSync(output, Buffer.from('not a wave'));
} else {
  const dataBytes = 480;
  const bytes = Buffer.alloc(44 + dataBytes);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4); bytes.write('WAVE', 8);
  bytes.write('fmt ', 12); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(24000, 24); bytes.writeUInt32LE(48000, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(dataBytes, 40);
  fs.writeFileSync(output, bytes);
}
`;
  await writeFile(executable, source, { mode: 0o755 });
  return {
    executable,
    record,
    run: (_executable, args, options) => runProcess(process.execPath, [executable, ...args], options),
  };
}

function phononConfig(root, executable, model) {
  return {
    ttsExecutable: executable,
    ttsModel: model,
    ttsQuant: 'q8',
    ttsLanguage: 'fr',
    ttsVoice: 'default',
    ttsDurationDelta: 0,
    synthesisTimeoutMs: 5000,
    maxAudioBytes: 4 * 1024 * 1024,
  };
}

test('CRC32 matches the standard check vector', () => {
  assert.equal(crc32(Buffer.from('123456789')), 0xcbf43926);
});

test('safe ZIP extraction supports stored/deflated files, directories, and data descriptors', async () => temporary(async root => {
  const archive = makeZip([
    { name: 'models/', directory: true, data: '' },
    { name: 'models/stored.txt', data: 'stored fixture', method: 0 },
    { name: 'models/deflated.txt', data: 'deflated fixture '.repeat(100), method: 8 },
  ], { descriptors: true });
  const inspected = inspectZip(archive);
  assert.equal(inspected.entries.length, 3);
  const destination = join(root, 'output');
  const progress = [];
  const written = await extractZip(archive, { directory: destination, onProgress: event => progress.push(event) });
  assert.deepEqual(written.map(item => item.name), ['models/stored.txt', 'models/deflated.txt']);
  assert.equal(await readFile(join(destination, 'models', 'stored.txt'), 'utf8'), 'stored fixture');
  assert.equal(await readFile(join(destination, 'models', 'deflated.txt'), 'utf8'), 'deflated fixture '.repeat(100));
  assert.equal(progress.at(-1).progress, 1);
}));

test('ZIP extraction refuses traversal, absolute paths, duplicate targets, and symlinks', async () => temporary(async root => {
  const destination = join(root, 'output');
  for (const name of ['../escape.txt', '/absolute.txt', 'C:\\escape.txt', 'safe/../../escape.txt', 'safe:stream', 'CON.txt', 'trailing.']) {
    await assert.rejects(extractZip(makeZip([{ name, data: 'bad' }]), { directory: destination }), { code: 'ZIP_PATH_TRAVERSAL' });
  }
  await assert.rejects(extractZip(makeZip([
    { name: 'conflict', data: 'file' },
    { name: 'conflict/child', data: 'child' },
  ]), { directory: destination }), { code: 'ZIP_DUPLICATE_ENTRY' });
  await assert.rejects(extractZip(makeZip([
    { name: 'one/file.txt', data: 'one' },
    { name: 'two/file.txt', data: 'two' },
  ]), { directory: destination, targetName: entry => entry.name.split('/').at(-1) }), { code: 'ZIP_DUPLICATE_ENTRY' });
  await assert.rejects(extractZip(makeZip([
    { name: 'link', data: '/outside', attributes: (0o120777 << 16) >>> 0 },
  ]), { directory: destination }), { code: 'ZIP_UNSAFE_ENTRY' });
  await assert.rejects(stat(join(root, 'escape.txt')), { code: 'ENOENT' });
}));

test('ZIP extraction enforces archive, entry, and declared uncompressed limits', async () => temporary(async root => {
  const archive = makeZip([{ name: 'file.txt', data: 'small' }]);
  await assert.rejects(extractZip(archive, { directory: join(root, 'a'), maxArchiveBytes: archive.length - 1 }), { code: 'ZIP_TOO_LARGE' });
  await assert.rejects(extractZip(archive, { directory: join(root, 'b'), maxEntries: 0 }), { code: 'ZIP_TOO_LARGE' });
  await assert.rejects(extractZip(archive, { directory: join(root, 'c'), maxUncompressedBytes: 4 }), { code: 'ZIP_TOO_LARGE' });
}));

test('ZIP extraction verifies checksums and actual inflated size', async () => temporary(async root => {
  const corrupt = makeZip([{ name: 'file.txt', data: 'checksum fixture', method: 0 }]);
  corrupt[30 + 'file.txt'.length] ^= 0xff;
  await assert.rejects(extractZip(corrupt, { directory: join(root, 'crc') }), { code: 'ZIP_CORRUPT' });

  const misleading = makeZip([{ name: 'file.txt', data: 'much larger than declared', method: 8 }]);
  const end = misleading.length - 22;
  const central = misleading.readUInt32LE(end + 16);
  misleading.writeUInt32LE(1, 22);
  misleading.writeUInt32LE(1, central + 24);
  await assert.rejects(extractZip(misleading, { directory: join(root, 'size') }), { code: 'ZIP_CORRUPT' });
}));

test('default Parakeet directory honors XDG_CACHE_HOME', () => {
  const cache = join(tmpdir(), 'xdg-cache-fixture');
  assert.equal(defaultParakeetModelDirectory({ XDG_CACHE_HOME: cache }), join(cache, 'dsh-local-voice', 'models', 'parakeet'));
});

test('Parakeet installation is bounded, verified, atomic, idempotent, and cleans staging', async () => temporary(async root => {
  const archive = modelArchive();
  const manifest = fixtureManifest(archive);
  const destination = join(root, 'cache', 'models', 'parakeet');
  let fetchCalls = 0;
  const progress = [];
  const manager = createSetupManager({
    modelDirectory: destination,
    manifest,
    env: { XDG_CACHE_HOME: join(root, 'cache') },
    fetchImpl: async () => {
      fetchCalls += 1;
      return response(archive, { chunks: [archive.subarray(0, 17), archive.subarray(17)] });
    },
  });
  assert.equal((await manager.getStatus()).parakeet.phase, 'missing');
  const installed = await manager.installParakeet({ onProgress: event => progress.push(event) });
  assert.equal(installed.parakeet.phase, 'ready');
  assert.equal(installed.parakeet.progress, 1);
  assert.deepEqual(Object.keys(installed.parakeet).sort(), ['message', 'phase', 'progress']);
  assert.equal(fetchCalls, 1);
  for (const [name, contents] of Object.entries(MODEL_CONTENTS)) {
    assert.deepEqual(await readFile(join(destination, name)), contents);
  }
  assert.deepEqual(await readdir(join(root, 'cache', 'models')), ['parakeet']);
  assert.ok(progress.length >= 7);
  assert.ok(progress.every((event, index) => index === 0 || event.progress >= progress[index - 1].progress));
  assert.equal(progress.at(-1).phase, 'ready');
  assert.equal((await manager.getStatus()).parakeet.phase, 'ready');
  await manager.installParakeet();
  assert.equal(fetchCalls, 1, 'valid existing installation is a no-op');
}));

test('Parakeet installer publishes installing status and cancellation removes temporary files', async () => temporary(async root => {
  const archive = modelArchive();
  const destination = join(root, 'models', 'parakeet');
  const controller = new AbortController();
  let started;
  const didStart = new Promise(resolve => { started = resolve; });
  const manager = createSetupManager({
    modelDirectory: destination,
    manifest: fixtureManifest(archive),
    env: {},
    fetchImpl: (_url, init) => {
      started();
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
      });
    },
  });
  const pending = manager.installParakeet({ signal: controller.signal });
  await didStart;
  assert.equal((await manager.getStatus()).parakeet.phase, 'installing');
  controller.abort();
  await assert.rejects(pending, { code: 'ABORT_ERR' });
  assert.equal((await manager.getStatus()).parakeet.phase, 'failed');
  assert.deepEqual(await readdir(join(root, 'models')), []);
  await assert.rejects(stat(destination), { code: 'ENOENT' });
}));

test('Parakeet installer rejects oversized downloads before exposing a model', async () => temporary(async root => {
  const archive = modelArchive();
  const destination = join(root, 'models', 'parakeet');
  const manager = createSetupManager({
    modelDirectory: destination,
    manifest: fixtureManifest(archive, { archiveBytes: archive.length - 1 }),
    env: {},
    fetchImpl: async () => response(archive, { headers: {} }),
  });
  await assert.rejects(manager.installParakeet(), { code: 'ARCHIVE_TOO_LARGE' });
  assert.deepEqual(await readdir(join(root, 'models')), []);
  await assert.rejects(stat(destination), { code: 'ENOENT' });
}));

test('Parakeet installer refuses an oversized Content-Length without writing it', async () => temporary(async root => {
  const archive = modelArchive();
  const manager = createSetupManager({
    modelDirectory: join(root, 'models', 'parakeet'),
    manifest: fixtureManifest(archive),
    env: {},
    fetchImpl: async () => response(archive, { headers: { 'content-length': String(archive.length + 1) } }),
  });
  await assert.rejects(manager.installParakeet(), { code: 'ARCHIVE_TOO_LARGE' });
  assert.deepEqual(await readdir(join(root, 'models')), []);
}));

test('Parakeet installer rejects corrupt archive and model hashes without partial output', async () => temporary(async root => {
  const archive = modelArchive();
  for (const [manifest, code] of [
    [fixtureManifest(archive, { archiveSha256: '0'.repeat(64) }), 'ARCHIVE_HASH_MISMATCH'],
    [fixtureManifest(archive, { files: { ...fixtureManifest(archive).files, 'vocab.txt': '0'.repeat(64) } }), 'MODEL_HASH_MISMATCH'],
  ]) {
    const parent = join(root, code);
    const manager = createSetupManager({ modelDirectory: join(parent, 'parakeet'), manifest, env: {}, fetchImpl: async () => response(archive) });
    await assert.rejects(manager.installParakeet(), { code });
    assert.deepEqual(await readdir(parent), []);
  }
}));

test('Parakeet installer refuses duplicate required basenames, traversal, and missing files', async () => temporary(async root => {
  const cases = [
    [modelArchive([
      { name: 'duplicate/nemo128.onnx', data: MODEL_CONTENTS['nemo128.onnx'] },
    ]), 'ZIP_DUPLICATE_ENTRY'],
    [modelArchive([{ name: '../escape.txt', data: 'bad' }]), 'ZIP_PATH_TRAVERSAL'],
    [makeZip(Object.entries(MODEL_CONTENTS).filter(([name]) => name !== 'vocab.txt').map(([name, data]) => ({ name, data }))), 'ZIP_MISSING_ENTRY'],
  ];
  for (const [archive, code] of cases) {
    const parent = join(root, code);
    const manager = createSetupManager({ modelDirectory: join(parent, 'parakeet'), manifest: fixtureManifest(archive), env: {}, fetchImpl: async () => response(archive) });
    await assert.rejects(manager.installParakeet(), { code });
    assert.deepEqual(await readdir(parent), []);
  }
}));

test('Parakeet installer never replaces an existing invalid destination', async () => temporary(async root => {
  const archive = modelArchive();
  const destination = join(root, 'models', 'parakeet');
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, 'keep.txt'), 'do not replace');
  let fetchCalls = 0;
  const manager = createSetupManager({
    modelDirectory: destination,
    manifest: fixtureManifest(archive),
    env: {},
    fetchImpl: async () => { fetchCalls += 1; return response(archive); },
  });
  await assert.rejects(manager.installParakeet(), { code: 'DESTINATION_EXISTS' });
  assert.equal(fetchCalls, 0);
  assert.equal(await readFile(join(destination, 'keep.txt'), 'utf8'), 'do not replace');
}));

test('downloadPinnedFile retains a complete verified file and removes a failed partial file', async () => temporary(async root => {
  const bytes = Buffer.from('bounded download fixture');
  const destination = join(root, 'archive.zip');
  const progress = [];
  await downloadPinnedFile({
    url: 'https://example.test/archive.zip',
    destination,
    expectedBytes: bytes.length,
    expectedSha256: sha256(bytes),
    fetchImpl: async () => response(bytes, { chunks: [bytes.subarray(0, 4), bytes.subarray(4)] }),
    onProgress: event => progress.push(event),
  });
  assert.deepEqual(await readFile(destination), bytes);
  assert.equal(progress.at(-1).downloadedBytes, bytes.length);
  const partial = join(root, 'partial.zip');
  await assert.rejects(downloadPinnedFile({
    url: 'https://example.test/archive.zip',
    destination: partial,
    expectedBytes: bytes.length,
    expectedSha256: sha256(bytes),
    fetchImpl: async () => response(bytes.subarray(0, 4), { headers: {} }),
  }), { code: 'ARCHIVE_SIZE_MISMATCH' });
  await assert.rejects(stat(partial), { code: 'ENOENT' });
}));

test('Phonon preparation invokes configured model/language with a short sample and returns valid WAV', async () => temporary(async root => {
  const fake = await makeFakePhonon(root);
  const model = join(root, 'phonon-model');
  await mkdir(model);
  const config = phononConfig(root, fake.executable, model);
  const manager = createSetupManager({ config, env: {}, runProcessImpl: fake.run });
  const progress = [];
  const result = await manager.preparePhonon({ config, text: 'Bonjour', onProgress: event => progress.push(event) });
  assert.equal(result.engine, 'phonon');
  assert.equal(result.contentType, 'audio/wav');
  assert.equal(result.sampleRate, 24_000);
  assert.deepEqual(result.bytes, wave());
  const record = JSON.parse(await readFile(fake.record, 'utf8'));
  assert.deepEqual(record.args.slice(0, 8), ['--model', model, '--voice-catalog', 'hf://gradium/phonon-voices@da6c9ec0d47be8df5c87c730a3aa97187f3229c3', '--lang', 'fr', '--quant', 'q8']);
  assert.ok(record.args.includes('Bonjour'));
  assert.equal(progress.at(-1).phase, 'complete');
  const readyStatus = await manager.getStatus();
  assert.equal(readyStatus.phonon.phase, 'ready');
  assert.deepEqual(Object.keys(readyStatus.phonon).sort(), ['message', 'phase', 'progress']);
  await assert.rejects(stat(record.cwd), { code: 'ENOENT' });
  await manager.preparePhonon({ config, text: 'x'.repeat(1000) });
  const boundedRecord = JSON.parse(await readFile(fake.record, 'utf8'));
  assert.equal(boundedRecord.args.at(-3).length, 512);
}));

test('Phonon preparation can be aborted with temporary-file cleanup', async () => temporary(async root => {
  const fake = await makeFakePhonon(root, 'hang');
  const model = join(root, 'phonon-model');
  await mkdir(model);
  const config = phononConfig(root, fake.executable, model);
  const controller = new AbortController();
  let started;
  let workingDirectory;
  const didStart = new Promise(resolve => { started = resolve; });
  const manager = createSetupManager({
    config,
    env: {},
    runProcessImpl: (executable, args, options) => {
      workingDirectory = options.cwd;
      started();
      return fake.run(executable, args, options);
    },
  });
  const pending = manager.preparePhonon({ config, text: 'Bonjour', signal: controller.signal });
  await didStart;
  controller.abort();
  await assert.rejects(pending, { code: 'ABORT_ERR' });
  assert.equal((await manager.getStatus()).phonon.phase, 'failed');
  assert.ok(workingDirectory);
  await assert.rejects(stat(workingDirectory), { code: 'ENOENT' });
}));

test('Phonon preparation classifies missing local models before process execution', async () => temporary(async root => {
  const fake = await makeFakePhonon(root);
  const config = phononConfig(root, fake.executable, join(root, 'missing-model'));
  let calls = 0;
  const manager = createSetupManager({ config, env: {}, runProcessImpl: () => { calls += 1; throw new Error('must not run'); } });
  assert.equal((await manager.getStatus()).phonon.phase, 'missing');
  await assert.rejects(manager.preparePhonon({ config }), { code: 'MODEL_MISSING' });
  assert.equal(calls, 0);
  assert.equal((await manager.getStatus()).phonon.error, 'MODEL_MISSING');
}));

test('Phonon preparation classifies missing Hugging Face authentication', async () => temporary(async root => {
  const fake = await makeFakePhonon(root);
  const config = phononConfig(root, fake.executable, 'hf://gradium/phonon-40m-multilingual');
  let calls = 0;
  const manager = createSetupManager({
    config,
    env: { XDG_CACHE_HOME: join(root, 'cache') },
    runProcessImpl: () => { calls += 1; throw new Error('must not run'); },
  });
  assert.equal((await manager.getStatus()).phonon.phase, 'auth_required');
  await assert.rejects(manager.preparePhonon({ config }), { code: 'MODEL_AUTH_REQUIRED' });
  assert.equal(calls, 0);
  assert.equal((await manager.getStatus()).phonon.error, 'MODEL_AUTH_REQUIRED');
  const cache = join(root, 'cache', 'huggingface');
  await mkdir(cache, { recursive: true });
  await writeFile(join(cache, 'token'), 'new-token');
  const refreshed = await manager.recheckPhonon();
  assert.equal(refreshed.phase, 'missing');
  assert.equal(refreshed.error, undefined);
}));

test('Phonon process diagnostics distinguish auth, missing model, and engine failures', async () => temporary(async root => {
  const model = join(root, 'phonon-model');
  await mkdir(model);
  for (const [mode, code, phase] of [
    ['auth', 'MODEL_AUTH_REQUIRED', 'auth_required'],
    ['missing', 'MODEL_MISSING', 'missing'],
    ['failed', 'ENGINE_FAILED', 'failed'],
    ['invalid', 'ENGINE_FAILED', 'failed'],
  ]) {
    const caseRoot = join(root, mode);
    await mkdir(caseRoot);
    const fake = await makeFakePhonon(caseRoot, mode);
    const config = phononConfig(caseRoot, fake.executable, mode === 'auth' || mode === 'missing' ? 'hf://example.test/model' : model);
    const manager = createSetupManager({ config, env: { HF_TOKEN: 'fixture-token' }, runProcessImpl: fake.run });
    await assert.rejects(manager.preparePhonon({ config }), { code });
    const current = await manager.getStatus();
    assert.equal(current.phonon.phase, phase);
    assert.equal(current.phonon.error, code);
    const record = JSON.parse(await readFile(fake.record, 'utf8'));
    await assert.rejects(stat(record.cwd), { code: 'ENOENT' });
  }
}));
