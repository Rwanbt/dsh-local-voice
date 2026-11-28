# Architecture

## Boundaries

```text
Android / browser
  ├─ getUserMedia + AudioWorklet ── mono PCM16 16 kHz, 100 ms frames
  │    └─ MediaRecorder + Web Audio fallback for final-only transcription
  ├─ POST /api/local-voice/stt/stream|chunk|cancel
  ├─ POST /api/local-voice/stt (complete PCM16 mono 16 kHz WAV fallback)
  ├─ POST /api/local-voice/tts (JSON text)
  └─ POST /api/local-voice/speak (sessionId + messageId)
           │ authenticated DSH WebServer routes
           ▼
Host bundle
  ├─ bounded memory-only streaming sessions ── provisional previews
  ├─ DSH speechToText registry ── Parakeet provider ── Rust JSON-lines worker ── ONNX Runtime
  └─ TTS selector
       ├─ phonon ── ptts CLI ── local/HF checkpoint
       ├─ openai ── configured HTTP endpoint
       └─ command ── stdin text / stdout WAV
```

The browser never receives model paths as authority, never submits a prompt from dictation, and never talks to a sidecar port directly. All traffic uses the existing authenticated DSH origin, which DSH Mobile proxies without a second public listener.

## STT contract

`ParakeetProvider` implements DSH's `SpeechProvider`:

- `info`: stable id `parakeet-local`, host-local location and the 25 Parakeet language tags plus `auto`;
- `preparation`: explicit, observable model/executable readiness;
- `transcribe`: validates WAV, sends one correlated request to the persistent worker, and returns final text with measured durations;
- cancellation: rejects the caller immediately, while the serialized native inference is allowed to settle before the next request.

The Rust worker owns the expensive model. It loads once, handles one inference at a time, keeps stdout exclusively for JSON-lines protocol messages, and bounds decoded WAV and request-line sizes.

## Live STT preview

`lib/stt/streaming.js` adds a plugin-local streaming session layer without changing DSH's batch-only `SpeechProvider` contract:

- `POST /stt/stream` validates the language, prepares Parakeet and returns an opaque session id plus PCM16 capabilities;
- `POST /stt/chunk?id=…&seq=…` accepts at most 256 KiB of little-endian PCM16 mono 16 kHz audio, enforces contiguous sequence numbers and returns either `accepted` or a provisional `partial`;
- `POST /stt/cancel` aborts the preview session and releases its buffer; the browser then sends its locally retained complete WAV through `POST /stt` for the authoritative final pass.

At most four sessions exist. Each session is limited by `maxAudioBytes`, `maxDurationSeconds` and 4,096 chunk objects, expires after 45 seconds without a chunk, stores audio only in memory, and is disposed with the plugin. Invalid sequence numbers, malformed PCM, oversized input, cancellation and engine failures close the session rather than accepting ambiguous state.

Parakeet does not expose a streaming encoder cache in the bundled ONNX export. Provisional text therefore comes from re-transcribing the captured prefix at 1, 3, 5 … 13, 23, 33 … seconds. This matches the Murmure/Unifia preview model and is explicitly not native token streaming. The final pass always re-reads the complete recording and replaces the provisional draft range only when that range still contains the exact preview text.

The browser prefers a blob-backed `AudioWorklet` processor. If that API is missing, its module cannot load, or it fails at runtime, the recording layer switches to `ScriptProcessorNode`; both feed the same 63-tap windowed-sinc FIR anti-alias resampler with continuous cross-block history and emit 100 ms PCM16 frames. The resampler drains in bounded sub-blocks so 4,096-sample ScriptProcessor buffers cannot overwrite unread FIR history. When neither PCM capture API exists, `MediaRecorder` remains active and a previewer decodes growing WebM snapshots every 1.5 seconds, resamples them to canonical WAV and calls `POST /stt` for provisional text; the final stop still transcribes the complete recording once. One upload is in flight at a time; later frames remain in a duration-bounded client queue. Stop cancels the preview uploader before stopping capture, so a failed flush cannot leave chunks in flight, then `POST /stt` transcribes the locally retained complete WAV. Provisional text is inserted directly into the composer through the public revision-guarded `inputActions.insertText` API, but only at a collapsed cursor. `DraftPreview` remembers the exact detect-coordinate range and revision returned by `captureInsertion()`. Every later partial and the final text must pass that same CAS guard; any manual edit stops automatic replacement, so the plugin never guesses a new range from clipboard text or risks overwriting identical user text. The final transcript is then offered for explicit insertion. Cancel removes only an unchanged preview range; if cleanup is unsafe it reports the conflict, blocks Retry and keeps the active handle so Cancel can be retried. An explicit **I cleaned the text** action dismisses the unresolved handle after manual cleanup. Non-collapsed selections keep the previous final-only replacement behavior. The activity row displays state and capture mode only, avoiding duplicate transcript text.

Ordinary HTTP chunk requests are deliberate: DSH Mobile already proxies them through its authenticated gateway, while third-party WebSocket upgrade paths require separate administrator approval.

## TTS contract

Every engine returns the same result:

```js
{ bytes, contentType: 'audio/wav', engine, sampleRate }
```

The selector is the only place that knows the configured engine id. Adding an engine means implementing `describe(config)` and `synthesize(config, request, signal)` in `lib/tts/`; no Host route or React component changes.

Phonon is invoked without a shell. Text is an argv value, output goes to a unique temporary WAV, stdout/stderr are bounded, and cancellation terminates the process. The generic command adapter uses stdin/stdout and likewise avoids a shell.

## Answer selection

The assistant-action slot supplies the current `sessionId` and durable `messageId`. `/speak` reads the session through `sessionQuery`, selects only that `assistant/message`, extracts text blocks, removes Markdown/code syntax, applies the configured character cap, and calls the selected TTS engine. It does not reconstruct text from the DOM or send the conversation to another service.

## Automatic read-aloud

Automatic read-aloud is off by default. The preference is browser-local. An authenticated same-origin SSE route publishes only newly committed `assistant/message` events; it does not replay history. The browser filters events to the active composer Session, queues a new answer while TTS status is loading, serializes automatic requests, and discards superseded or cancelled responses. Manual playback remains available for every answer.

## Failure behavior

- Missing executable/model: visible unavailable state, no fallback to a cloud engine.
- Invalid audio/request: bounded 4xx response with a stable code.
- Engine failure: generic 5xx code; raw process output and host paths are not returned to the browser.
- Client disconnect: aborts the route and engine operation where the engine supports it; streaming sessions are destroyed and their buffers released.
- Streaming failure: cancels the host session and retries only the final complete WAV through the existing batch route; no partial hypothesis is inserted as final text.
- Playback denial: the speaker action remains visible and can be retried by a user gesture.
