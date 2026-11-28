# Changelog

All notable changes to DSH Local Voice are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project aims to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.6] - 2026-11-28

### Added

- Live speech-to-text previews inserted directly into the composer while recording.
- Strict revision-guarded replacement of provisional text by the final transcript.
- Android-compatible capture fallbacks: `AudioWorklet`, `ScriptProcessorNode`, then provisional `MediaRecorder` snapshots.
- Bounded, memory-only PCM streaming sessions with contiguous sequence validation and automatic cleanup.
- A 63-tap windowed-sinc FIR anti-alias resampler shared by the PCM capture paths.
- Capture-mode diagnostics and explicit recovery when provisional text cannot be removed safely.
- Reproducible Node and Rust CI checks.

### Changed

- Stop now always runs the authoritative final transcription over the complete locally retained WAV.
- The microphone row shows recording state and capture mode only; transcript text stays in the composer.
- Manual draft edits stop live replacement instead of risking overwrites.
- Non-collapsed selections retain final-only replacement behavior.

### Fixed

- Android WebViews without `AudioWorklet` no longer lose the live preview.
- ScriptProcessor input blocks can no longer overwrite unread FIR history.
- Worklet runtime failures switch to the ScriptProcessor fallback.
- Wake locks requested during disposal are released correctly.
- PCM WAV encoding respects the exact 8 MiB total-size limit.
- Streaming cancellation aborts pending requests and prevents late partial results from reaching the UI.

## [0.2.5] - 2026-11-28

### Fixed

- Voice choices are filtered by the selected synthesis language.
- Changing language automatically selects a compatible voice.
- Manual, automatic, and test speech use the language-compatible voice.
- Comboboxes inherit the DSH light/dark theme and keep option text readable.

[0.2.6]: https://github.com/Rwanbt/dsh-local-voice/releases/tag/v0.2.6
[0.2.5]: https://github.com/Rwanbt/dsh-local-voice/releases/tag/v0.2.5
