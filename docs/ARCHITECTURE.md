# Architecture

## Boundaries

```text
Android / browser
  ├─ getUserMedia + MediaRecorder + Web Audio resampling
  ├─ POST /api/local-voice/stt (PCM16 mono 16 kHz WAV)
  ├─ POST /api/local-voice/tts (JSON text)
  └─ POST /api/local-voice/speak (sessionId + messageId)
           │ authenticated DSH WebServer routes
           ▼
Host bundle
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
- Client disconnect: aborts the route and engine operation where the engine supports it.
- Playback denial: the speaker action remains visible and can be retried by a user gesture.
