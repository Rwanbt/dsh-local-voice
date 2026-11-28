# Verification

Verified on 2026-11-28 (Europe/Paris).

## Environment

- DSH `0.2.2-rc.5`, Desktop profile, Linux x86_64.
- Node `v24.21.0`.
- Rust `1.95.0`, Cargo `1.95.0`.
- Parakeet sidecar: `ort = 2.0.0-rc.15`, API 23, ONNX Runtime 1.31.0, `tls-rustls`.
- Phonon CLI `0.7.1`; official archives verified for Linux x64/ARM64, Windows x64 and macOS x64/ARM64.
- Prebuilt Parakeet sidecars committed for Linux x64/ARM64, Windows x64/ARM64 and macOS ARM64. Intel macOS uses a pinned dynamic ONNX Runtime 1.23.2 wheel; its release build succeeded on CI, and the packaging check was corrected locally after the run.
- `cargo check --locked --features dynamic`: exit 0.

## Executed checks

- `node --check index.js`, `node --check client.js`, `node --check lib/plugin.js`: exit 0.
- `node --test tests/*.test.js`: **29 passed, 0 failed**. Covers binary manifest sizes/hashes/formats, safe ZIP extraction, bounded/atomic model installation, guided setup status, Phonon preparation, WAV validation, subprocess cancellation, persistent Parakeet protocol, client registration/render markup and private Hugging Face token storage.
- `cargo fmt`: exit 0.
- `cargo test --manifest-path native/parakeet-stt/Cargo.toml`: **9 passed, 0 failed**.
- `cargo build --release --manifest-path native/parakeet-stt/Cargo.toml`: exit 0.
- Linux x64 Parakeet binary SHA-256: `39da759d650c27af2af478c71b9aedd2da9f1e990a4a2d2f7baf4c87ba3336a1`.
- `ldd` on the Parakeet binary: only standard host C/C++ runtime libraries; ONNX Runtime is statically linked.
- Bundle installed through Plugin Manager; `include:local-voice` and `include:speech-to-text` are active.
- `GET /api/local-voice/status`: HTTP 200 with platform diagnostics, Parakeet `ready`, and guided setup status.
- `POST /api/local-voice/setup/parakeet`: HTTP 202; idempotent ready state for the installed verified model.
- Real Node installer smoke test into a fresh temporary directory: downloaded, verified, extracted and atomically installed the full pinned Parakeet archive; temporary test directory removed afterward.
- `POST /api/local-voice/setup/phonon`: HTTP 202; progresses to `auth_required` without a Hugging Face token.
- `POST /api/local-voice/prepare`: HTTP 200; real Parakeet weights loaded in about 2.6 s.
- Automatic Parakeet preparation on plugin activation: verified `ready` after reactivation without a manual prepare call.
- Real French fixture transcription through `/api/local-voice/stt`: HTTP 200, expected transcript, 0.856 s inference.
- Phonon TTS pipeline with the public `gradium/phonon-31m-en` model: generated a valid 24 kHz mono PCM16 WAV (119,084 bytes) in 0.46 s for 2.48 s of speech.
- Phonon 40m without Hugging Face authentication: stable `model_auth_required` classification (gated model).
- Invalid token submission to `/api/local-voice/hf-token`: HTTP 400 with stable `model_auth_failed`; token cache writes are unit-tested with mode `0600`.
- Invalid WAV and invalid `/speak` requests: HTTP 400 with stable `invalid_audio` / `invalid_request` codes.
- `/api/local-voice/events` returns an SSE `connected` frame and stays open as expected.
- `/plugins/events` advertises `@local/dsh-voice`; its revisioned client bundle returns HTTP 200.

## Not verified

- Phonon 40m synthesis remains blocked until the user accepts the gated model terms and authenticates to Hugging Face; no token was available in the environment.
- The authenticated GUI was not browser-controlled; rendered light/dark layout, console output and physical Android microphone/playback remain unverified.
- The current page must be refreshed once to mount the newly installed client module.
