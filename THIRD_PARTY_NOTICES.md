# Third-party notices

## Gradium Phonon / ptts

The bundled `bin/ptts` is the unmodified Linux x86_64 Phonon 0.7.1 command from:

https://github.com/gradium-ai/xn-ptts/releases/tag/v0.7.1

Archive SHA-256: `4e65eb2028f85565b69d7a7e6d88eef32a38b28d77860d2c75427e33163f4bbf`.

The runtime is dual licensed MIT OR Apache-2.0. Its license texts are included as `bin/ptts-LICENSE-MIT` and `bin/ptts-LICENSE-APACHE`.

Phonon model weights and voices are separate artifacts. Phonon 40m multilingual is CC BY-NC 4.0. No weights are distributed here.

## Unifia Parakeet engine

The Rust inference engine and ONNX Runtime ABI guard are adapted from:

https://github.com/Rwanbt/Unifia

The adapted portions are MIT licensed; the full attribution and license are in `native/parakeet-stt/NOTICE` and source headers.

## NVIDIA Parakeet

Parakeet TDT 0.6B v3 model weights are separate NVIDIA artifacts under CC-BY-4.0. No weights are distributed here. The pinned installer metadata originates from the Unifia voice model registry.

## DeepSeek Harness

This bundle composes the installed `@deepseek-ai/dsh-experimental-speech-to-text` service and uses documented DSH slots and WebServer routes. DSH packages retain their own licenses.
