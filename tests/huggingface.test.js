import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveHuggingFaceToken, verifyHuggingFaceToken } from '../lib/huggingface.js';

test('Hugging Face token is atomically stored with private permissions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-voice-hf-'));
  try {
    const destination = join(root, 'cache', 'huggingface', 'token');
    await saveHuggingFaceToken('hf_example_token_value', destination);
    assert.equal(await readFile(destination, 'utf8'), 'hf_example_token_value\n');
    assert.equal((await stat(destination)).mode & 0o777, 0o600);
    assert.equal((await stat(join(root, 'cache', 'huggingface'))).mode & 0o777, 0o700);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('invalid Hugging Face tokens are rejected before network access', async () => {
  await assert.rejects(verifyHuggingFaceToken(''), { code: 'MODEL_AUTH_FAILED', status: 400 });
  await assert.rejects(verifyHuggingFaceToken('contains whitespace'), { code: 'MODEL_AUTH_FAILED', status: 400 });
});
