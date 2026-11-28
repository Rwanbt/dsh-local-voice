# Prebuilt voice binaries

Verified on 2026-11-28 (Europe/Paris).

The preferred layout uses Node's `process.platform` and `process.arch` values:

```text
bin/
  linux-x64/
    dsh-parakeet-stt
    ptts
    LICENSE-APACHE
    LICENSE-MIT
  linux-arm64/
    ptts
    LICENSE-APACHE
    LICENSE-MIT
  win32-x64/
    ptts.exe
    LICENSE-APACHE
    LICENSE-MIT
  darwin-x64/
    ptts
    LICENSE-APACHE
    LICENSE-MIT
  darwin-arm64/
    ptts
    LICENSE-APACHE
    LICENSE-MIT
```

The legacy [Linux Phonon executable](../bin/ptts) and [Linux Parakeet executable](../bin/parakeet-stt/dsh-parakeet-stt) remain in place. The Linux x64 Phonon executable is byte-for-byte identical to the legacy file.

No model weights, checkpoints, voices, README files, or placeholder executables are included.

## Current matrix

| Platform key | Rust target | Parakeet sidecar | Phonon 0.7.1 CLI |
| --- | --- | --- | --- |
| `linux-x64` | `x86_64-unknown-linux-gnu` | Built, tested, and committed as [dsh-parakeet-stt](../bin/linux-x64/dsh-parakeet-stt) | Downloaded, verified, and committed as [ptts](../bin/linux-x64/ptts) |
| `linux-arm64` | `aarch64-unknown-linux-gnu` | Built by GitHub Actions and committed as [dsh-parakeet-stt](../bin/linux-arm64/dsh-parakeet-stt) | Downloaded, verified, and committed as [ptts](../bin/linux-arm64/ptts) |
| `win32-x64` | `x86_64-pc-windows-msvc` | Built by GitHub Actions and committed as [dsh-parakeet-stt.exe](../bin/win32-x64/dsh-parakeet-stt.exe) | Downloaded, verified, and committed as [ptts.exe](../bin/win32-x64/ptts.exe) |
| `win32-arm64` | `aarch64-pc-windows-msvc` | Built successfully by the optional GitHub Actions job and committed as [dsh-parakeet-stt.exe](../bin/win32-arm64/dsh-parakeet-stt.exe) | Uses the verified x64 Phonon CLI through Windows ARM64 x64 emulation |
| `darwin-x64` | `x86_64-apple-darwin` | Built and smoke-tested by GitHub Actions with the `dynamic` Cargo feature and pinned [ONNX Runtime dylib](../bin/darwin-x64/libonnxruntime.1.23.2.dylib); committed as [dsh-parakeet-stt](../bin/darwin-x64/dsh-parakeet-stt) | Downloaded, verified, and committed as [ptts](../bin/darwin-x64/ptts) |
| `darwin-arm64` | `aarch64-apple-darwin` | Built by GitHub Actions and committed as [dsh-parakeet-stt](../bin/darwin-arm64/dsh-parakeet-stt) | Downloaded, verified, and committed as [ptts](../bin/darwin-arm64/ptts) |

## Parakeet build

The source of truth is [native/parakeet-stt/Cargo.toml](../native/parakeet-stt/Cargo.toml). It pins:

- `ort = "=2.0.0-rc.15"`;
- `default-features = false`;
- `std`, `ndarray`, `download-binaries`, `tls-rustls`, `copy-dylibs`, and `api-23`;
- no `tls-native` feature;
- static ONNX Runtime linking through `ort-sys` for Linux and Windows;
- an optional `dynamic` Cargo feature for Intel macOS, which loads a sibling `libonnxruntime.1.23.2.dylib` because `ort-sys` publishes no Intel macOS static distribution.

The Linux x64 executable was built on `ubuntu-24.04` by GitHub Actions and downloaded from the successful [`46170676855`](https://github.com/Rwanbt/dsh-local-voice/actions/runs/46170676855) run. This avoids the GLIBC 2.43 requirement of the original local build.

Results:

- Native tests: exit 0; 9 passed, 0 failed.
- `ldd`: no `libonnxruntime` dependency; only the normal ELF host runtime libraries are listed.
- Highest required GLIBC symbol version: 2.38.
- No-argument smoke test: exit 1, zero stdout bytes, and `[parakeet-stt] missing --model-dir <dir>` on stderr.
- Size: 24,809,768 bytes.
- SHA-256: `903ee5fe9923da5acc24e2bf481c949b1b9323648c878701c4ec483f5d47373b`.
- Real model load revalidated with ONNX Runtime 1.31.0.

The sidecar still requires the four separate model files (`nemo128.onnx`, `encoder-model.int8.onnx`, `decoder_joint-model.int8.onnx`, and `vocab.txt`) in `--model-dir`.

## Phonon fetch and verification

[scripts/fetch-phonon-binaries.mjs](../scripts/fetch-phonon-binaries.mjs) uses only Node.js built-ins. It downloads the official [Phonon 0.7.1 release](https://github.com/gradium-ai/xn-ptts/releases/tag/v0.7.1) `SHA256SUMS`, verifies every selected archive against that file, and extracts only the executable plus `LICENSE-APACHE` and `LICENSE-MIT`.

Run all five available platforms:

```bash
node scripts/fetch-phonon-binaries.mjs
```

Run selected platforms or stage output elsewhere:

```bash
node scripts/fetch-phonon-binaries.mjs linux-x64 darwin-arm64
node scripts/fetch-phonon-binaries.mjs --output /tmp/voice-binaries win32-x64
```

The script:

- rejects malformed, duplicate, or missing checksum entries;
- rejects archive checksum mismatches before extraction;
- accepts only regular files at the three expected archive paths;
- rejects absolute paths, parent traversal, backslashes, symlinks, encrypted ZIP members, and unsupported archive formats;
- validates ZIP CRCs and the executable's ELF, PE/COFF, or Mach-O architecture;
- stages verified files and renames them into the platform directory without deleting neighboring Parakeet files;
- never writes an empty or unverified executable.

The official `SHA256SUMS` file used for this run has SHA-256 `0c060aeafbdf10362c0db68078c6c09926fd8800089397f1a929a12c210b2444`.

### Official archive and executable hashes

| Platform | Official archive | Archive SHA-256 | Executable size | Executable SHA-256 |
| --- | --- | --- | ---: | --- |
| `linux-x64` | `ptts-0.7.1-x86_64-unknown-linux-gnu.tar.gz` | `4e65eb2028f85565b69d7a7e6d88eef32a38b28d77860d2c75427e33163f4bbf` | 30,282,328 | `ce13c258e01e1c2d6a153af786d5fbd5c7b7c5c9075a79353ca404af3edaf8a5` |
| `linux-arm64` | `ptts-0.7.1-aarch64-unknown-linux-gnu.tar.gz` | `721de051ef3fa4d6ed0405f549b8cac596118604f8f63b975313c4debdec76d7` | 27,081,056 | `8ddd6d46dc7001d3a7385c62c95f61a47d67334925c02360076c7708de816b6b` |
| `win32-x64` | `ptts-0.7.1-x86_64-pc-windows-msvc.zip` | `a9f958e97909044af3dd1560c55cfb146f5dca6dd60dc3261ec0a25d24340e26` | 21,501,440 | `1bb9c7287d5c7c8d3eff0bacdba812c2c472bec5cbe4d84409d5305a15316108` |
| `darwin-x64` | `ptts-0.7.1-x86_64-apple-darwin.tar.gz` | `d084dc0d185e1ed17abaa63d011adb6dce209f8f391f8c35ddf6cd11e166b1ea` | 26,289,744 | `2f450e9461e442cf5d53aee577abb9a73f0342f5a08abdf3c67646ee248b9e03` |
| `darwin-arm64` | `ptts-0.7.1-aarch64-apple-darwin.tar.gz` | `8d726ce550d4001ba9c0f18615500bc72e0c1bdf8211cce98d4882242c585635` | 25,131,552 | `a8d2f2e47c3cfeae56caf1b50ba08904797bce7c9ba8bc010502d8d5cccf5432` |

The fetched Linux x64 CLI reports `ptts 0.7.1` with exit 0. Non-Linux executables were format- and architecture-checked but could not be executed on this Linux host.

Phonon is dual licensed under MIT or Apache-2.0. The upstream license texts are retained in every platform directory. Phonon model weights and voices remain separate artifacts; the Phonon 40m multilingual weights are CC BY-NC 4.0.

## GitHub Actions workflow

[.github/workflows/voice-binaries.yml](../.github/workflows/voice-binaries.yml) runs on manual dispatch and pushes to `main` that change the workflow, native sidecar, Phonon fetch script, or Intel macOS runtime fetcher. It does not create a GitHub release. The final verified run is [`46170676855`](https://github.com/Rwanbt/dsh-local-voice/actions/runs/46170676855).

The validation job:

1. checks the required `ort` pin/features and rejects `tls-native`;
2. checks both Node fetch scripts' syntax;
3. downloads and verifies the pinned Intel macOS ONNX Runtime wheel;
4. downloads and verifies all five official Phonon archives;
5. smoke-tests the Linux Phonon CLI;
6. runs Rust formatting, native tests, and `cargo check --features dynamic`;
7. uploads `phonon-0.7.1` containing the five CLIs and their licenses.

The Parakeet matrix uses native runners:

| Rust target | Runner | Job policy |
| --- | --- | --- |
| `x86_64-unknown-linux-gnu` | `ubuntu-24.04` | Required |
| `aarch64-unknown-linux-gnu` | `ubuntu-24.04-arm` | Required |
| `x86_64-pc-windows-msvc` | `windows-2022` | Required |
| `aarch64-pc-windows-msvc` | `windows-11-arm` | Optional (`continue-on-error`) |
| `x86_64-apple-darwin` | `macos-15-intel` | Required; uses `--features dynamic` and the pinned ONNX Runtime wheel |
| `aarch64-apple-darwin` | `macos-15` | Required |

Each attempted build uses `cargo build --release --locked --target ...`, copies the executable to `bin/<platform>-<arch>/`, checks that it is nonempty, prints its SHA-256, checks static targets for an unintended `onnxruntime` dependency, runs the no-argument protocol smoke test, and uploads `dsh-parakeet-stt-<rust-target>`. Intel macOS additionally verifies the sibling dylib/license and proves the dynamic runtime loads before reporting a missing model safely.

## Platform-specific runtime notes

### Intel macOS Parakeet

`ort-sys` 2.0.0-rc.15 has no `x86_64-apple-darwin` static distribution. The `dynamic` feature therefore disables static linking and loads a sibling ONNX Runtime 1.23.2 dylib. [scripts/fetch-onnxruntime-macos-x64.mjs](../scripts/fetch-onnxruntime-macos-x64.mjs) downloads the official Python wheel, verifies its pinned size and SHA-256, and extracts only the dylib and MIT license. The wheel SHA-256 is `218295a8acae83905f6f1aed8cacb8e3eb3bd7513a13fe4ba3b2664a19fc4a6b`; the packaged dylib SHA-256 is `41e7960eccef34f60ca21d091d37bc97d0e70a0b4ce902babf5f795a76e1af74`.

### Windows ARM64 Parakeet

The `aarch64-pc-windows-msvc` sidecar built successfully on the GitHub Actions runner and is committed. Phonon 0.7.1 does not publish a Windows ARM64 CLI archive; the resolver falls back to the verified x64 Phonon executable through Windows ARM64 x64 emulation. Users can still configure an alternate `ttsExecutable` or `ttsEngine`.

### Other cross-built Parakeet targets

Linux ARM64, Windows x64, Windows ARM64, and macOS ARM64 have suitable pinned ONNX Runtime distributions and are committed from successful workflow artifacts. macOS ARM64 requires `MACOSX_DEPLOYMENT_TARGET=13.4` because ONNX Runtime 1.31.0 emits objects targeting macOS 13.4. Intel macOS uses the separately packaged dynamic runtime. No placeholder executables are included.
