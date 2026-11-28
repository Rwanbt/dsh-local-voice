import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
export const PLATFORM_KEY = `${process.platform}-${process.arch}`;

export function binaryCandidates(name) {
  const extension = process.platform === 'win32' ? '.exe' : '';
  const executable = `${name}${extension}`;
  return [
    join(fileURLToPath(ROOT), 'bin', PLATFORM_KEY, executable),
    join(fileURLToPath(ROOT), 'bin', name + extension),
    join(fileURLToPath(ROOT), 'bin', 'parakeet-stt', executable),
  ];
}

export async function resolveBundledBinary(name) {
  const candidates = binaryCandidates(name);
  for (const candidate of candidates) {
    try { await access(candidate); return candidate; } catch { /* try next layout */ }
  }
  return candidates[0];
}
