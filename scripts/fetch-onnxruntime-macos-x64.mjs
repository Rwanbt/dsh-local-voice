#!/usr/bin/env node
// SPDX-License-Identifier: MIT
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadPinnedFile } from '../lib/setup.js';
import { extractZip } from '../lib/zip.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const OUTPUT = join(ROOT, 'bin', 'darwin-x64');
const WHEEL = 'https://files.pythonhosted.org/packages/91/9d/a81aafd899b900101988ead7fb14974c8a58695338ab6a0f3d6b0100f30b/onnxruntime-1.23.2-cp312-cp312-macosx_13_0_x86_64.whl';
const SHA256 = '218295a8acae83905f6f1aed8cacb8e3eb3bd7513a13fe4ba3b2664a19fc4a6b';
const LIBRARY = 'onnxruntime/capi/libonnxruntime.1.23.2.dylib';
const LICENSE = 'onnxruntime/LICENSE';

const temporary = await import('node:fs/promises').then(fs => fs.mkdtemp(join(tmpdir(), 'dsh-ort-macos-x64-')));
try {
  const wheel = join(temporary, 'onnxruntime.whl');
  await downloadPinnedFile({
    url: WHEEL,
    destination: wheel,
    expectedBytes: 19_157_705,
    expectedSha256: SHA256,
    timeoutMs: 10 * 60_000,
  });
  const staging = join(temporary, 'extracted');
  await extractZip(await readFile(wheel), {
    directory: staging,
    select: entry => entry.name === LIBRARY || entry.name === LICENSE,
    targetName: entry => entry.name === LICENSE ? 'LICENSE-ONNXRUNTIME' : basename(entry.name),
  });
  await mkdir(OUTPUT, { recursive: true });
  await copyFile(join(staging, basename(LIBRARY)), join(OUTPUT, basename(LIBRARY)));
  await copyFile(join(staging, 'LICENSE-ONNXRUNTIME'), join(OUTPUT, 'LICENSE-ONNXRUNTIME'));
  console.log(`Installed Intel macOS ONNX Runtime 1.23.2 in ${OUTPUT}`);
} finally {
  await import('node:fs/promises').then(fs => fs.rm(temporary, { recursive: true, force: true }));
}
