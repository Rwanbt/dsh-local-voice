// SPDX-License-Identifier: MIT
//
// Adapted from Unifia's `crates/unifia-parakeet/src/engine.rs` and
// `recognizer.rs`. Copyright (c) 2025 unifia. See ../NOTICE for the MIT
// license and attribution. The model itself is NVIDIA Parakeet TDT 0.6B v3
// (CC-BY-4.0); no model weights are included in this sidecar.

//! Persistent Parakeet TDT 0.6B v3 INT8 CPU inference engine.

use ndarray::{Array1, Array2, Array3, ArrayD, Axis, IxDyn};
use ort::{
    environment::Environment,
    ep::CPU,
    session::{builder::GraphOptimizationLevel, Session},
    value::TensorRef,
};
use std::path::Path;

const MAX_TOKENS_PER_STEP: usize = 10;
const MAX_VOCAB_ID: usize = 1_000_000;

pub struct ParakeetEngine {
    preprocessor: Option<Session>,
    encoder: Option<Session>,
    decoder_joint: Option<Session>,
    vocab: Vec<String>,
    vocab_size: usize,
    blank_idx: i32,
}

impl ParakeetEngine {
    pub fn new() -> Self {
        Self {
            preprocessor: None,
            encoder: None,
            decoder_joint: None,
            vocab: Vec::new(),
            vocab_size: 0,
            blank_idx: 0,
        }
    }

    fn make_session(
        path: &Path,
        threads: usize,
        environment: &Environment,
    ) -> Result<Session, String> {
        Session::builder(environment)
            .map_err(|e| e.to_string())?
            .with_config_entry("session.log_severity_level", "3")
            .map_err(|e| e.to_string())?
            .with_optimization_level(GraphOptimizationLevel::Level3)
            .map_err(|e| e.to_string())?
            .with_intra_threads(threads)
            .map_err(|e| e.to_string())?
            .with_execution_providers([CPU::default().build()])
            .map_err(|e| e.to_string())?
            .with_memory_pattern(false)
            .map_err(|e| e.to_string())?
            .with_parallel_execution(false)
            .map_err(|e| e.to_string())?
            .commit_from_file(path)
            .map_err(|e| format!("Load {}: {e}", path.display()))
    }

    pub fn load(&mut self, dir: &Path, threads: usize) -> Result<(), String> {
        eprintln!("[parakeet-stt] loading models from {}", dir.display());

        #[cfg(feature = "dynamic")]
        let environment = {
            let executable = std::env::current_exe()
                .map_err(|error| format!("resolve sidecar executable: {error}"))?;
            let library = executable
                .parent()
                .ok_or_else(|| "sidecar executable has no parent directory".to_owned())?
                .join("libonnxruntime.1.23.2.dylib");
            // `load-dynamic` resolves OrtGetApiBase through libloading. Do not
            // reference the statically linked C entry point in this build.
            let builder = ort::init_from(&library)
                .map_err(|error| format!("load ONNX Runtime {}: {error}", library.display()))?;
            builder
                .with_name("dsh-parakeet-stt")
                .with_telemetry(false)
                .build()
                .map_err(|error| error.to_string())?
        };

        #[cfg(not(feature = "dynamic"))]
        let environment = {
            crate::onnx_runtime::ensure_compatible_runtime()?;
            ort::init()
                .with_name("dsh-parakeet-stt")
                .with_telemetry(false)
                .build()
                .map_err(|error| error.to_string())?
        };
        self.preprocessor = Some(Self::make_session(
            &dir.join("nemo128.onnx"),
            threads,
            &environment,
        )?);
        self.encoder = Some(Self::make_session(
            &dir.join("encoder-model.int8.onnx"),
            threads,
            &environment,
        )?);
        self.decoder_joint = Some(Self::make_session(
            &dir.join("decoder_joint-model.int8.onnx"),
            threads,
            &environment,
        )?);

        let path = dir.join("vocab.txt");
        let content =
            std::fs::read_to_string(&path).map_err(|e| format!("Read {}: {e}", path.display()))?;
        let mut entries = Vec::new();
        let mut max_id = 0usize;
        let mut blank_idx = None;

        for (index, line) in content.lines().enumerate() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            let mut parts = line.split_whitespace();
            let token = parts
                .next()
                .ok_or_else(|| format!("Empty vocabulary line {}", index + 1))?;
            let id = parts
                .next()
                .ok_or_else(|| format!("Missing token id on vocabulary line {}", index + 1))?
                .parse::<usize>()
                .map_err(|e| format!("Invalid token id on vocabulary line {}: {e}", index + 1))?;
            if parts.next().is_some() {
                return Err(format!(
                    "Unexpected fields on vocabulary line {}",
                    index + 1
                ));
            }
            if id > MAX_VOCAB_ID {
                return Err(format!("Vocabulary token id {id} is too large"));
            }
            if token == "<blk>" {
                blank_idx = Some(id);
            }
            max_id = max_id.max(id);
            entries.push((token.to_owned(), id));
        }

        if entries.is_empty() {
            return Err(format!("Vocabulary {} is empty", path.display()));
        }

        let mut vocab = vec![String::new(); max_id + 1];
        for (token, id) in entries {
            if !vocab[id].is_empty() {
                return Err(format!("Duplicate vocabulary token id {id}"));
            }
            vocab[id] = token.replace('\u{2581}', " ");
        }

        self.vocab_size = vocab.len();
        self.blank_idx = blank_idx.unwrap_or(max_id) as i32;
        self.vocab = vocab;
        eprintln!(
            "[parakeet-stt] models ready: {} tokens, blank_idx={}, threads={threads}",
            self.vocab_size, self.blank_idx
        );
        Ok(())
    }

    pub fn transcribe(&mut self, samples: &[f32]) -> Result<String, String> {
        if self.preprocessor.is_none() || self.encoder.is_none() || self.decoder_joint.is_none() {
            return Err("engine is not loaded".to_owned());
        }

        let start = std::time::Instant::now();
        let vocab_size = self.vocab_size;
        let blank_idx = self.blank_idx;

        // Temporarily take the sessions so inference does not fight borrows
        // through `self`. They are restored even when inference returns an error.
        let mut pp = self.preprocessor.take().unwrap();
        let mut enc = self.encoder.take().unwrap();
        let mut dec = self.decoder_joint.take().unwrap();

        let result = (|| -> Result<String, String> {
            let waveforms = ArrayD::from_shape_vec(IxDyn(&[1, samples.len()]), samples.to_vec())
                .map_err(|e| e.to_string())?;
            let waveforms_lens = ArrayD::from_shape_vec(IxDyn(&[1]), vec![samples.len() as i64])
                .map_err(|e| e.to_string())?;

            let pp_out = pp
                .run(ort::inputs![
                    "waveforms" => TensorRef::from_array_view(waveforms.view()).map_err(|e| e.to_string())?,
                    "waveforms_lens" => TensorRef::from_array_view(waveforms_lens.view()).map_err(|e| e.to_string())?,
                ])
                .map_err(|e| format!("preprocess: {e}"))?;

            let features: ArrayD<f32> = pp_out["features"]
                .try_extract_array::<f32>()
                .map_err(|e| e.to_string())?
                .to_owned();
            let features_lens: ArrayD<i64> = pp_out["features_lens"]
                .try_extract_array::<i64>()
                .map_err(|e| e.to_string())?
                .to_owned();

            let enc_out = enc
                .run(ort::inputs![
                    "audio_signal" => TensorRef::from_array_view(features.view()).map_err(|e| e.to_string())?,
                    "length" => TensorRef::from_array_view(features_lens.view()).map_err(|e| e.to_string())?,
                ])
                .map_err(|e| format!("encode: {e}"))?;

            let encoder_output: ArrayD<f32> = enc_out["outputs"]
                .try_extract_array::<f32>()
                .map_err(|e| e.to_string())?
                .to_owned();
            let encoded_lengths: ArrayD<i64> = enc_out["encoded_lengths"]
                .try_extract_array::<i64>()
                .map_err(|e| e.to_string())?
                .to_owned();
            let enc_len = *encoded_lengths
                .as_slice()
                .ok_or("encoded_lengths array is not contiguous")?
                .first()
                .ok_or("encoded_lengths array is empty")?;

            if encoder_output.ndim() != 3 {
                return Err(format!(
                    "encoder output has {} dimensions; expected 3",
                    encoder_output.ndim()
                ));
            }
            if encoder_output.len_of(Axis(0)) != 1 {
                return Err("encoder output batch size is not 1".to_owned());
            }
            if enc_len < 0 || enc_len as usize > encoder_output.len_of(Axis(2)) {
                return Err(format!("invalid encoded length {enc_len}").to_owned());
            }
            if enc_len == 0 {
                return Ok(String::new());
            }

            // Permute [batch, dim, time] to [batch, time, dim].
            let encoder_output = encoder_output.permuted_axes(IxDyn(&[0, 2, 1])).to_owned();
            let enc_len = enc_len as usize;
            let encodings = encoder_output.slice(ndarray::s![0, .., ..]).to_owned();

            let state_shape = &dec
                .inputs()
                .iter()
                .find(|input| input.name() == "input_states_1")
                .ok_or("missing decoder input input_states_1")?
                .dtype()
                .tensor_shape()
                .ok_or("no shape for decoder states")?;
            if state_shape.len() != 3 {
                return Err("decoder state input must have rank 3".to_owned());
            }
            let batch = state_shape[0];
            let hidden = state_shape[2];
            // ONNX exports may mark the sequence/state axis dynamic (-1).
            // The engine always supplies the required single-state axis below.
            if batch <= 0
                || (state_shape[1] != 1 && state_shape[1] != -1)
                || hidden <= 0
                || hidden > 1_000_000
            {
                return Err(format!("invalid decoder state shape {state_shape:?}"));
            }

            let mut state1 = Array3::<f32>::zeros((batch as usize, 1, hidden as usize));
            let mut state2 = Array3::<f32>::zeros((batch as usize, 1, hidden as usize));
            let mut tokens = Vec::new();
            let mut time = 0usize;
            let mut emitted = 0usize;

            while time < enc_len {
                let target_token = tokens.last().copied().unwrap_or(blank_idx);
                let step = encodings.slice(ndarray::s![time, ..]).to_owned().into_dyn();
                let step = step.insert_axis(Axis(0)).insert_axis(Axis(2));
                let targets = Array2::from_shape_vec((1, 1), vec![target_token])
                    .map_err(|e| e.to_string())?;
                let target_length = Array1::from_vec(vec![1i32]);

                let dec_out = dec
                    .run(ort::inputs![
                        "encoder_outputs" => TensorRef::from_array_view(step.view()).map_err(|e| e.to_string())?,
                        "targets" => TensorRef::from_array_view(targets.view()).map_err(|e| e.to_string())?,
                        "target_length" => TensorRef::from_array_view(target_length.view()).map_err(|e| e.to_string())?,
                        "input_states_1" => TensorRef::from_array_view(state1.view()).map_err(|e| e.to_string())?,
                        "input_states_2" => TensorRef::from_array_view(state2.view()).map_err(|e| e.to_string())?,
                    ])
                    .map_err(|e| format!("decoder step {time}: {e}"))?;

                let logits: ArrayD<f32> = dec_out["outputs"]
                    .try_extract_array::<f32>()
                    .map_err(|e| e.to_string())?
                    .to_owned();
                let next1: ArrayD<f32> = dec_out["output_states_1"]
                    .try_extract_array::<f32>()
                    .map_err(|e| e.to_string())?
                    .to_owned();
                let next2: ArrayD<f32> = dec_out["output_states_2"]
                    .try_extract_array::<f32>()
                    .map_err(|e| e.to_string())?
                    .to_owned();

                let flat = logits.as_slice().ok_or("logits array is not contiguous")?;
                let visible = vocab_size.min(flat.len());
                if visible == 0 {
                    return Err("decoder returned no logits".to_owned());
                }
                let token = flat[..visible]
                    .iter()
                    .enumerate()
                    .max_by(|(_, left), (_, right)| left.total_cmp(right))
                    .map(|(id, _)| id as i32)
                    .unwrap_or(blank_idx);

                if token != blank_idx {
                    state1 = next1.into_dimensionality().map_err(|e| e.to_string())?;
                    state2 = next2.into_dimensionality().map_err(|e| e.to_string())?;
                    tokens.push(token);
                    emitted += 1;
                }

                if token == blank_idx || emitted >= MAX_TOKENS_PER_STEP {
                    time += 1;
                    emitted = 0;
                }
            }

            let text = tokens
                .iter()
                .filter_map(|&id| self.vocab.get(id as usize))
                .cloned()
                .collect::<String>()
                .trim()
                .to_owned();
            eprintln!(
                "[parakeet-stt] inference completed in {:.3}s ({} encoder steps, {} tokens)",
                start.elapsed().as_secs_f64(),
                enc_len,
                tokens.len()
            );
            Ok(text)
        })();

        self.preprocessor = Some(pp);
        self.encoder = Some(enc);
        self.decoder_joint = Some(dec);
        result
    }
}
