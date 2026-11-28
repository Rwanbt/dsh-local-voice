import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
export const PLATFORM_KEY = `${process.platform}-${process.arch}`;

export function binaryCandidates(name) {
  const extension = process.platform === 'win32' ? '.exe' : '';
  const executable = `${name}${extension}`;
  const candidates = [
    join(fileURLToPath(ROOT), 'bin', PLATFORM_KEY, executable),
    join(fileURLToPath(ROOT), 'bin', name + extension),
    join(fileURLToPath(ROOT), 'bin', 'parakeet-stt', executable),
  ];
  if (process.platform === 'win32' && process.arch === 'arm64' && name === 'ptts') {
    candidates.push(join(fileURLToPath(ROOT), 'bin', 'win32-x64', 'ptts.exe'));
  }
  return candidates;
}

export async function resolveBundledBinary(name) {
  const candidates = binaryCandidates(name);
  for (const candidate of candidates) {
    try { await access(candidate); return candidate; } catch { /* try next layout */ }
  }
  return candidates[0];
}
