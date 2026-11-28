import { randomUUID } from 'node:crypto';
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export function tokenCachePath() {
  return join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'huggingface', 'token');
}

export async function saveHuggingFaceToken(token, destination = tokenCachePath()) {
  await mkdir(dirname(destination), { recursive: true, mode: 0o700 });
  const temporary = join(dirname(destination), `.token.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, `${token}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    await chmod(temporary, 0o600);
    await rename(temporary, destination);
    await chmod(destination, 0o600);
  } finally {
    await rename(temporary, destination).catch(() => undefined);
  }
}

export async function verifyHuggingFaceToken(token, signal) {
  if (typeof token !== 'string' || token.length < 10 || token.length > 512 || /\s/u.test(token)) {
    throw Object.assign(new Error('invalid Hugging Face token'), { code: 'MODEL_AUTH_FAILED', status: 400 });
  }
  const timeout = AbortSignal.timeout(20000);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response;
  try {
    response = await fetch('https://huggingface.co/api/whoami-v2', {
      signal: combined,
      headers: { authorization: `Bearer ${token}`, 'user-agent': 'dsh-local-voice' },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw Object.assign(new Error('Hugging Face verification is unavailable'), { code: 'MODEL_AUTH_FAILED', status: 502 });
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw Object.assign(new Error('Hugging Face rejected the token'), { code: 'MODEL_AUTH_FAILED', status: 400 });
  }
  let value;
  try { value = await response.json(); } catch {
    throw Object.assign(new Error('Hugging Face returned an invalid account response'), { code: 'MODEL_AUTH_FAILED', status: 502 });
  }
  return String(value?.name || value?.fullname || 'unknown');
}
