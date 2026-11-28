import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

async function sha256(path) {
  const hash = createHash('sha256');
  hash.update(await readFile(path));
  return hash.digest('hex');
}

function expectedMagic(platform, path) {
  if (platform.startsWith('linux-')) return [0x7f, 0x45, 0x4c, 0x46];
  if (platform.startsWith('win32-')) return [0x4d, 0x5a];
  if (platform.startsWith('darwin-')) return [0xcf, 0xfa, 0xed, 0xfe];
  throw new Error(`unknown platform ${platform}`);
}

test('binary manifest matches every packaged executable and runtime', async () => {
  const manifest = JSON.parse(await readFile(join(ROOT, 'bin', 'manifest.json'), 'utf8'));
  assert.equal(manifest.version, 1);
  for (const [platform, entries] of Object.entries(manifest.platforms)) {
    for (const [name, record] of Object.entries(entries)) {
      if (record === null) continue;
      const path = join(ROOT, record.path);
      const info = await stat(path);
      assert.equal(info.isFile(), true, `${record.path} must be a file`);
      assert.equal(info.size, record.size, `${record.path} size`);
      assert.equal(await sha256(path), record.sha256, `${record.path} SHA-256`);
      const bytes = await readFile(path);
      const magic = name === 'parakeetRuntime'
        ? [0xcf, 0xfa, 0xed, 0xfe]
        : expectedMagic(platform, record.path);
      assert.deepEqual([...bytes.subarray(0, magic.length)], magic, `${record.path} format`);
    }
  }
});
