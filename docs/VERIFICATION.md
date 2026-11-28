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
- Repository CI runs JavaScript syntax checks, 64 Node tests, package dry-run validation, Rust formatting, and 9 native tests on Node 22 and Ubuntu 24.04.
- `cargo check --locked --features dynamic`: exit 0.

## Executed checks

- `node --check index.js`, `node --check client.js`, `node --check lib/plugin.js`, `node --check lib/stt/streaming.js`, `node --check lib/wav.js`, `node --check lib/http.js`: exit 0.
- `node --test tests/*.test.js`: **64 passed, 0 failed** after the streaming STT change. Covers binary manifest sizes/hashes/formats, safe ZIP extraction, bounded/atomic model installation, guided setup status, Phonon preparation and voice catalog parsing/listing, selected-voice argument forwarding, WAV validation/encoding, subprocess cancellation, persistent Parakeet protocol, client registration/render markup, private Hugging Face token storage, PCM worklet FIR resampling/flush at 48 and 44.1 kHz, identical 128/4096-sample block output, runtime worklet-to-ScriptProcessor recovery, wake-lock disposal race, ScriptProcessor fallback, MediaRecorder provisional WAV previews and cancellation, high-frequency anti-alias attenuation, capture byte/duration limits, ordered uploader chunks, late-session cancellation, `AbortSignal` compatibility, streaming sequence/size/duration/chunk-count limits, provisional previews, direct draft insertion/replacement/cancel, strict revision-guarded ranges, no relocation after manual edits, identical-text conflict safety, unchanged-partial revision checks, non-collapsed selection behavior, cleanup failure, explicit cleanup acknowledgement and Retry blocking, batch final transport, idle expiry and abort cleanup.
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
- Live HTTP streaming check with the real French fixture `fr-long-01.wav`: 60 sequential 100 ms PCM16 chunks over the running DSH origin; provisional transcripts arrived after 1, 3 and 5 seconds of audio, `POST /stt/cancel` returned HTTP 200, and `POST /stt` with the complete WAV returned the expected final French transcript in 0.728 s inference. The first partial arrived at 0.997 s wall time.
- `GET /api/local-voice/status`: HTTP 200 advertises `streaming: { available: true, protocol: "pcm16-http", encoding: "pcm16le", sampleRate: 16000, partials: true, finalPass: true, finalTransport: "complete-wav" }`.
- `/plugins/events` advertised composer-preview client revision `52b61130cf9d`; the served artifact was HTTP 200 and contained the strict revision-guarded `DraftPreview`, cleanup acknowledgement, selection guidance, bounded FIR resampler and Android capture fallbacks.
- PCM worklet unit checks: 48,000 input samples at 48 kHz and 44,100 input samples at 44.1 kHz produce exactly 16,000 samples at 16 kHz; a non-constant 440 Hz signal survives resampling, a 12 kHz component is attenuated below 0.2 RMS, and a partial frame is flushed with its exact remainder length.
- Uploader unit checks: PCM queued before session open is sent in order with contiguous sequence numbers, partial callbacks are forwarded, a late-open session is cancelled after user cancellation, network failure cancels the host session, and the fallback `linkedSignal` works without `AbortSignal.any`.
- Capture-limit unit check: the effective duration is the minimum of `maxDurationSeconds` and `(maxAudioBytes - 44) / 32000`, preventing a local final WAV from exceeding the batch route limit.

## Not verified

- Physical Android microphone/playback, WebView `AudioWorklet`/`ScriptProcessorNode` support, screen-lock behavior and codec behavior remain device checks. Android emulation verifies layout/preferences only.
- The live preview has been verified through real HTTP inference and client artifact/unit checks, but no physical microphone utterance was captured in this environment.
- The current page must be refreshed once if the client HMR receiver has not already reloaded the new artifact.
- The physical Android microphone/playback path remains unverified; the WebView fallback chain is covered by unit tests and client-artifact checks only.
