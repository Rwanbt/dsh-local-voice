# Local model setup

`lib/setup.js` is a dependency-free Node.js setup manager for the Host process. It uses only Node built-ins and the bundle's existing process/platform helpers. It does not start a server, register a DSH service, or require model weights to be bundled with the plugin.

The supported runtime is the bundle's existing Node.js 20+ requirement.

## Host API

Create one manager from the plugin's normalized or raw configuration:

```js
import { createSetupManager } from './lib/setup.js';

const setup = createSetupManager({ config });

const status = await setup.getStatus();
await setup.installParakeet({ signal, onProgress });
const audio = await setup.preparePhonon({ config, signal, onProgress });
```

`setupManager` is also exported as a default-config singleton. A Host that has per-plugin configuration should use `createSetupManager({ config })` instead, so the user's `parakeetModelDirectory` and Phonon settings are bound to that manager.

The DSH Host exposes authenticated `POST /api/local-voice/setup/parakeet`, `POST /api/local-voice/setup/phonon`, and `POST /api/local-voice/setup/cancel` routes. Start routes return HTTP 202 with an `operationId` plus current setup status. Cancel accepts `{ operationId }`, aborts that operation, and lets the setup manager clean temporary files. Status is included in `GET /api/local-voice/status`.

### Constructor options

```js
createSetupManager({
  config = {},
  modelDirectory,          // optional explicit Parakeet destination override
  fetchImpl = globalThis.fetch,
  runProcessImpl = runProcess,
  env = process.env,
  manifest = PARAKEET_MANIFEST,
  downloadTimeoutMs = 30 * 60 * 1000,
});
```

`config` accepts the normal local-voice fields. Setup consumes `parakeetModelDirectory`, `ttsExecutable`, `ttsModel`, `ttsVoiceCatalog`, `ttsQuant`, `ttsLanguage`, `ttsVoice`, `ttsDurationDelta`, `maxAudioBytes`, and `synthesisTimeoutMs`. A partial `config` passed to `preparePhonon` is merged over the constructor configuration.

`modelDirectory` takes precedence over `config.parakeetModelDirectory`. Without either, the destination is:

```text
$XDG_CACHE_HOME/dsh-local-voice/models/parakeet
```

On Linux, when `XDG_CACHE_HOME` is unset or empty, it is `~/.cache/dsh-local-voice/models/parakeet`. Windows uses `%LOCALAPPDATA%/dsh-local-voice/models/parakeet`; macOS uses `~/Library/Caches/dsh-local-voice/models/parakeet`. `defaultParakeetModelDirectory(env)` exports the same resolver. Relative explicit paths are resolved against the Host's working directory.

`fetchImpl`, `runProcessImpl`, `manifest`, and `env` are injection seams for embedders and offline tests. Normal Host integration only needs `{ config }`; changing the manifest changes the trusted download and file hashes.

### `getStatus()`

Resolves to exactly this two-part shape:

```js
{
  parakeet: {
    phase: 'ready' | 'missing' | 'installing' | 'failed',
    progress: 0..1,
    message?: '...',
    error?: 'MODEL_MISSING'
  },
  phonon: {
    phase: 'ready' | 'missing' | 'auth_required' | 'installing' | 'failed',
    progress: 0..1,
    message?: '...',
    error?: 'ENGINE_FAILED'
  }
}
```

`error` is a stable string code, not an `Error` object. Returned objects are snapshots; mutating one does not alter manager state.

The first status check verifies the required Parakeet files and hashes. A `ready` result is cached so frequent Host/UI polling does not repeatedly read the multi-gigabyte model. An explicit `installParakeet()` call revalidates the files and is the recovery path after an external change. Phonon readiness is checked until the first preparation attempt; after an attempt, its result remains visible until another attempt.

### `installParakeet({ signal, onProgress })`

- Verifies an existing destination. A complete, hash-valid model is a successful no-op, making repeated setup requests idempotent.
- Refuses to replace any existing invalid, incomplete, or empty destination. Move or remove that path explicitly before retrying.
- Downloads to a unique temporary directory beside the destination, streams with an exact byte cap, and verifies SHA-256 while downloading.
- Validates the ZIP, extracts only the four required basenames, verifies every extracted file, and atomically renames the staging directory into place.
- Removes the temporary archive and staging tree on success, cancellation, or failure. A failed install never exposes a partial destination.
- Returns the same status snapshot shape as `getStatus()`.

The manager uses a 30-minute absolute download deadline by default. `signal` cancellation rejects with `ABORT_ERR`.

Concurrent calls join the first installation. The first caller's signal owns cancellation; a later caller can observe shared progress but cannot cancel the shared operation. Progress callbacks are observational and exceptions from them do not abort setup.

Install progress events have this shape:

```js
{
  phase: 'installing' | 'ready',
  progress: 0..1,
  message: 'Downloading Parakeet model.',
  downloadedBytes: 123456, // during download
  totalBytes: 463415355
}
```

Download occupies progress `0..0.7`, extraction `0.75..0.95`, file verification `0.96..1`, followed by a final `ready` event.

### `preparePhonon({ config, text, onProgress, signal })`

Runs the configured `ptts` executable without a shell, using the configured model, language, quantization, optional voice, and duration condition. The invocation is equivalent to:

```text
ptts --model <ttsModel> --lang <ttsLanguage> --quant <ttsQuant> --threads 4 \
  [--voice-catalog <ttsVoiceCatalog>] [--voice <ttsVoice>] [--condition duration_delta=<value>] <short sample> -o <temporary>/speech.wav
```

`text` is optional. The default is a short localized setup sentence. Supplied text is trimmed and bounded to 512 Unicode code points. Relative executable and local-model paths are resolved against the Host working directory before the process is started in its temporary directory.

The result is:

```js
{
  bytes: Buffer,            // valid WAV data
  contentType: 'audio/wav',
  engine: 'phonon',
  sampleRate: 24000
}
```

Only PCM16, mono, 24 kHz WAV with a consistent RIFF layout and non-empty data is accepted. Output is bounded by `maxAudioBytes` and an absolute 32 MiB ceiling. Process diagnostics are bounded to 128 KiB, the configured synthesis timeout is honored, and the unique temporary directory is removed on every exit path.

Progress phases are `checking`, `synthesizing`, `verifying`, and `complete`; progress remains within `0..1`.

For `hf://` models, setup recognizes `HF_TOKEN`, `HUGGING_FACE_HUB_TOKEN`, or a non-empty Hugging Face token file at `$XDG_CACHE_HOME/huggingface/token` (or `~/.cache/huggingface/token`). Accepting the model terms and authenticating remain user responsibilities. For a local model, a missing configured path is classified before process execution.

## Pinned Parakeet model

The default manifest repeats the pinned metadata from `scripts/setup_parakeet.py`:

| Property | Value |
|---|---|
| Release archive | `https://github.com/Kieirra/murmure-model/releases/download/1.0.0/parakeet-tdt-0.6b-v3-int8.zip` |
| Archive bytes | `463415355` |
| Archive SHA-256 | `c5d0197e0b98552d8b88c569dbd9715199b68f6d0de17045b96e8541d4f75c03` |
| Maximum total uncompressed bytes | `3221225472` |

Required files:

| File | SHA-256 |
|---|---|
| `nemo128.onnx` | `a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f` |
| `encoder-model.int8.onnx` | `6139d2fa7e1b086097b277c7149725edbab89cc7c7ae64b23c741be4055aff09` |
| `decoder_joint-model.int8.onnx` | `eea7483ee3d1a30375daedc8ed83e3960c91b098812127a0d99d1c8977667a70` |
| `vocab.txt` | `d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d` |

Plan for roughly the compressed archive plus the extracted model to coexist in the temporary directory (about 3.7 GB decimal), then the extracted model at the final destination. The model weights are NVIDIA CC-BY-4.0 and remain a separate download.

## ZIP safety boundaries

`lib/zip.js` parses ZIP local and central records directly and inflates raw DEFLATE data with `node:zlib.inflateRawSync`. It has no npm dependencies. The installer accepts single-disk ZIP32 archives using stored or raw-DEFLATE entries, including data descriptors.

Before writing selected files it validates:

- every archive and mapped output path: no absolute paths, `..`, empty components, backslashes, drive/ADS syntax, control characters, Windows-reserved names, or non-portable trailing dots/spaces;
- duplicate normalized archive names, duplicate required basenames (even in different directories), case-insensitive output collisions, and file/directory target conflicts;
- Unix symbolic links and special files;
- encrypted entries, unsupported compression, multi-disk/ZIP64 sentinels, malformed records, overlapping local entries, and local/central header disagreements;
- archive byte limits, entry count, total declared uncompressed bytes, and actual inflated size;
- CRC-32 for every extracted entry and SHA-256 for the complete archive and each required model file.

Unknown archive members are not extracted. The entire archive is still validated and counted against the uncompressed limit, so an ignored member cannot hide a ZIP bomb.

## Error classification

Installation errors expose a `code` and update `parakeet.phase` to `failed`:

| Code | Meaning |
|---|---|
| `ABORT_ERR` | Caller cancelled the operation. |
| `ARCHIVE_TOO_LARGE` | Content-Length or streamed bytes exceeded the pinned archive size. |
| `ARCHIVE_SIZE_MISMATCH` | Completed download did not have the pinned byte length. |
| `ARCHIVE_HASH_MISMATCH` | Completed download failed pinned SHA-256 verification. |
| `MODEL_HASH_MISMATCH` | An extracted or existing required file failed SHA-256 verification. |
| `MODEL_MISSING` | A required Parakeet file is absent. |
| `MODEL_INVALID` | The model path or a required file is not a regular file/directory. |
| `DESTINATION_EXISTS` | An existing destination is not a valid idempotent installation. |
| `ZIP_PATH_TRAVERSAL` | An archive or output path was unsafe or non-portable. |
| `ZIP_DUPLICATE_ENTRY` | Required or output entries collided. |
| `ZIP_MISSING_ENTRY` | The archive lacked a required model member. |
| `ZIP_TOO_LARGE` | Archive, entry-count, or uncompressed-data limit was exceeded. |
| `ZIP_CORRUPT` | Header, size, inflation, or CRC validation failed. |
| `ZIP_UNSUPPORTED` | Encryption, compression, or archive layout is unsupported. |
| `ZIP_UNSAFE_ENTRY` | A symlink or special file was present. |
| `DOWNLOAD_FAILED` / `DOWNLOAD_TIMEOUT` | Network response or deadline failure. |

Phonon preparation uses the requested classified failures:

| Code | Meaning |
|---|---|
| `MODEL_AUTH_REQUIRED` | Remote model authentication is absent or `ptts` reports gated/401/403 authentication failure. |
| `MODEL_MISSING` | Configured local model is absent or engine diagnostics identify a missing checkpoint/model. |
| `ENGINE_FAILED` | Executable/process failure, missing/invalid/oversized WAV output, or another synthesis failure. |
| `ABORT_ERR` | Caller cancelled preparation. |
| `INVALID_REQUEST` | Unsupported language or invalid sample input. |

The corresponding Phonon status phases are `auth_required`, `missing`, and `failed`. Raw process diagnostics are not placed in the public status object.

## Offline verification

Run the setup suite without downloading weights:

```bash
node --test tests/setup.test.js
```

The tests construct local ZIP fixtures, use in-memory fetch responses, and run local fake `ptts` scripts through Node.js. They cover safe extraction, CRC/size/hash failures, traversal and duplicates, bounded downloads, cancellation, atomic/idempotent installation, temporary cleanup, status shape, configured Phonon arguments, valid WAV output, and classified errors. No test accesses the network or real model weights.
