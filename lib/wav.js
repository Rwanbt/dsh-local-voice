export class InvalidWaveError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InvalidWaveError';
    this.code = 'INVALID_AUDIO';
  }
}

function ascii(buffer, offset, length) {
  return buffer.toString('ascii', offset, offset + length);
}

/** Encode little-endian PCM16 mono 16 kHz samples as a canonical WAV buffer. */
export function encodePcm16Wave(buffer) {
  const pcm = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (pcm.byteLength === 0 || pcm.byteLength % 2 !== 0) throw new InvalidWaveError('invalid PCM16 size');
  if (pcm.byteLength > 8 * 1024 * 1024 - 44) throw new InvalidWaveError('PCM16 data is too large');
  const bytes = Buffer.allocUnsafe(44 + pcm.byteLength);
  bytes.write('RIFF', 0, 'ascii'); bytes.writeUInt32LE(36 + pcm.byteLength, 4); bytes.write('WAVE', 8, 'ascii');
  bytes.write('fmt ', 12, 'ascii'); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(16000, 24); bytes.writeUInt32LE(32000, 28); bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36, 'ascii'); bytes.writeUInt32LE(pcm.byteLength, 40); pcm.copy(bytes, 44);
  return bytes;
}

/** Validate canonical PCM16 mono 16 kHz WAV before any engine sees it. */
export function validateWave(buffer, maximumSeconds = 120) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (bytes.byteLength < 44 || bytes.byteLength > 8 * 1024 * 1024) throw new InvalidWaveError('invalid WAV size');
  if (ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WAVE') throw new InvalidWaveError('not a WAV');
  const riffSize = bytes.readUInt32LE(4);
  if (riffSize + 8 > bytes.byteLength || riffSize + 8 < 44) throw new InvalidWaveError('inconsistent RIFF length');

  let offset = 12;
  let format = null;
  let dataBytes = null;
  while (offset + 8 <= bytes.byteLength) {
    const kind = ascii(bytes, offset, 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > bytes.byteLength) throw new InvalidWaveError('truncated WAV chunk');
    if (kind === 'fmt ') {
      if (size < 16) throw new InvalidWaveError('short fmt chunk');
      format = {
        encoding: bytes.readUInt16LE(start),
        channels: bytes.readUInt16LE(start + 2),
        sampleRate: bytes.readUInt32LE(start + 4),
        bits: bytes.readUInt16LE(start + 14),
      };
    } else if (kind === 'data') {
      if (dataBytes !== null) throw new InvalidWaveError('multiple data chunks');
      dataBytes = size;
    }
    offset = start + size + (size % 2);
  }
  if (format === null || dataBytes === null) throw new InvalidWaveError('missing WAV chunks');
  if (format.encoding !== 1 || format.channels !== 1 || format.sampleRate !== 16000 || format.bits !== 16) {
    throw new InvalidWaveError('WAV must be PCM16 mono 16 kHz');
  }
  if (dataBytes % 2 !== 0) throw new InvalidWaveError('partial PCM sample');
  const audioSeconds = dataBytes / 2 / 16000;
  if (audioSeconds <= 0 || audioSeconds > maximumSeconds) throw new InvalidWaveError('invalid audio duration');
  return { ...format, dataBytes, audioSeconds };
}
