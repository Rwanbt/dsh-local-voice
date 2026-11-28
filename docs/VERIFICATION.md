# Verification

Verified on 2026-11-28 (Europe/Paris).

## Environment

- DSH `0.2.2-rc.5`, Desktop profile, Linux x86_64.
- Node `v24.21.0`.
- Rust `1.95.0`, Cargo `1.95.0`.
- Parakeet sidecar: `ort = 2.0.0-rc.13`, API 23, ONNX Runtime 1.28.0, `tls-rustls`.
- Phonon CLI `0.7.1`, official Linux archive SHA-256 verified.

## Executed checks

- `node --check index.js`, `node --check client.js`, `node --check lib/plugin.js`: exit 0.
- `node --test tests/*.test.js`: **9 passed, 0 failed**. Covers WAV validation, Markdown cleanup, bounded subprocess cancellation, command TTS, persistent Parakeet worker protocol, client slot registration, server-rendered component markup and private Hugging Face token storage.
- `cargo fmt`: exit 0.
- `cargo test --manifest-path native/parakeet-stt/Cargo.toml`: **9 passed, 0 failed**.
- `cargo build --release --manifest-path native/parakeet-stt/Cargo.toml`: exit 0.
- Packaged Parakeet binary SHA-256: `fc6edad953b747fd6b552424465fe725ad14b72d7f7293536fccae1946e45c1c`.
- `ldd` on the Parakeet binary: only standard host C/C++ runtime libraries; ONNX Runtime is statically linked.
- Bundle installed through Plugin Manager; `include:local-voice` and `include:speech-to-text` are active.
- `GET /api/local-voice/status`: HTTP 200 with Parakeet `ready` and Phonon engine installed.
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
