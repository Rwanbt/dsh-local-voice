import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const UTF8_FLAG = 0x0800;
const ENCRYPTED_FLAGS = 0x0041;
const DEFAULT_MAX_ARCHIVE_BYTES = 512 * 1024 * 1024;
const DEFAULT_MAX_UNCOMPRESSED_BYTES = 3 * 1024 * 1024 * 1024;
const DEFAULT_MAX_ENTRIES = 10_000;

// WHATWG's TextDecoder does not implement CP437, ZIP's legacy default encoding.
const CP437_HIGH = (
  'ÇüéâäàåçêëèïîìÄÅ' +
  'ÉæÆôöòûùÿÖÜ¢£¥₧ƒ' +
  'áíóúñÑªº¿⌐¬½¼¡«»' +
  '░▒▓│┤╡╢╖╕╣║╗╝╜╛┐' +
  '└┴├─┼╞╟╚╔╩╦╠═╬╧' +
  '╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀' +
  'αßΓπΣσµτΦΘΩδ∞φε∩' +
  '≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '
).split('');

export class ZipError extends Error {
  constructor(code, message, options) {
    super(message, options);
    this.name = 'ZipError';
    this.code = code;
  }
}

function failure(code, message, cause) {
  return new ZipError(code, message, cause === undefined ? undefined : { cause });
}

function asBuffer(input) {
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof ArrayBuffer) return Buffer.from(input);
  if (ArrayBuffer.isView(input)) return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  throw failure('ZIP_INVALID', 'ZIP input must be a Buffer, ArrayBuffer, or typed array');
}

function boundedInteger(value, fallback, name, maximum = Number.MAX_SAFE_INTEGER) {
  const selected = value ?? fallback;
  if (!Number.isSafeInteger(selected) || selected < 0 || selected > maximum) {
    throw failure('ZIP_INVALID', `${name} must be a bounded non-negative integer`);
  }
  return selected;
}

function decodeName(raw, flags) {
  if ((flags & UTF8_FLAG) !== 0) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch (cause) {
      throw failure('ZIP_INVALID', 'ZIP entry has invalid UTF-8 filename', cause);
    }
  }
  let name = '';
  for (const byte of raw) name += byte < 0x80 ? String.fromCharCode(byte) : CP437_HIGH[byte - 0x80];
  return name;
}

function validateEntryName(name, directory) {
  if (name.length === 0 || name.includes('\0') || name.includes('\\')) {
    throw failure('ZIP_PATH_TRAVERSAL', 'ZIP entry has an unsafe path');
  }
  if (name.startsWith('/') || name.includes(':') || /[\u0000-\u001f\u007f]/u.test(name)) {
    throw failure('ZIP_PATH_TRAVERSAL', 'ZIP entry has an absolute or unsafe path');
  }
  const body = directory ? name.slice(0, -1) : name;
  const parts = body.split('/');
  if (parts.some(part => part === '' || part === '.' || part === '..')) {
    throw failure('ZIP_PATH_TRAVERSAL', 'ZIP entry contains path traversal');
  }
  if (parts.some(part => /[. ]$/u.test(part)
    || /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu.test(part))) {
    throw failure('ZIP_PATH_TRAVERSAL', 'ZIP entry has a non-portable path component');
  }
  return parts.join('/');
}

function entryKind(attributes, directory) {
  const mode = (attributes >>> 16) & 0xffff;
  const type = mode & 0o170000;
  if (type === 0o120000) throw failure('ZIP_UNSAFE_ENTRY', 'ZIP symbolic links are not allowed');
  if (!directory && type !== 0 && type !== 0o100000) {
    throw failure('ZIP_UNSAFE_ENTRY', 'ZIP special files are not allowed');
  }
  return type;
}

function findEnd(buffer) {
  const minimum = Math.max(0, buffer.length - 22 - 0xffff);
  for (let offset = buffer.length - 22; offset >= minimum; offset -= 1) {
    if (buffer.readUInt32LE(offset) !== END_OF_CENTRAL_DIRECTORY) continue;
    const commentLength = buffer.readUInt16LE(offset + 20);
    if (offset + 22 + commentLength === buffer.length) return offset;
  }
  throw failure('ZIP_INVALID', 'ZIP end-of-central-directory record is missing');
}

function validateLocalHeader(buffer, entry, centralOffset) {
  const offset = entry.localOffset;
  if (offset + 30 > centralOffset || buffer.readUInt32LE(offset) !== LOCAL_HEADER) {
    throw failure('ZIP_CORRUPT', 'ZIP local header is missing or outside the central directory');
  }
  const flags = buffer.readUInt16LE(offset + 6);
  const method = buffer.readUInt16LE(offset + 8);
  const crc = buffer.readUInt32LE(offset + 14);
  const compressedSize = buffer.readUInt32LE(offset + 18);
  const uncompressedSize = buffer.readUInt32LE(offset + 22);
  const nameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  if (flags !== entry.flags || method !== entry.method) {
    throw failure('ZIP_CORRUPT', 'ZIP local and central headers disagree');
  }
  if ((flags & ENCRYPTED_FLAGS) !== 0) throw failure('ZIP_UNSUPPORTED', 'Encrypted ZIP entries are not supported');
  const nameStart = offset + 30;
  const dataStart = nameStart + nameLength + extraLength;
  if (dataStart > centralOffset || nameLength !== entry.rawName.length
    || !buffer.subarray(nameStart, nameStart + nameLength).equals(entry.rawName)) {
    throw failure('ZIP_CORRUPT', 'ZIP local and central filenames disagree');
  }
  if ((flags & 0x0008) === 0 && (crc !== entry.crc32
    || compressedSize !== entry.compressedSize || uncompressedSize !== entry.uncompressedSize)) {
    throw failure('ZIP_CORRUPT', 'ZIP local and central sizes or checksum disagree');
  }
  const dataEnd = dataStart + entry.compressedSize;
  if (!Number.isSafeInteger(dataEnd) || dataStart > dataEnd || dataEnd > centralOffset) {
    throw failure('ZIP_CORRUPT', 'ZIP entry data is truncated or overlaps the central directory');
  }
  return { dataStart, dataEnd };
}

/** Parse and validate a single-disk ZIP32 archive without extracting it. */
export function inspectZip(input, options = {}) {
  const buffer = asBuffer(input);
  const maxArchiveBytes = boundedInteger(options.maxArchiveBytes, DEFAULT_MAX_ARCHIVE_BYTES, 'maxArchiveBytes');
  const maxEntries = boundedInteger(options.maxEntries, DEFAULT_MAX_ENTRIES, 'maxEntries');
  const maxUncompressedBytes = boundedInteger(
    options.maxUncompressedBytes,
    DEFAULT_MAX_UNCOMPRESSED_BYTES,
    'maxUncompressedBytes',
  );
  if (buffer.byteLength > maxArchiveBytes) throw failure('ZIP_TOO_LARGE', 'ZIP archive exceeds the size limit');
  if (buffer.byteLength < 22) throw failure('ZIP_INVALID', 'ZIP archive is truncated');

  const endOffset = findEnd(buffer);
  const disk = buffer.readUInt16LE(endOffset + 4);
  const centralDisk = buffer.readUInt16LE(endOffset + 6);
  const entriesOnDisk = buffer.readUInt16LE(endOffset + 8);
  const entryCount = buffer.readUInt16LE(endOffset + 10);
  const centralSize = buffer.readUInt32LE(endOffset + 12);
  const centralOffset = buffer.readUInt32LE(endOffset + 16);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== entryCount) {
    throw failure('ZIP_UNSUPPORTED', 'Multi-disk ZIP archives are not supported');
  }
  if (entryCount === 0xffff || centralSize === 0xffffffff || centralOffset === 0xffffffff) {
    throw failure('ZIP_UNSUPPORTED', 'ZIP64 archives are not supported');
  }
  if (entryCount > maxEntries) throw failure('ZIP_TOO_LARGE', 'ZIP entry count exceeds the limit');
  if (!Number.isSafeInteger(centralOffset + centralSize) || centralOffset + centralSize !== endOffset) {
    throw failure('ZIP_CORRUPT', 'ZIP central directory is truncated or inconsistent');
  }

  const entries = [];
  const names = new Set();
  const ranges = [];
  let offset = centralOffset;
  let totalUncompressedBytes = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > endOffset || buffer.readUInt32LE(offset) !== CENTRAL_HEADER) {
      throw failure('ZIP_CORRUPT', 'ZIP central directory entry is invalid');
    }
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const crc32 = buffer.readUInt32LE(offset + 16);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const diskNumber = buffer.readUInt16LE(offset + 34);
    const externalAttributes = buffer.readUInt32LE(offset + 38);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    if (next > endOffset || diskNumber !== 0) throw failure('ZIP_CORRUPT', 'ZIP central directory entry is truncated');
    const rawName = buffer.subarray(offset + 46, offset + 46 + nameLength);
    const decodedName = decodeName(rawName, flags);
    const directory = decodedName.endsWith('/') || (externalAttributes & 0x10) !== 0;
    const name = validateEntryName(decodedName, directory);
    if (names.has(name)) throw failure('ZIP_DUPLICATE_ENTRY', `Duplicate ZIP entry: ${name}`);
    names.add(name);
    entryKind(externalAttributes, directory);
    if ((flags & ENCRYPTED_FLAGS) !== 0) throw failure('ZIP_UNSUPPORTED', 'Encrypted ZIP entries are not supported');
    if (method !== 0 && method !== 8) throw failure('ZIP_UNSUPPORTED', `Unsupported ZIP compression method: ${method}`);
    if (method === 0 && compressedSize !== uncompressedSize) {
      throw failure('ZIP_CORRUPT', 'Stored ZIP entry has inconsistent sizes');
    }
    if (!directory) {
      totalUncompressedBytes += uncompressedSize;
      if (!Number.isSafeInteger(totalUncompressedBytes) || totalUncompressedBytes > maxUncompressedBytes) {
        throw failure('ZIP_TOO_LARGE', 'ZIP uncompressed data exceeds the size limit');
      }
    }
    const entry = {
      name,
      directory,
      flags,
      method,
      crc32,
      compressedSize,
      uncompressedSize,
      localOffset,
      externalAttributes,
      rawName,
    };
    const range = validateLocalHeader(buffer, entry, centralOffset);
    ranges.push({ start: localOffset, end: range.dataEnd });
    entries.push({ ...entry, dataStart: range.dataStart });
    offset = next;
  }
  if (offset !== endOffset) throw failure('ZIP_CORRUPT', 'ZIP central directory size is inconsistent');
  ranges.sort((left, right) => left.start - right.start);
  let previousEnd = 0;
  for (const range of ranges) {
    if (range.start < previousEnd) throw failure('ZIP_CORRUPT', 'ZIP local entries overlap');
    previousEnd = range.end;
  }
  return Object.freeze({ entries: Object.freeze(entries), totalUncompressedBytes });
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let value = 0; value < 256; value += 1) {
    let current = value;
    for (let bit = 0; bit < 8; bit += 1) current = (current & 1) !== 0 ? 0xedb88320 ^ (current >>> 1) : current >>> 1;
    table[value] = current >>> 0;
  }
  return table;
})();

export function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = CRC_TABLE[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function inflateEntry(buffer, entry) {
  const compressed = buffer.subarray(entry.dataStart, entry.dataStart + entry.compressedSize);
  let bytes;
  try {
    bytes = entry.method === 0
      ? Buffer.from(compressed)
      : inflateRawSync(compressed, { maxOutputLength: entry.uncompressedSize + 1 });
  } catch (cause) {
    throw failure('ZIP_CORRUPT', `Unable to inflate ZIP entry: ${entry.name}`, cause);
  }
  if (bytes.byteLength !== entry.uncompressedSize) {
    throw failure('ZIP_CORRUPT', `ZIP entry size does not match its declaration: ${entry.name}`);
  }
  if (crc32(bytes) !== entry.crc32) throw failure('ZIP_CORRUPT', `ZIP entry checksum mismatch: ${entry.name}`);
  return bytes;
}

/**
 * Safely extract selected files. `targetName(entry)` may flatten entries, but
 * every archive name and every output name is validated before anything is written.
 */
export async function extractZip(input, options = {}) {
  if (typeof options.directory !== 'string' || options.directory.length === 0) {
    throw failure('ZIP_INVALID', 'An extraction directory is required');
  }
  const select = options.select ?? (entry => !entry.directory);
  const targetName = options.targetName ?? (entry => entry.name);
  if (typeof select !== 'function' || typeof targetName !== 'function') {
    throw failure('ZIP_INVALID', 'select and targetName must be functions');
  }
  const buffer = asBuffer(input);
  const archive = inspectZip(buffer, options);
  const directory = resolve(options.directory);
  const selected = [];
  const targets = new Map();
  let selectedBytes = 0;
  for (const entry of archive.entries) {
    if (!select(entry)) continue;
    const requested = targetName(entry);
    if (typeof requested !== 'string') throw failure('ZIP_INVALID', 'targetName must return a string');
    const name = validateEntryName(requested, false);
    const key = name.toLowerCase();
    if (targets.has(key)) throw failure('ZIP_DUPLICATE_ENTRY', `Duplicate extraction target: ${name}`);
    for (const existing of targets.keys()) {
      if (key.startsWith(`${existing}/`) || existing.startsWith(`${key}/`)) {
        throw failure('ZIP_DUPLICATE_ENTRY', `Conflicting extraction target: ${name}`);
      }
    }
    const target = resolve(directory, ...name.split('/'));
    const local = relative(directory, target);
    if (local === '' || local.startsWith('..') || isAbsolute(local)) {
      throw failure('ZIP_PATH_TRAVERSAL', 'Extraction target leaves the destination directory');
    }
    targets.set(key, target);
    selected.push({ entry, name, target });
    selectedBytes += entry.uncompressedSize;
  }

  await mkdir(directory, { recursive: true });
  const written = [];
  let completedBytes = 0;
  for (const item of selected) {
    const bytes = inflateEntry(buffer, item.entry);
    try {
      await mkdir(dirname(item.target), { recursive: true });
      await writeFile(item.target, bytes, { flag: 'wx', mode: 0o644 });
    } catch (cause) {
      throw failure('ZIP_WRITE_FAILED', `Unable to write ZIP entry: ${item.name}`, cause);
    }
    written.push({ name: item.name, bytes: bytes.byteLength });
    completedBytes += bytes.byteLength;
    options.onProgress?.({
      entry: item.name,
      entriesComplete: written.length,
      entriesTotal: selected.length,
      bytesExtracted: completedBytes,
      totalBytes: selectedBytes,
      progress: selectedBytes === 0 ? 1 : completedBytes / selectedBytes,
    });
  }
  return written;
}
