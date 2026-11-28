//! Strict, allocation-bounded WAV decoding for the sidecar protocol.

pub const SAMPLE_RATE: usize = 16_000;
pub const MAX_SECONDS: usize = 120;
pub const MAX_WAV_BYTES: usize = 8 * 1024 * 1024;
pub const MAX_ENCODED_WAV_BYTES: usize = ((MAX_WAV_BYTES + 2) / 3) * 4;

const MAX_SAMPLES: usize = SAMPLE_RATE * MAX_SECONDS;

#[derive(Debug)]
pub struct DecodedWav {
    pub samples: Vec<f32>,
    pub seconds: f64,
}

#[derive(Clone, Copy)]
struct Format {
    channels: u16,
    sample_rate: u32,
    byte_rate: u32,
    block_align: u16,
    bits: u16,
}

fn u16_at(bytes: &[u8], offset: usize) -> Result<u16, String> {
    let raw = bytes
        .get(offset..offset + 2)
        .ok_or_else(|| "truncated WAV field".to_owned())?;
    Ok(u16::from_le_bytes([raw[0], raw[1]]))
}

fn u32_at(bytes: &[u8], offset: usize) -> Result<u32, String> {
    let raw = bytes
        .get(offset..offset + 4)
        .ok_or_else(|| "truncated WAV field".to_owned())?;
    Ok(u32::from_le_bytes([raw[0], raw[1], raw[2], raw[3]]))
}

fn parse_format(bytes: &[u8]) -> Result<Format, String> {
    if bytes.len() != 16 {
        return Err("canonical PCM WAV requires a 16-byte fmt chunk".to_owned());
    }
    let encoding = u16_at(bytes, 0)?;
    if encoding != 1 {
        return Err("WAV encoding must be integer PCM (format tag 1)".to_owned());
    }
    let format = Format {
        channels: u16_at(bytes, 2)?,
        sample_rate: u32_at(bytes, 4)?,
        byte_rate: u32_at(bytes, 8)?,
        block_align: u16_at(bytes, 12)?,
        bits: u16_at(bytes, 14)?,
    };
    if format.channels != 1 {
        return Err("WAV must be mono".to_owned());
    }
    if format.sample_rate != SAMPLE_RATE as u32 {
        return Err("WAV sample rate must be 16000 Hz".to_owned());
    }
    if format.bits != 16 {
        return Err("WAV samples must be PCM16".to_owned());
    }
    if format.block_align != 2 || format.byte_rate != (SAMPLE_RATE * 2) as u32 {
        return Err("WAV byte rate or block alignment is inconsistent".to_owned());
    }
    Ok(format)
}

pub fn decode_wav(bytes: &[u8]) -> Result<DecodedWav, String> {
    if bytes.len() > MAX_WAV_BYTES {
        return Err(format!(
            "decoded WAV exceeds the {MAX_WAV_BYTES}-byte limit"
        ));
    }
    if bytes.len() < 12 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
        return Err("WAV must be a RIFF/WAVE file".to_owned());
    }
    let riff_size = u32_at(bytes, 4)? as usize;
    if riff_size != bytes.len() - 8 {
        return Err("RIFF size does not match the decoded WAV length".to_owned());
    }

    let mut format = None;
    let mut data = None;
    let mut position = 12usize;
    while position < bytes.len() {
        if bytes.len() - position < 8 {
            return Err("truncated WAV chunk header".to_owned());
        }
        let id = &bytes[position..position + 4];
        let size = u32_at(bytes, position + 4)? as usize;
        let start = position + 8;
        let end = start
            .checked_add(size)
            .ok_or_else(|| "WAV chunk size overflow".to_owned())?;
        let padded = end
            .checked_add(size & 1)
            .ok_or_else(|| "WAV chunk padding overflow".to_owned())?;
        if padded > bytes.len() {
            return Err("truncated WAV chunk payload".to_owned());
        }

        match id {
            b"fmt " => {
                if format.is_some() {
                    return Err("WAV contains duplicate fmt chunks".to_owned());
                }
                if data.is_some() {
                    return Err("WAV fmt chunk must precede the data chunk".to_owned());
                }
                format = Some(parse_format(&bytes[start..end])?);
            }
            b"data" => {
                if data.is_some() {
                    return Err("WAV contains duplicate data chunks".to_owned());
                }
                if format.is_none() {
                    return Err("WAV data chunk must follow a fmt chunk".to_owned());
                }
                data = Some(&bytes[start..end]);
            }
            _ => {}
        }
        position = padded;
    }

    let _ = format.ok_or_else(|| "WAV is missing its fmt chunk".to_owned())?;
    let data = data.ok_or_else(|| "WAV is missing its data chunk".to_owned())?;
    if data.is_empty() {
        return Err("WAV contains no audio samples".to_owned());
    }
    if data.len() % 2 != 0 {
        return Err("PCM16 data chunk has an odd byte length".to_owned());
    }
    if data.len() / 2 > MAX_SAMPLES {
        return Err(format!("WAV duration exceeds {MAX_SECONDS} seconds"));
    }

    let mut samples = Vec::with_capacity(data.len() / 2);
    for pair in data.chunks_exact(2) {
        let sample = i16::from_le_bytes([pair[0], pair[1]]);
        samples.push(f32::from(sample) / 32_768.0);
    }
    Ok(DecodedWav {
        seconds: samples.len() as f64 / SAMPLE_RATE as f64,
        samples,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn header(size: u32) -> Vec<u8> {
        let mut bytes = Vec::new();
        bytes.extend_from_slice(b"RIFF");
        bytes.extend_from_slice(&size.to_le_bytes());
        bytes.extend_from_slice(b"WAVE");
        bytes
    }

    fn fmt_chunk() -> Vec<u8> {
        let mut bytes = Vec::new();
        bytes.extend_from_slice(b"fmt ");
        bytes.extend_from_slice(&16u32.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&1u16.to_le_bytes());
        bytes.extend_from_slice(&16_000u32.to_le_bytes());
        bytes.extend_from_slice(&32_000u32.to_le_bytes());
        bytes.extend_from_slice(&2u16.to_le_bytes());
        bytes.extend_from_slice(&16u16.to_le_bytes());
        bytes
    }

    fn wav(samples: &[i16]) -> Vec<u8> {
        let data_size = (samples.len() * 2) as u32;
        let mut bytes = header(36 + data_size);
        bytes.extend_from_slice(&fmt_chunk());
        bytes.extend_from_slice(b"data");
        bytes.extend_from_slice(&data_size.to_le_bytes());
        for sample in samples {
            bytes.extend_from_slice(&sample.to_le_bytes());
        }
        bytes
    }

    #[test]
    fn decodes_canonical_pcm16_and_normalizes_samples() {
        let decoded = decode_wav(&wav(&[0, i16::MAX, i16::MIN, -12_345])).unwrap();
        assert_eq!(decoded.samples.len(), 4);
        assert_eq!(decoded.samples[0], 0.0);
        assert_eq!(decoded.samples[1], 32_767.0 / 32_768.0);
        assert_eq!(decoded.samples[2], -1.0);
        assert_eq!(decoded.samples[3], -12_345.0 / 32_768.0);
        assert_eq!(decoded.seconds, 4.0 / SAMPLE_RATE as f64);
    }

    #[test]
    fn rejects_empty_audio() {
        assert!(decode_wav(&wav(&[])).unwrap_err().contains("no audio"));
    }

    #[test]
    fn rejects_wrong_container_and_size() {
        let mut bytes = wav(&[0]);
        bytes[0] = b'X';
        assert!(decode_wav(&bytes).unwrap_err().contains("RIFF/WAVE"));

        let mut bytes = wav(&[0]);
        bytes[4] ^= 1;
        assert!(decode_wav(&bytes).unwrap_err().contains("RIFF size"));
    }

    #[test]
    fn rejects_noncanonical_pcm_parameters() {
        let original = wav(&[0]);

        let mut stereo = original.clone();
        stereo[22..24].copy_from_slice(&2u16.to_le_bytes());
        stereo[32..34].copy_from_slice(&4u16.to_le_bytes());
        stereo[28..32].copy_from_slice(&64_000u32.to_le_bytes());
        assert!(decode_wav(&stereo).unwrap_err().contains("mono"));

        let mut rate = original.clone();
        rate[24..28].copy_from_slice(&8_000u32.to_le_bytes());
        rate[28..32].copy_from_slice(&16_000u32.to_le_bytes());
        assert!(decode_wav(&rate).unwrap_err().contains("16000"));

        let mut bits = original.clone();
        bits[34..36].copy_from_slice(&8u16.to_le_bytes());
        bits[32..34].copy_from_slice(&1u16.to_le_bytes());
        bits[28..32].copy_from_slice(&16_000u32.to_le_bytes());
        assert!(decode_wav(&bits).unwrap_err().contains("PCM16"));

        let mut float = original.clone();
        float[20..22].copy_from_slice(&3u16.to_le_bytes());
        assert!(decode_wav(&float).unwrap_err().contains("integer PCM"));
    }

    #[test]
    fn rejects_truncated_and_duplicate_chunks() {
        let bytes = wav(&[0, 0]);
        let truncated = &bytes[..bytes.len() - 1];
        let mut truncated = truncated.to_vec();
        let size = (truncated.len() - 8) as u32;
        truncated[4..8].copy_from_slice(&size.to_le_bytes());
        assert!(decode_wav(&truncated)
            .unwrap_err()
            .contains("truncated WAV chunk payload"));

        let mut duplicate = wav(&[0]);
        let extra_at = duplicate.len();
        duplicate.extend_from_slice(b"data");
        duplicate.extend_from_slice(&2u32.to_le_bytes());
        duplicate.extend_from_slice(&[0, 0]);
        let size = (duplicate.len() - 8) as u32;
        duplicate[4..8].copy_from_slice(&size.to_le_bytes());
        let mut header = duplicate[..extra_at + 2].to_vec();
        let size = (header.len() - 8) as u32;
        header[4..8].copy_from_slice(&size.to_le_bytes());
        assert!(decode_wav(&header)
            .unwrap_err()
            .contains("truncated WAV chunk header"));
        assert!(decode_wav(&duplicate)
            .unwrap_err()
            .contains("duplicate data"));
    }

    #[test]
    fn accepts_well_formed_metadata_chunks() {
        let mut bytes = header(48);
        bytes.extend_from_slice(&fmt_chunk());
        bytes.extend_from_slice(b"JUNK");
        bytes.extend_from_slice(&1u32.to_le_bytes());
        bytes.extend_from_slice(&[0xA5, 0]);
        bytes.extend_from_slice(b"data");
        bytes.extend_from_slice(&2u32.to_le_bytes());
        bytes.extend_from_slice(&[0, 0]);
        assert_eq!(decode_wav(&bytes).unwrap().samples.len(), 1);
    }

    #[test]
    fn enforces_decoded_size_and_duration_limits() {
        let oversized = vec![0; MAX_WAV_BYTES + 1];
        assert!(decode_wav(&oversized).unwrap_err().contains("byte limit"));

        let samples = vec![0i16; MAX_SAMPLES + 1];
        assert!(decode_wav(&wav(&samples))
            .unwrap_err()
            .contains("duration exceeds"));
    }
}
