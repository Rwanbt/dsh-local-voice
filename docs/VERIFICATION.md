# Verification

Verified on 2026-11-28 (Europe/Paris).

## Environment

- DSH `0.2.2-rc.5`, Desktop profile, Linux x86_64.
- Node `v24.21.0`.
- Rust `1.95.0`, Cargo `1.95.0`.
- Parakeet sidecar: `ort = 2.0.0-rc.15`, API 23, ONNX Runtime 1.31.0, `tls-rustls`.
- Phonon CLI `0.7.1`; official archives verified for Linux x64/ARM64, Windows x64 and macOS x64/ARM64.
- Prebuilt Parakeet sidecars committed for Linux x64/ARM64, Windows x64/ARM64 and macOS x64/ARM64. Intel macOS uses a pinned dynamic ONNX Runtime 1.23.2 wheel.
- Final multiplatform workflow run [`46170676855`](https://github.com/Rwanbt/dsh-local-voice/actions/runs/46170676855): all seven jobs succeeded, including the Intel macOS dynamic-runtime smoke test and Windows ARM64.
- `cargo check --locked --features dynamic`: exit 0.

## Executed checks

- `node --check index.js`, `node --check client.js`, `node --check lib/plugin.js`: exit 0.
- `node --test tests/*.test.js`: **31 passed, 0 failed**. Covers binary manifest sizes/hashes/formats, safe ZIP extraction, bounded/atomic model installation, guided setup status, Phonon preparation and voice catalog parsing/listing, selected-voice argument forwarding, WAV validation, subprocess cancellation, persistent Parakeet protocol, client registration/render markup and private Hugging Face token storage.
- `cargo fmt`: exit 0.
- `cargo test --manifest-path native/parakeet-stt/Cargo.toml`: **9 passed, 0 failed**.
- `cargo build --release --manifest-path native/parakeet-stt/Cargo.toml`: exit 0.
- Linux x64 Parakeet binary SHA-256: `903ee5fe9923da5acc24e2bf481c949b1b9323648c878701c4ec483f5d47373b`; the CI-built replacement requires at most GLIBC 2.38 instead of the previous local build's GLIBC 2.43.
- Intel macOS Parakeet binary SHA-256: `b34f59be7ec644af04969289a6504a21eeebecf479755c444004269f961a7773`; CI verified that the sibling ONNX Runtime dylib loads before a missing model is reported.
- `ldd` on the Linux Parakeet binary: only standard host C/C++ runtime libraries; ONNX Runtime is statically linked.
- Bundle installed through Plugin Manager; `include:local-voice` and `include:speech-to-text` are active.
- `GET /api/local-voice/status`: HTTP 200 with platform diagnostics, Parakeet `ready`, and guided setup status.
- `POST /api/local-voice/setup/parakeet`: HTTP 202; idempotent ready state for the installed verified model.
- Real Node installer smoke test into a fresh temporary directory: downloaded, verified, extracted and atomically installed the full pinned Parakeet archive; temporary test directory removed afterward.
- `POST /api/local-voice/setup/phonon`: HTTP 202; progresses to `auth_required` without a Hugging Face token.
- `POST /api/local-voice/prepare`: HTTP 200; real Parakeet weights loaded in about 2.6 s.
- Automatic Parakeet preparation on plugin activation: verified `ready` after reactivation without a manual prepare call.
- Real French fixture transcription through `/api/local-voice/stt`: HTTP 200, expected transcript, 0.856 s inference.
- Final Linux x64 sidecar end-to-end check: Phonon generated a 24 kHz WAV, it was resampled to canonical 16 kHz PCM16, and Parakeet returned the exact English transcript in 0.612 s inference.
- Phonon TTS pipeline with the public `gradium/phonon-31m-en` model: generated a valid 24 kHz mono PCM16 WAV (119,084 bytes) in 0.46 s for 2.48 s of speech.
- Phonon 40m without Hugging Face authentication: stable `model_auth_required` classification (gated model).
- Invalid token submission to `/api/local-voice/hf-token`: HTTP 400 with stable `model_auth_failed`; token cache writes are unit-tested with mode `0600`.
- Invalid WAV and invalid `/speak` requests: HTTP 400 with stable `invalid_audio` / `invalid_request` codes.
- `/api/local-voice/events` returns an SSE `connected` frame and stays open as expected.
- `/plugins/events` advertises `@local/dsh-voice`; its revisioned client bundle returns HTTP 200.
- Real Electron GUI check: the composer has no added voice dock; the latest answer action row contains the speaker and speaker-plus-A controls; the Auto control updates `dsh-local-voice:autoRead:desktop`.
- Android emulation check: the compact action row stays below the answer and does not reduce composer width; `dsh-local-voice:autoRead:mobile` is stored independently from the desktop key.
- Web Audio check: clicking the answer speaker calls `/api/local-voice/speak`, receives HTTP 200, decodes the WAV in a running `AudioContext`, and starts an `AudioBufferSourceNode`.
- Real Phonon catalog check: `ptts --list-voices` returned 103 entries including the default voice and 15 French catalog voices; selecting Noémie by catalog ID produced a valid 24 kHz WAV.
- Language/voice GUI check: French shows 15 voices and selects Noémie; English shows 37 voices and selects Zoey; the TTS request contains the language-compatible voice ID.
- Theme GUI check: comboboxes inherit DSH light/dark `color-scheme`, use a 10 px radius, and render dark text on light backgrounds or light text on dark backgrounds, including native options.

## Not verified

- Phonon 40m synthesis remains blocked until the user accepts the gated model terms and authenticates to Hugging Face; no token was available in the environment.
- Rendered light/dark layout and physical Android microphone/playback remain unverified.
- The current page must be refreshed once to mount the newly installed client module.
