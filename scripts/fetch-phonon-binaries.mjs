#!/usr/bin/env node
// SPDX-License-Identifier: MIT

import { createHash, randomUUID } from 'node:crypto';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, inflateRawSync } from 'node:zlib';

const VERSION = '0.7.1';
const RELEASE_BASE = `https://github.com/gradium-ai/xn-ptts/releases/download/v${VERSION}/`;
const MAX_ARCHIVE_BYTES = 128 * 1024 * 1024;
const MAX_MEMBER_BYTES = 128 * 1024 * 1024;
const DEFAULT_OUTPUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'bin');

const TARGETS = [
  {
    key: 'linux-x64',
    archive: 'ptts-0.7.1-x86_64-unknown-linux-gnu.tar.gz',
    format: 'tar.gz',
    root: 'ptts-0.7.1-x86_64-unknown-linux-gnu',
    executable: 'ptts',
    formatCheck: 'elf-x64',
  },
  {
    key: 'linux-arm64',
    archive: 'ptts-0.7.1-aarch64-unknown-linux-gnu.tar.gz',
    format: 'tar.gz',
    root: 'ptts-0.7.1-aarch64-unknown-linux-gnu',
    executable: 'ptts',
    formatCheck: 'elf-arm64',
  },
  {
    key: 'win32-x64',
    archive: 'ptts-0.7.1-x86_64-pc-windows-msvc.zip',
    format: 'zip',
    root: 'ptts-0.7.1-x86_64-pc-windows-msvc',
    executable: 'ptts.exe',
    formatCheck: 'pe-x64',
  },
  {
    key: 'darwin-x64',
    archive: 'ptts-0.7.1-x86_64-apple-darwin.tar.gz',
    format: 'tar.gz',
    root: 'ptts-0.7.1-x86_64-apple-darwin',
    executable: 'ptts',
    formatCheck: 'macho-x64',
  },
  {
    key: 'darwin-arm64',
    archive: 'ptts-0.7.1-aarch64-apple-darwin.tar.gz',
    format: 'tar.gz',
    root: 'ptts-0.7.1-aarch64-apple-darwin',
    executable: 'ptts',
    formatCheck: 'macho-arm64',
  },
];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let value = 0; value < table.length; value += 1) {
    let crc = value;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) === 0 ? crc >>> 1 : (crc >>> 1) ^ 0xedb88320;
    }
    table[value] = crc >>> 0;
  }
  return table;
})();

function usage() {
  console.log(`Usage: node scripts/fetch-phonon-binaries.mjs [--output <dir>] [platform-key ...]

Downloads official Phonon ${VERSION} CLI archives, verifies the release SHA256SUMS,
and installs only ptts[.exe], LICENSE-APACHE, and LICENSE-MIT.

Platform keys: ${TARGETS.map((target) => target.key).join(', ')}
Default output: ${DEFAULT_OUTPUT}`);
}

function parseArgs(argv) {
  const keys = [];
  let output = DEFAULT_OUTPUT;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      return { help: true };
    }
    if (argument === '--output') {
      index += 1;
      if (index >= argv.length || argv[index].startsWith('--')) {
        throw new Error('--output requires a directory');
      }
      output = resolve(argv[index]);
      continue;
    }
    if (argument.startsWith('-')) {
      throw new Error(`unknown option: ${argument}`);
    }
    keys.push(argument);
  }
  const uniqueKeys = [...new Set(keys)];
  const unknown = uniqueKeys.find(
    (key) => !TARGETS.some((target) => target.key === key),
  );
  if (unknown) throw new Error(`unknown platform key: ${unknown}`);
  return {
    help: false,
    output,
    targets: uniqueKeys.length === 0
      ? TARGETS
      : uniqueKeys.map((key) => TARGETS.find((target) => target.key === key)),
  };
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function parseSha256Sums(text) {
  const sums = new Map();
  for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (line === '') continue;
    const match = /^([a-fA-F0-9]{64})[ \t]+\*?([^\\/\r\n]+)$/.exec(line);
    if (!match) throw new Error(`malformed SHA256SUMS line ${index + 1}`);
    const name = match[2];
    if (sums.has(name)) throw new Error(`duplicate SHA256SUMS entry: ${name}`);
    sums.set(name, match[1].toLowerCase());
  }
  if (sums.size === 0) throw new Error('SHA256SUMS is empty');
  return sums;
}

async function download(url, maxBytes = MAX_ARCHIVE_BYTES) {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          accept: '*/*',
          'user-agent': 'dsh-local-voice-phonon-fetch/1',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const contentLength = Number(response.headers.get('content-length') || 0);
      if (Number.isFinite(contentLength) && contentLength > maxBytes) {
        throw new Error(`download exceeds ${maxBytes} bytes`);
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > maxBytes) {
        throw new Error(`download exceeds ${maxBytes} bytes`);
      }
      if (contentLength > 0 && bytes.length !== contentLength) {
        throw new Error(
          `truncated download: expected ${contentLength} bytes, received ${bytes.length}`,
        );
      }
      return bytes;
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 500 * attempt));
      }
    }
  }
  throw new Error(`download failed after 3 attempts: ${url}: ${lastError}`);
}

function safeMemberName(name) {
  if (
    name === ''
    || name.includes('\\')
    || name.startsWith('/')
    || /^[A-Za-z]:/.test(name)
  ) {
    throw new Error(`unsafe archive member: ${JSON.stringify(name)}`);
  }
  const parts = name.split('/');
  if (parts.some((part) => part === '..')) {
    throw new Error(`unsafe archive member: ${JSON.stringify(name)}`);
  }
  return parts.filter((part) => part !== '' && part !== '.').join('/');
}

function wantedPaths(target) {
  return new Map([
    [`${target.root}/${target.executable}`, target.executable],
    [`${target.root}/LICENSE-APACHE`, 'LICENSE-APACHE'],
    [`${target.root}/LICENSE-MIT`, 'LICENSE-MIT'],
  ]);
}

function finishExtraction(target, found) {
  const wanted = wantedPaths(target);
  for (const path of wanted.keys()) {
    if (!found.has(path)) throw new Error(`${target.archive} is missing ${path}`);
  }
  return new Map([...wanted].map(([path, outputName]) => [outputName, found.get(path)]));
}

function readTarString(field) {
  const end = field.indexOf(0);
  return field.subarray(0, end === -1 ? field.length : end).toString('utf8');
}

function readTarNumber(field) {
  const text = field.toString('ascii').replace(/\0.*$/s, '').trim();
  if (!/^[0-7]+$/.test(text)) throw new Error(`unsupported tar numeric field: ${text}`);
  const value = Number.parseInt(text, 8);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_MEMBER_BYTES) {
    throw new Error(`tar member size is out of range: ${value}`);
  }
  return value;
}

function extractTarGz(archive, target) {
  const tar = gunzipSync(archive, { maxOutputLength: MAX_ARCHIVE_BYTES });
  const wanted = wantedPaths(target);
  const found = new Map();
  let offset = 0;
  let ended = false;

  while (offset + 512 <= tar.length) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((byte) => byte === 0)) {
      ended = true;
      break;
    }
    const name = safeMemberName(
      `${readTarString(header.subarray(0, 100))}${
        readTarString(header.subarray(345, 500))
          ? `/${readTarString(header.subarray(345, 500))}`
          : ''
      }`,
    );
    const size = readTarNumber(header.subarray(124, 136));
    const type = String.fromCharCode(header[156]) || '0';
    const start = offset + 512;
    const end = start + size;
    if (end > tar.length) throw new Error(`${target.archive} contains a truncated member`);

    if (wanted.has(name)) {
      if (found.has(name)) throw new Error(`${target.archive} contains duplicate ${name}`);
      if (type !== '0' && type !== '\0') {
        throw new Error(`${name} is not a regular file`);
      }
      found.set(name, tar.subarray(start, end));
    }
    offset = start + Math.ceil(size / 512) * 512;
  }
  if (!ended) throw new Error(`${target.archive} has no complete tar end marker`);
  return finishExtraction(target, found);
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function findZipEnd(archive) {
  const minimum = Math.max(0, archive.length - 22 - 0xffff);
  for (let offset = archive.length - 22; offset >= minimum; offset -= 1) {
    if (archive.readUInt32LE(offset) !== 0x06054b50) continue;
    const commentLength = archive.readUInt16LE(offset + 20);
    if (offset + 22 + commentLength === archive.length) return offset;
  }
  throw new Error('ZIP end-of-central-directory record not found');
}

function extractZip(archive, target) {
  const end = findZipEnd(archive);
  const disk = archive.readUInt16LE(end + 4);
  const centralDisk = archive.readUInt16LE(end + 6);
  const entriesOnDisk = archive.readUInt16LE(end + 8);
  const entryCount = archive.readUInt16LE(end + 10);
  const centralSize = archive.readUInt32LE(end + 12);
  const centralOffset = archive.readUInt32LE(end + 16);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) {
    throw new Error('multi-disk ZIP archives are not supported');
  }
  if (
    entryCount === 0xffff
    || centralSize === 0xffffffff
    || centralOffset === 0xffffffff
  ) {
    throw new Error('ZIP64 archives are not supported');
  }
  if (centralOffset + centralSize > end) {
    throw new Error('ZIP central directory is out of range');
  }

  const wanted = wantedPaths(target);
  const found = new Map();
  let cursor = centralOffset;
  for (let entry = 0; entry < entryCount; entry += 1) {
    if (cursor + 46 > archive.length || archive.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error(`invalid ZIP central directory entry ${entry + 1}`);
    }
    const flags = archive.readUInt16LE(cursor + 8);
    const method = archive.readUInt16LE(cursor + 10);
    const expectedCrc = archive.readUInt32LE(cursor + 16);
    const compressedSize = archive.readUInt32LE(cursor + 20);
    const uncompressedSize = archive.readUInt32LE(cursor + 24);
    const nameLength = archive.readUInt16LE(cursor + 28);
    const extraLength = archive.readUInt16LE(cursor + 30);
    const commentLength = archive.readUInt16LE(cursor + 32);
    const localOffset = archive.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + extraLength + commentLength;
    if (next > archive.length) throw new Error('truncated ZIP central directory entry');
    const rawName = archive.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = safeMemberName(rawName.toString('utf8'));

    if (wanted.has(name)) {
      if (found.has(name)) throw new Error(`${target.archive} contains duplicate ${name}`);
      if ((flags & 1) !== 0) throw new Error(`encrypted ZIP member is not allowed: ${name}`);
      if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff) {
        throw new Error(`ZIP64 member is not supported: ${name}`);
      }
      if (uncompressedSize > MAX_MEMBER_BYTES) {
        throw new Error(`ZIP member exceeds size limit: ${name}`);
      }
      if (localOffset + 30 > archive.length || archive.readUInt32LE(localOffset) !== 0x04034b50) {
        throw new Error(`invalid ZIP local header for ${name}`);
      }
      const localNameLength = archive.readUInt16LE(localOffset + 26);
      const localExtraLength = archive.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > archive.length) throw new Error(`truncated ZIP member: ${name}`);
      const compressed = archive.subarray(dataStart, dataEnd);
      let data;
      if (method === 0) {
        data = Buffer.from(compressed);
      } else if (method === 8) {
        data = inflateRawSync(compressed, { maxOutputLength: MAX_MEMBER_BYTES });
      } else {
        throw new Error(`unsupported ZIP compression method ${method} for ${name}`);
      }
      if (data.length !== uncompressedSize) {
        throw new Error(`uncompressed size mismatch for ${name}`);
      }
      if (crc32(data) !== expectedCrc) {
        throw new Error(`CRC-32 mismatch for ${name}`);
      }
      found.set(name, data);
    }
    cursor = next;
  }
  return finishExtraction(target, found);
}

function assertExecutableFormat(target, bytes) {
  if (bytes.length < 64) throw new Error(`${target.key} executable is too small`);
  if (target.formatCheck.startsWith('elf-')) {
    if (!bytes.subarray(0, 4).equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46]))) {
      throw new Error(`${target.key} executable is not ELF`);
    }
    const expectedMachine = target.formatCheck === 'elf-x64' ? 62 : 183;
    if (bytes[5] !== 1 || bytes.readUInt16LE(18) !== expectedMachine) {
      throw new Error(`${target.key} executable has the wrong ELF architecture`);
    }
    return;
  }
  if (target.formatCheck.startsWith('pe-')) {
    if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) {
      throw new Error(`${target.key} executable is not PE/COFF`);
    }
    const peOffset = bytes.readUInt32LE(0x3c);
    if (peOffset + 6 > bytes.length || bytes.subarray(peOffset, peOffset + 4).toString('ascii') !== 'PE\0\0') {
      throw new Error(`${target.key} executable has no valid PE header`);
    }
    const expectedMachine = target.formatCheck === 'pe-x64' ? 0x8664 : 0xaa64;
    if (bytes.readUInt16LE(peOffset + 4) !== expectedMachine) {
      throw new Error(`${target.key} executable has the wrong PE architecture`);
    }
    return;
  }
  if (!bytes.subarray(0, 4).equals(Buffer.from([0xcf, 0xfa, 0xed, 0xfe]))) {
    throw new Error(`${target.key} executable is not a 64-bit Mach-O binary`);
  }
  const expectedCpu = target.formatCheck === 'macho-x64' ? 0x01000007 : 0x0100000c;
  if (bytes.readUInt32LE(4) !== expectedCpu) {
    throw new Error(`${target.key} executable has the wrong Mach-O architecture`);
  }
}

async function installTarget(target, files, outputRoot) {
  const outputDirectory = join(outputRoot, target.key);
  const stage = await mkdtemp(join(tmpdir(), `dsh-phonon-${target.key}-`));
  try {
    for (const [name, bytes] of files) {
      if (bytes.length === 0) throw new Error(`${target.archive} contains an empty ${name}`);
      const mode = name === target.executable ? 0o755 : 0o644;
      const stagedPath = join(stage, name);
      await writeFile(stagedPath, bytes, { mode });
      await chmod(stagedPath, mode);
    }
    assertExecutableFormat(target, files.get(target.executable));

    await mkdir(outputDirectory, { recursive: true });
    for (const [name, bytes] of files) {
      const mode = name === target.executable ? 0o755 : 0o644;
      const temporaryPath = join(
        outputDirectory,
        `.${name}.${process.pid}.${randomUUID()}.tmp`,
      );
      try {
        await copyFile(join(stage, name), temporaryPath);
        await chmod(temporaryPath, mode);
        await rename(temporaryPath, join(outputDirectory, name));
      } catch (error) {
        await rm(temporaryPath, { force: true });
        throw error;
      }
    }
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }

  console.log(`Phonon ${VERSION}: verifying official release archives`);
  const sumsBytes = await download(`${RELEASE_BASE}SHA256SUMS`, 1024 * 1024);
  const sums = parseSha256Sums(sumsBytes.toString('utf8'));
  console.log(`SHA256SUMS sha256=${sha256(sumsBytes)}`);

  for (const target of options.targets) {
    const expectedArchiveHash = sums.get(target.archive);
    if (!expectedArchiveHash) {
      throw new Error(`SHA256SUMS has no entry for ${target.archive}`);
    }
    console.log(`[${target.key}] downloading ${target.archive}`);
    const archive = await download(`${RELEASE_BASE}${target.archive}`);
    const archiveHash = sha256(archive);
    if (archiveHash !== expectedArchiveHash) {
      throw new Error(
        `SHA-256 mismatch for ${target.archive}: expected ${expectedArchiveHash}, got ${archiveHash}`,
      );
    }
    const files = target.format === 'tar.gz'
      ? extractTarGz(archive, target)
      : extractZip(archive, target);
    await installTarget(target, files, options.output);
    const executable = files.get(target.executable);
    console.log(
      `[${target.key}] archive sha256=${archiveHash} executable sha256=${sha256(executable)} bytes=${executable.length}`,
    );
  }
  console.log(`Installed ${options.targets.length} Phonon platform(s) under ${options.output}`);
}

if (
  process.argv[1]
  && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((error) => {
    console.error(`fetch-phonon-binaries: ${error.stack || error}`);
    process.exitCode = 1;
  });
}
