# Parakeet STT sidecar build

Build date: 2026-11-28 (Europe/Paris)

## Outcome

The release executable was built and packaged successfully at:

```
/mnt/stockage/App/dsh-local-voice/bin/parakeet-stt/dsh-parakeet-stt
```

No model weights were downloaded, copied, or bundled. The executable expects the four model files supplied by the caller in `--model-dir`:

- `nemo128.onnx`
- `encoder-model.int8.onnx`
- `decoder_joint-model.int8.onnx`
- `vocab.txt`

## Toolchain and target

- `rustc 1.95.0 (59807616e 2026-04-14)`
- `cargo 1.95.0 (f2d3ce0bd 2026-03-21)`
- Target: `x86_64-unknown-linux-gnu`
- C compiler: `cc (Ubuntu 15.2.0-16ubuntu1) 15.2.0`
- Linker: GNU ld 2.46
- `ort = "=2.0.0-rc.13"`, `default-features = false`
- `ort` features: `std`, `ndarray`, `download-binaries`, `tls-rustls`, `copy-dylibs`, `api-23`
- `ndarray = 0.17.2`

The `ort` pin, API level, and non-TLS features match Unifia. Per explicit follow-up authorization, `tls-native` was replaced with `tls-rustls` so the build does not require system OpenSSL development files. The downloaded ONNX Runtime reported version `1.28.0`; the ABI guard verifies that it serves the compiled C API level (`api-23`).

## Exact build commands

Run from the sidecar source directory:

```bash
cd /mnt/stockage/App/dsh-local-voice/native/parakeet-stt
export PATH=/home/user/.cargo/bin:$PATH
```

No OpenSSL development package, `OPENSSL_*` override, `CPATH`, or local `.build-deps` directory is needed with `tls-rustls`.

Required verification and release build:

```bash
cargo fmt
cargo test
cargo build --release
```

Packaging:

```bash
install -m 0755 target/release/dsh-parakeet-stt \
  /mnt/stockage/App/dsh-local-voice/bin/parakeet-stt/dsh-parakeet-stt
sha256sum \
  target/release/dsh-parakeet-stt \
  /mnt/stockage/App/dsh-local-voice/bin/parakeet-stt/dsh-parakeet-stt
ldd /mnt/stockage/App/dsh-local-voice/bin/parakeet-stt/dsh-parakeet-stt
```

## Exact results

- `cargo fmt`: exit code **0**.
- `cargo test`: exit code **0**; **9 passed, 0 failed, 0 ignored**. Tests cover canonical PCM16 decoding/normalization, empty audio, container/RIFF size errors, non-mono/non-16 kHz/non-PCM16/float input, malformed and duplicate chunks, metadata chunk padding, the 8 MiB decoded limit, the 120-second limit, and the ONNX Runtime ABI guard. No model files are needed.
- `cargo build --release`: exit code **0**; final rebuild completed in **5.25s** after the decoder-state compatibility fix.
- Packaged binary size: **23,093,392 bytes**.
- Packaged/source SHA-256: `fc6edad953b747fd6b552424465fe725ad14b72d7f7293536fccae1946e45c1c`.
- Real-model smoke test with the pinned Parakeet weights and the Unifia `fr-long-01.wav` fixture returned the expected French transcript in **0.856 s** inference time through the DSH route.
- Argument smoke test: invoking without arguments exited **1**, wrote **0 bytes to stdout**, and wrote `[parakeet-stt] missing --model-dir <dir>` to stderr.

## Shared-library packaging

`readelf -d` and `ldd` show no `libonnxruntime` dependency: ONNX Runtime is statically linked into the executable. The only ELF `NEEDED` entries are normal host runtime libraries:

- `libstdc++.so.6`
- `libgcc_s.so.1`
- `libm.so.6`
- `libc.so.6`
- `ld-linux-x86-64.so.2`

Therefore no sibling shared libraries were required or copied. The `.so` files under `target/release/deps/` are Rust proc-macro build artifacts and are not runtime dependencies. `Cargo.lock` contains `ort`, `ort-sys`, and `rustls`, with no `openssl`, `openssl-sys`, or `native-tls` packages. The earlier local `.build-deps` directory was removed after resolving and verifying its exact absolute path.

## Protocol and limits

Startup:

```bash
dsh-parakeet-stt --model-dir <dir> --threads <n>
```

After all models and vocabulary load, stdout receives exactly:

```json
{"type":"ready","model":"parakeet-tdt-0.6b-v3-int8"}
```

Each stdin line is `{"id":"...","wav":"<base64 canonical WAV>"}`. Each response is one JSON line: `result` with `id`, `text`, `audioSeconds`, and `inferenceSeconds`, or `error` with `id` and `message`. Diagnostics use stderr only. Requests are handled serially against one persistent engine protected by a mutex, and stdout broken pipes terminate the sidecar cleanly.

Accepted WAV is RIFF/WAVE integer PCM (format tag 1), mono, 16 kHz, 16-bit, with a canonical 16-byte `fmt` chunk and consistent byte rate/block alignment. Well-formed metadata chunks are skipped. Empty audio is rejected. Decoded WAV is limited to 8 MiB and 120 seconds inclusive; the JSON request line is bounded to 12 MiB.

## Limitations

- Real-model loading and one French end-to-end transcription were exercised; broad WER, physical microphone capture and Android inference remain unverified.
- Inference uses the ONNX Runtime CPU execution provider, matching the Unifia reference engine.
- The greedy decode loop is adapted from Unifia. The decoder state input may expose a dynamic `-1` axis; the sidecar now accepts that metadata while supplying the required single-state axis.
- The package is built for x86_64 Linux with glibc and the host C++ runtime; it is not a portable musl or cross-architecture binary.
- The engine and ABI guard are adapted from Unifia under MIT. Attribution and the full notice are in `NOTICE` and in the source headers. NVIDIA model weights are separate CC-BY-4.0 artifacts and are not distributed here.
