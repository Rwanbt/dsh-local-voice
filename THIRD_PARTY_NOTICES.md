# Third-party notices

## Gradium Phonon / ptts

The bundled `bin/<platform>-<arch>/ptts[.exe]` files are unmodified Phonon 0.7.1 commands from:

https://github.com/gradium-ai/xn-ptts/releases/tag/v0.7.1

Archive SHA-256: `4e65eb2028f85565b69d7a7e6d88eef32a38b28d77860d2c75427e33163f4bbf`.

The runtime is dual licensed MIT OR Apache-2.0. Its license texts are included in every platform directory and in the legacy `bin/ptts-LICENSE-*` files.

Phonon model weights and voices are separate artifacts. Phonon 40m multilingual is CC BY-NC 4.0. No weights are distributed here.

## Microsoft ONNX Runtime

Most Parakeet sidecars statically link the ONNX Runtime distribution supplied by `ort-sys`. The Intel macOS sidecar instead loads `bin/darwin-x64/libonnxruntime.1.23.2.dylib`, extracted unmodified from the official Python wheel:

https://pypi.org/project/onnxruntime/1.23.2/

Wheel SHA-256: `218295a8acae83905f6f1aed8cacb8e3eb3bd7513a13fe4ba3b2664a19fc4a6b`.

ONNX Runtime is MIT licensed; its license is included as `bin/darwin-x64/LICENSE-ONNXRUNTIME`.

## Unifia Parakeet engine

The Rust inference engine and ONNX Runtime ABI guard are adapted from:

https://github.com/Rwanbt/Unifia

The adapted portions are MIT licensed; the full attribution and license are in `native/parakeet-stt/NOTICE` and source headers.

## NVIDIA Parakeet

Parakeet TDT 0.6B v3 model weights are separate NVIDIA artifacts under CC-BY-4.0. No weights are distributed here. The pinned installer metadata originates from the Unifia voice model registry.

## DeepSeek Harness

This bundle composes the installed `@deepseek-ai/dsh-experimental-speech-to-text` service and uses documented DSH slots and WebServer routes. DSH packages retain their own licenses.
