# DSH Local Voice

Local voice for DeepSeek Harness: **Parakeet TDT 0.6B v3** for speech-to-text and interchangeable local/OpenAI-compatible TTS engines, with **Phonon 40m multilingual** as the default.

The bundle adds:

- a microphone control beside the composer with live PCM16 transcription previews inserted directly into the draft and replaced by the final transcript at Stop, never submitted automatically;
- two compact actions under the latest finalized assistant answer: a speaker to read it and a speaker with an **A** badge to toggle automatic read-aloud;
- automatic read-aloud settings stored independently for desktop and mobile devices;
- separate recognition and synthesis language preferences;
- a configuration/test/model-loading panel in **Plugins → Local voice**;
- authenticated same-origin audio routes that work through DSH Mobile on Android.

## Install

Download the source archive from the [latest release](https://github.com/Rwanbt/dsh-local-voice/releases/latest), extract it, then add the `dsh-local-voice` folder through **Plugins → Add plugin**. The directory can be anywhere; no build step is required.

Alternatively, clone the public repository:

```bash
git clone https://github.com/Rwanbt/dsh-local-voice.git
```

Then select the resulting `dsh-local-voice` folder in DSH.

The bundle composes DSH's experimental speech service with the local Parakeet provider. Disable the official **Voice Input** bundle if it is enabled: both provide a composer microphone and register the same speech service.

Prebuilt binaries are selected automatically for the host OS and architecture. No Rust toolchain, Python installation or manual executable configuration is required for supported packages.

## Quick start

1. Open **Plugins → Local voice**.
2. Click **Install Parakeet model**; the pinned model is downloaded and verified automatically.
3. Accept the [Phonon 40m multilingual terms](https://huggingface.co/gradium/phonon-40m-multilingual), paste your Hugging Face token, and click **Verify and save token**.
4. Click **Prepare Phonon**, then use **Test speech** to hear the result.
5. Click **Test speech recognition**, allow the microphone, and speak for three seconds.

The setup panel shows progress and actionable errors for each step. Parakeet loads automatically on later DSH starts.

## Real-time speech to text

Click the microphone and speak. With a collapsed cursor, the provisional transcript is inserted directly into the composer and grows in place as new hypotheses arrive. The microphone row only shows recording state and capture mode, not a duplicate copy of the text. Audio is captured as mono PCM16 and resampled to 16 kHz in 100 ms frames, then uploaded in ordered batches to the authenticated DSH host. The preferred capture path uses `AudioWorklet`; Android WebViews without it use the deprecated but widely available `ScriptProcessorNode` with the same FIR resampler. The first provisional transcript is requested after one second, then every two seconds up to 15 seconds and every ten seconds thereafter. Press **Stop** to replace the provisional text with the final transcription of the complete recording. Cancel removes the provisional text only while its revision-guarded range is unchanged. If you have a non-collapsed selection, the live preview waits for Stop, which replaces that selection with the final transcript.

Parakeet is a batch model: these live hypotheses are periodic re-transcriptions of the captured prefix, the same preview approach used by Murmure and Unifia's Parakeet dictation, not native token-by-token streaming. Any manual edit changes the draft revision and stops live replacement rather than risking an overwrite; the final transcript is then offered for insertion at the current cursor. If the provisional text can no longer be removed safely, Retry stays blocked until you edit or remove it manually and click **I cleaned the text**. If neither `AudioWorklet` nor `ScriptProcessorNode` is available, the plugin keeps `MediaRecorder` and requests provisional full-prefix WAV transcriptions every 1.5 seconds, while retaining the same complete-recording final pass. If the streaming connection fails, it sends the locally retained complete WAV through the existing batch route. In both cases, final transcription still works.

The stream is memory-only and bounded by the configured duration and byte limits. Stop and cancel abort it immediately, an in-flight disconnect aborts it, inactive sessions expire after 45 seconds, and plugin unload disposes every session. It uses ordinary same-origin HTTP requests, so DSH Mobile does not need an additional WebSocket allowlist entry.

## Playback controls

Under the latest finalized answer, the speaker icon reads that answer. The adjacent speaker icon with a small **A** toggles automatic read-aloud for the current device. These controls stay out of the composer, leaving the full prompt area available on Android. Manual and automatic playback always use the browser/device where the control was activated; the PC never receives mobile audio and vice versa.

In **Plugins → Local voice**, the **Voice** selector shows only voices matching the selected synthesis language. Changing language automatically selects a compatible voice, and the selection is saved per device for manual and automatic playback. Selectors use DSH theme colors, rounded borders and readable options in both light and dark themes.

## If voice does not work

1. Refresh DSH once after installing or updating the plugin.
2. Open **Plugins → Local voice** and confirm Parakeet shows **Ready**.
3. Click **Test speech recognition**, allow the browser microphone permission, and speak for three seconds.
4. If the test reports no speech, check the selected system microphone and browser permission. On Android, use the paired DSH Mobile HTTPS page rather than a plain HTTP address.
5. If Phonon fails, confirm the model terms were accepted and the token field shows a successful verification. The first model download can take several minutes.

The settings panel exposes the detected platform, executable path, model directory, setup phase and last STT error so failures can be diagnosed without reading logs. During recording, the expanded microphone row also displays the active capture mode (`AudioWorklet`, WebView-compatible PCM or MediaRecorder previews).

## Models

No model weights are bundled.

### Parakeet

The sidecar expects a directory containing:

```text
nemo128.onnx
encoder-model.int8.onnx
decoder_joint-model.int8.onnx
vocab.txt
```

The default model directory is `%LOCALAPPDATA%/dsh-local-voice/models/parakeet` on Windows, `~/Library/Caches/dsh-local-voice/models/parakeet` on macOS, and `$XDG_CACHE_HOME/dsh-local-voice/models/parakeet` (or `~/.cache/...`) on Linux. When the four files are present, DSH loads Parakeet automatically at plugin startup. A pinned, hash-verifying installer is included:

```bash
python3 scripts/setup_parakeet.py --output /path/to/parakeet-model
```

The archive and extracted files are verified against the registry used by Unifia. The model is NVIDIA **CC-BY-4.0**.

### Phonon 40m multilingual

The bundled `ptts` binary is version 0.7.1. Accept the model terms on [Hugging Face](https://huggingface.co/gradium/phonon-40m-multilingual), then authenticate for the same OS user. You can paste the token into the password field in **Plugins → Local voice**; DSH verifies it and stores it locally with mode `0600`. If you prefer the terminal, run the included hidden-input helper:

```bash
python3 scripts/login_huggingface.py
```

It verifies the token and stores it in the standard Hugging Face cache with mode `0600`. Alternatively, make `HF_TOKEN` available to the DSH process. The first synthesis downloads and caches the model.

For an offline installation, download the checkpoint separately and set `ttsModel` to its absolute directory. `ttsQuant: q8` selects quantized CPU weights.

Phonon 40m multilingual supports English, French, German, Spanish and Portuguese. Its weights are **CC BY-NC 4.0**; this plugin does not change those terms.

## Configuration

The bundle patch contains the defaults. Override them in the `local-voice` row:

| Field | Default | Purpose |
|---|---|---|
| `parakeetExecutable` | bundled Linux binary | Parakeet sidecar path |
| `parakeetModelDirectory` | `~/.cache/dsh-local-voice/models/parakeet` | Extracted model directory |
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
| `maxAudioBytes` | `4194304` | Maximum uploaded WAV |
| `maxDurationSeconds` | `60` | Maximum dictation duration |
| `maxTextCharacters` | `4096` | Maximum spoken answer length |
| `synthesisTimeoutMs` | `600000` | Engine operation deadline |

### Interchangeable TTS engines

- **`phonon`** — invokes the local `ptts` CLI and returns mono 24 kHz WAV.
- **`openai`** — sends JSON to an OpenAI-compatible speech endpoint and expects WAV bytes. The endpoint is operator-configured; do not embed credentials in its URL.
- **`command`** — runs a custom executable, writes UTF-8 text to stdin, and reads WAV from stdout. No shell is involved.

The UI and assistant-message action do not change when the engine changes. STT providers use DSH's `speechToText.register()` contract, so another recognizer can be added without touching the composer.

## Android

Open the authenticated DSH Mobile page on the phone and use the same microphone/speaker controls. DSH Mobile already permits microphone capture on its proxied GUI and `blob:` media playback. Audio is generated on the DSH host and streamed to the phone; model weights are not uploaded.

A secure context is required for `getUserMedia`. Use the paired DSH Mobile HTTPS/LAN route, not a bare remote HTTP page. The live preview uses `AudioWorklet`, then `ScriptProcessorNode`, then provisional `MediaRecorder` snapshots when the WebView lacks both PCM APIs. Physical Android playback, microphone permission, screen lock, `AudioWorklet` support and codec behavior remain device checks.

## Privacy and security

- Audio and text are sent only to the authenticated DSH host routes under `/api/local-voice/`.
- The configured local engines perform inference on the host. An `openai` endpoint is an explicit operator choice and may send text to that endpoint.
- Routes require DSH authentication, bound request sizes, validate canonical PCM16 mono 16 kHz WAV, and never start an Agent turn.
- Temporary Phonon output files are unique and removed after synthesis.
- No credentials or model weights are stored in this repository.

## Development

```bash
node --check index.js
node --check client.js
node --test tests/*.test.js

export PATH=/home/user/.cargo/bin:$PATH
cargo test --manifest-path native/parakeet-stt/Cargo.toml
cargo build --release --manifest-path native/parakeet-stt/Cargo.toml
```

See [architecture](docs/ARCHITECTURE.md), [verification](docs/VERIFICATION.md), [sidecar build evidence](native/parakeet-stt/BUILD.md), and [third-party notices](THIRD_PARTY_NOTICES.md).
