//! JSON-lines entry point for the persistent Parakeet sidecar.

mod engine;
mod onnx_runtime;
mod wav;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use engine::ParakeetEngine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::ffi::OsString;
use std::io::{self, BufRead, BufWriter, Write};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Instant;
use wav::{DecodedWav, MAX_ENCODED_WAV_BYTES};

const MODEL_NAME: &str = "parakeet-tdt-0.6b-v3-int8";
const MAX_REQUEST_LINE_BYTES: usize = 12 * 1024 * 1024;

struct Args {
    dir: PathBuf,
    threads: usize,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    id: String,
    wav: String,
}

#[derive(Serialize)]
struct Ready<'a> {
    #[serde(rename = "type")]
    kind: &'a str,
    model: &'a str,
}

#[derive(Serialize)]
struct Transcription<'a> {
    #[serde(rename = "type")]
    kind: &'a str,
    id: &'a str,
    text: String,
    #[serde(rename = "audioSeconds")]
    audio_seconds: f64,
    #[serde(rename = "inferenceSeconds")]
    inference_seconds: f64,
}

#[derive(Serialize)]
struct Error<'a> {
    #[serde(rename = "type")]
    kind: &'a str,
    id: &'a str,
    message: String,
}

enum InputLine {
    Line(Vec<u8>),
    Oversized,
    Eof,
}

fn parse_args<I>(values: I) -> Result<Args, String>
where
    I: IntoIterator<Item = OsString>,
{
    let mut values = values.into_iter();
    let _ = values.next();
    let mut dir = None;
    let mut threads = None;

    while let Some(flag) = values.next() {
        match flag.to_str() {
            Some("--model-dir") => {
                if dir.is_some() {
                    return Err("--model-dir was provided more than once".to_owned());
                }
                let value = values
                    .next()
                    .ok_or_else(|| "--model-dir requires a directory".to_owned())?;
                if value.is_empty() {
                    return Err("--model-dir cannot be empty".to_owned());
                }
                dir = Some(PathBuf::from(value));
            }
            Some("--threads") => {
                if threads.is_some() {
                    return Err("--threads was provided more than once".to_owned());
                }
                let value = values
                    .next()
                    .ok_or_else(|| "--threads requires a positive integer".to_owned())?;
                let count = value
                    .to_str()
                    .ok_or_else(|| "--threads must be UTF-8".to_owned())?
                    .parse::<usize>()
                    .map_err(|_| "--threads must be a positive integer".to_owned())?;
                if count == 0 {
                    return Err("--threads must be greater than zero".to_owned());
                }
                threads = Some(count);
            }
            _ => return Err(format!("unknown argument {}", flag.to_string_lossy())),
        }
    }

    Ok(Args {
        dir: dir.ok_or_else(|| "missing --model-dir <dir>".to_owned())?,
        threads: threads.ok_or_else(|| "missing --threads <n>".to_owned())?,
    })
}

fn read_line<R: BufRead>(reader: &mut R, limit: usize) -> io::Result<InputLine> {
    let mut line = Vec::new();
    let mut oversized = false;

    loop {
        let buffered = reader.fill_buf()?;
        if buffered.is_empty() {
            return Ok(if oversized {
                InputLine::Oversized
            } else if line.is_empty() {
                InputLine::Eof
            } else {
                InputLine::Line(line)
            });
        }

        let newline = buffered.iter().position(|byte| *byte == b'\n');
        let consumed = newline.map_or(buffered.len(), |index| index + 1);
        if !oversized {
            if line.len().saturating_add(consumed) > limit {
                oversized = true;
                line.clear();
            } else {
                line.extend_from_slice(&buffered[..consumed]);
            }
        }
        reader.consume(consumed);

        if newline.is_some() {
            return Ok(if oversized {
                InputLine::Oversized
            } else {
                InputLine::Line(line)
            });
        }
    }
}

fn decode_audio(encoded: &str) -> Result<DecodedWav, String> {
    if encoded.len() > MAX_ENCODED_WAV_BYTES {
        return Err(format!(
            "base64 WAV exceeds the {}-byte encoded limit",
            MAX_ENCODED_WAV_BYTES
        ));
    }
    let bytes = BASE64
        .decode(encoded)
        .map_err(|error| format!("invalid base64 WAV: {error}"))?;
    wav::decode_wav(&bytes)
}

fn send(writer: &mut impl Write, value: Value) -> io::Result<()> {
    serde_json::to_writer(&mut *writer, &value)?;
    writer.write_all(b"\n")?;
    writer.flush()
}

fn run() -> Result<(), String> {
    let args = parse_args(std::env::args_os())?;
    let mut engine = ParakeetEngine::new();
    engine.load(&args.dir, args.threads)?;
    let engine = Mutex::new(engine);

    let stdin = io::stdin();
    let mut input = stdin.lock();
    let stdout = io::stdout();
    let mut output = BufWriter::new(stdout.lock());

    let ready = serde_json::to_value(Ready {
        kind: "ready",
        model: MODEL_NAME,
    })
    .map_err(|error| error.to_string())?;
    if let Err(error) = send(&mut output, ready) {
        if error.kind() == io::ErrorKind::BrokenPipe {
            return Ok(());
        }
        return Err(format!("write stdout: {error}"));
    }

    loop {
        let line = match read_line(&mut input, MAX_REQUEST_LINE_BYTES) {
            Ok(line) => line,
            Err(error) if error.kind() == io::ErrorKind::BrokenPipe => return Ok(()),
            Err(error) => return Err(format!("read stdin: {error}")),
        };
        let line = match line {
            InputLine::Line(line) => line,
            InputLine::Oversized => {
                let value = json!({
                    "type": "error",
                    "id": "",
                    "message": format!("request line exceeds the {MAX_REQUEST_LINE_BYTES}-byte limit")
                });
                if let Err(error) = send(&mut output, value) {
                    if error.kind() == io::ErrorKind::BrokenPipe {
                        return Ok(());
                    }
                    return Err(format!("write stdout: {error}"));
                }
                continue;
            }
            InputLine::Eof => return Ok(()),
        };

        let request: Request = match serde_json::from_slice(&line) {
            Ok(request) => request,
            Err(error) => {
                let value = json!({
                    "type": "error",
                    "id": "",
                    "message": format!("invalid JSON request: {error}")
                });
                if let Err(error) = send(&mut output, value) {
                    if error.kind() == io::ErrorKind::BrokenPipe {
                        return Ok(());
                    }
                    return Err(format!("write stdout: {error}"));
                }
                continue;
            }
        };

        let decoded = match decode_audio(&request.wav) {
            Ok(decoded) => decoded,
            Err(message) => {
                let value = serde_json::to_value(Error {
                    kind: "error",
                    id: &request.id,
                    message,
                })
                .map_err(|error| error.to_string())?;
                if let Err(error) = send(&mut output, value) {
                    if error.kind() == io::ErrorKind::BrokenPipe {
                        return Ok(());
                    }
                    return Err(format!("write stdout: {error}"));
                }
                continue;
            }
        };

        let started = Instant::now();
        let mut guard = engine
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        let transcript = guard.transcribe(&decoded.samples);
        let inference_seconds = started.elapsed().as_secs_f64();

        let value = match transcript {
            Ok(text) => serde_json::to_value(Transcription {
                kind: "result",
                id: &request.id,
                text,
                audio_seconds: decoded.seconds,
                inference_seconds,
            })
            .map_err(|error| error.to_string())?,
            Err(message) => serde_json::to_value(Error {
                kind: "error",
                id: &request.id,
                message,
            })
            .map_err(|error| error.to_string())?,
        };

        if let Err(error) = send(&mut output, value) {
            if error.kind() == io::ErrorKind::BrokenPipe {
                return Ok(());
            }
            return Err(format!("write stdout: {error}"));
        }
    }
}

fn main() {
    if let Err(error) = run() {
        eprintln!("[parakeet-stt] {error}");
        std::process::exit(1);
    }
}
