# DSH Local Voice

Local voice for **DeepSeek Harness** with **Parakeet TDT 0.6B v3** speech-to-text, live transcription previews, interchangeable TTS engines, and **Phonon 40m multilingual** by default.

[![Release](https://img.shields.io/github/v/release/Rwanbt/dsh-local-voice?style=flat-square)](https://github.com/Rwanbt/dsh-local-voice/releases/latest)
[![CI](https://github.com/Rwanbt/dsh-local-voice/actions/workflows/ci.yml/badge.svg)](https://github.com/Rwanbt/dsh-local-voice/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/Rwanbt/dsh-local-voice?style=flat-square)](LICENSE)

## Features

- **Live STT previews** directly inside the composer, replaced by the final transcript when you press Stop.
- **Android-compatible capture** with `AudioWorklet`, `ScriptProcessorNode`, and `MediaRecorder` fallbacks.
- **Parakeet TDT 0.6B v3** for local multilingual speech recognition.
- **Interchangeable TTS** engines: Phonon, OpenAI-compatible HTTP, or a custom command.
- **Phonon 40m multilingual** with a guided Hugging Face setup and language-matched voice selection.
- Speaker controls beside the latest finalized answer, including device-local automatic read-aloud.
- Authenticated same-origin routes that work through **DSH Mobile** without opening another public port.
- Prebuilt binaries for Linux, Windows, and macOS; no Rust toolchain is required for normal installation.

## Requirements

- DeepSeek Harness with the experimental speech service and plugin support. Verified with DSH `0.2.2-rc.5`.
- Node.js `20+` inside DSH.
- A secure browser context for microphone access (`https://` or `localhost`).
- For Android, the authenticated DSH Mobile page rather than a bare remote HTTP address.

## Install

### From a release archive

1. Download the source archive from the [latest release](https://github.com/Rwanbt/dsh-local-voice/releases/latest).
2. Extract it anywhere on disk.
3. In DSH, open **Plugins → Add plugin** and select the extracted `dsh-local-voice` folder.

No build step is required.

### From Git

```bash
git clone https://github.com/Rwanbt/dsh-local-voice.git
cd dsh-local-voice
```

Then select this folder in **Plugins → Add plugin**.

The bundle registers the local Parakeet provider with DSH's experimental speech service. Disable the official **Voice Input** bundle if it is enabled: both provide a composer microphone and register the same speech service.

After installing or updating, refresh DSH once so the client module is reloaded.

## Quick start

1. Open **Plugins → Local voice**.
2. Click **Install Parakeet model**. The pinned model is downloaded and verified automatically.
3. Accept the [Phonon 40m multilingual terms](https://huggingface.co/gradium/phonon-40m-multilingual).
4. Paste your Hugging Face token and click **Verify and save token**.
5. Click **Prepare Phonon**, then use **Test speech** to hear the result.
6. Click **Test speech recognition**, allow the microphone, and speak for three seconds.

Parakeet loads automatically on later DSH starts. The setup panel shows progress and actionable errors for each step.

## Real-time speech to text

Click the microphone and speak with a collapsed cursor in the composer.

- The provisional transcript appears **directly in the text area** and grows as new hypotheses arrive.
- The first preview is requested after one second, then every two seconds up to 15 seconds and every ten seconds thereafter.
- **Stop** replaces the provisional text with the final transcription of the complete recording.
- **Cancel** removes the provisional text while its revision-guarded range is unchanged.
- Any manual draft edit stops automatic replacement so your text is never overwritten.
- With a non-collapsed selection, live preview waits for Stop, which replaces that selection with the final transcript.

Parakeet is a batch model. The live text comes from periodic re-transcriptions of the captured prefix—the same preview approach used by Murmure and Unifia's Parakeet dictation—not native token-by-token streaming.

### Capture compatibility

| Path | When it is used |
|---|---|
| `AudioWorklet` | Preferred; produces 16 kHz PCM16 in 100 ms frames. |
| `ScriptProcessorNode` | WebViews without a working AudioWorklet; uses the same FIR resampler. |
| `MediaRecorder` | Last resort; requests provisional full-prefix WAV transcriptions every 1.5 seconds. |

The active capture mode is displayed in the microphone row. If provisional text can no longer be removed safely, the plugin explains the conflict and requires an explicit **I cleaned the text** confirmation before allowing another attempt.

### Streaming limits

The preview stream is memory-only and bounded by `maxAudioBytes`, `maxDurationSeconds`, session count, and chunk count. Inactive sessions expire automatically. Stop, Cancel, disconnect, and plugin unload release the session and abort pending requests.

The final transcription always uses the complete locally retained WAV through `POST /api/local-voice/stt`, so a failed preview connection does not prevent final dictation.

## Playback controls

Under the latest finalized answer:

- the **speaker** icon reads that answer aloud;
- the adjacent **speaker + A** icon toggles automatic read-aloud for the current device.

Playback always uses the browser or device where the control was activated. PC audio never plays on mobile, and mobile audio never plays on the PC.

In **Plugins → Local voice**, the **Voice** selector shows only voices matching the selected synthesis language. Changing language automatically selects a compatible voice. Preferences are saved independently for desktop and mobile.

## Android

Open the authenticated DSH Mobile page and use the same microphone and speaker controls.

- Microphone capture and `blob:` media playback are supported by DSH Mobile.
- STT previews use the capture fallback chain described above.
- Audio inference runs on the DSH host; model weights are not uploaded to the phone.
- Use the paired HTTPS/LAN route, not a bare remote HTTP page.

Physical Android microphone, playback, screen-lock, WebView, and codec behavior remain device-specific checks.

## Models

No model weights are bundled with the plugin.

### Parakeet

The sidecar expects these files in `parakeetModelDirectory`:

```text
nemo128.onnx
encoder-model.int8.onnx
decoder_joint-model.int8.onnx
vocab.txt
```

Default model directories:

| Platform | Path |
|---|---|
| Windows | `%LOCALAPPDATA%/dsh-local-voice/models/parakeet` |
| macOS | `~/Library/Caches/dsh-local-voice/models/parakeet` |
| Linux | `$XDG_CACHE_HOME/dsh-local-voice/models/parakeet` or `~/.cache/dsh-local-voice/models/parakeet` |

When all four files are present, DSH loads Parakeet automatically at startup. A pinned, hash-verifying installer is also included:

```bash
python3 scripts/setup_parakeet.py --output /path/to/parakeet-model
```

The archive and extracted files are verified against the registry used by Unifia. The model is NVIDIA **CC-BY-4.0**.

### Phonon 40m multilingual

The bundled `ptts` binary is version `0.7.1`.

1. Accept the [model terms](https://huggingface.co/gradium/phonon-40m-multilingual).
2. Authenticate as the same OS user that runs DSH.
3. Paste the token into **Plugins → Local voice**, or run the hidden-input helper:

```bash
python3 scripts/login_huggingface.py
```

Tokens are verified and stored locally with mode `0600`. You can also provide `HF_TOKEN` to the DSH process. The first synthesis downloads and caches the model.

For offline use, download the checkpoint separately and set `ttsModel` to its absolute directory. `ttsQuant: q8` selects quantized CPU weights.

Phonon 40m multilingual supports English, French, German, Spanish, and Portuguese. Its weights are **CC BY-NC 4.0**; this plugin does not change those terms.

## Configuration

Override defaults in the `local-voice` row of the bundle configuration.

| Field | Default | Purpose |
|---|---|---|
| `parakeetExecutable` | bundled platform binary | Parakeet sidecar path |
| `parakeetModelDirectory` | platform cache directory | Extracted model directory |
| `parakeetThreads` | `4` | CPU inference threads |
| `ttsEngine` | `phonon` | `phonon`, `openai`, or `command` |
| `ttsExecutable` | bundled `ptts` | Phonon CLI path |
| `ttsEndpoint` | empty | OpenAI-compatible `/v1/audio/speech` URL |
| `ttsCommand` | empty | Custom TTS executable |
| `ttsCommandArgs` | `[]` | Custom TTS arguments |
| `ttsModel` | `hf://gradium/phonon-40m-multilingual` | Phonon checkpoint or local directory |
| `ttsQuant` | `q8` | Phonon weight format |
| `ttsLanguage` | `fr` | Default synthesis language |
| `ttsVoice` | `default` | Selected checkpoint/catalog voice, voice ID, or voice file |
| `ttsVoiceCatalog` | `hf://gradium/phonon-voices@da6c9…` | Phonon voice catalog repository or local JSONL catalog |
| `ttsDurationDelta` | `0` | Phonon delivery condition |
| `maxAudioBytes` | `4194304` | Maximum audio bytes per dictation |
| `maxDurationSeconds` | `60` | Maximum dictation duration |
| `maxTextCharacters` | `4096` | Maximum spoken answer length |
| `synthesisTimeoutMs` | `600000` | Engine operation deadline |

### Interchangeable TTS engines

- **`phonon`** — invokes the local `ptts` CLI and returns mono 24 kHz WAV.
- **`openai`** — sends JSON to an OpenAI-compatible speech endpoint and expects WAV bytes. Do not embed credentials in the URL.
- **`command`** — writes UTF-8 text to a custom executable's stdin and reads WAV from stdout. No shell is involved.

STT providers use DSH's `speechToText.register()` contract, so another recognizer can be added without changing the composer.

## Troubleshooting

1. Refresh DSH once after installing or updating the plugin.
2. Confirm Parakeet shows **Ready** in **Plugins → Local voice**.
3. Run **Test speech recognition** and check the browser microphone permission.
4. On Android, use the paired DSH Mobile HTTPS/LAN page.
5. If live preview is unavailable, check the capture mode shown in the microphone row. Final dictation should still work.
6. If Phonon fails, confirm the model terms were accepted and the token was successfully verified. The first model download can take several minutes.

The settings panel exposes the detected platform, executable path, model directory, setup phase, and last STT error.

## Privacy and security

- Audio and transcript text go only to the authenticated DSH host routes under `/api/local-voice/`.
- Local engines perform inference on the host. An `openai` endpoint is an explicit operator choice and may receive text.
- Routes require DSH authentication, enforce request limits, validate canonical PCM16 mono 16 kHz WAV, and never start an Agent turn.
- Streaming sessions are memory-only and disposed on stop, cancellation, disconnect, or plugin unload.
- Temporary Phonon output files are unique and removed after synthesis.
- No credentials or model weights are stored in this repository.

## Development

```bash
pnpm install --frozen-lockfile
pnpm run check
pnpm test
pnpm pack --dry-run

cargo fmt --check --manifest-path native/parakeet-stt/Cargo.toml
cargo test --locked --manifest-path native/parakeet-stt/Cargo.toml
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Setup guide](docs/SETUP.md)
- [Verification evidence](docs/VERIFICATION.md)
- [Prebuilt binaries](docs/BINARIES.md)
- [Parakeet sidecar build](native/parakeet-stt/BUILD.md)
- [Changelog](CHANGELOG.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## License

[MIT](LICENSE). Bundled model and runtime licenses are listed in [Third-party notices](THIRD_PARTY_NOTICES.md).
