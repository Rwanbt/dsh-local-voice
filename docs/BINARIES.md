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
| `win32-arm64` | `aarch64-pc-windows-msvc` | Built successfully by the optional GitHub Actions job and committed as [dsh-parakeet-stt.exe](../bin/win32-arm64/dsh-parakeet-stt.exe) | No official Phonon 0.7.1 Windows ARM64 archive exists |
| `darwin-x64` | `x86_64-apple-darwin` | Blocked by the pinned `ort-sys` distribution; no binary committed | Downloaded, verified, and committed as [ptts](../bin/darwin-x64/ptts) |
| `darwin-arm64` | `aarch64-apple-darwin` | Workflow target; requires the Apple Silicon runner | Downloaded, verified, and committed as [ptts](../bin/darwin-arm64/ptts) |

## Parakeet build

The source of truth is [native/parakeet-stt/Cargo.toml](../native/parakeet-stt/Cargo.toml). It pins:

- `ort = "=2.0.0-rc.15"`;
- `default-features = false`;
- `std`, `ndarray`, `download-binaries`, `tls-rustls`, `copy-dylibs`, and `api-23`;
- no `tls-native` feature;
- static ONNX Runtime linking through `ort-sys` (`cargo:rustc-link-lib=static=onnxruntime`).

The Linux x64 executable was rebuilt from the current source with:

```bash
cargo test --locked --manifest-path native/parakeet-stt/Cargo.toml
cargo build --release --locked --manifest-path native/parakeet-stt/Cargo.toml
install -m 0755 \
  native/parakeet-stt/target/release/dsh-parakeet-stt \
  bin/linux-x64/dsh-parakeet-stt
```

Results:

- `cargo test`: exit 0; 9 passed, 0 failed.
- Release build: exit 0.
- `ldd`: no `libonnxruntime` dependency; only the normal ELF host runtime libraries are listed.
- No-argument smoke test: exit 1, zero stdout bytes, and `[parakeet-stt] missing --model-dir <dir>` on stderr.
- Size: 24,832,376 bytes.
- SHA-256: `be335e5a9227c68dc89327165729053268a481ea26df651464438fad83ce0fbe`.
- Real-model French transcription revalidated with ONNX Runtime 1.31.0.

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

[.github/workflows/voice-binaries.yml](../.github/workflows/voice-binaries.yml) runs on manual dispatch and pushes to `main` that change the workflow, the native sidecar, or the Phonon fetch script. It does not create a GitHub release.

The validation job:

1. checks the required `ort` pin/features and rejects `tls-native`;
2. checks the Node script syntax;
3. downloads and verifies all five official Phonon archives;
4. smoke-tests the Linux Phonon CLI;
5. runs Rust formatting and native tests;
6. uploads `phonon-0.7.1` containing the five CLIs and their licenses.

The Parakeet matrix uses native runners:

| Rust target | Runner | Job policy |
| --- | --- | --- |
| `x86_64-unknown-linux-gnu` | `ubuntu-24.04` | Required |
| `aarch64-unknown-linux-gnu` | `ubuntu-24.04-arm` | Required |
| `x86_64-pc-windows-msvc` | `windows-2022` | Required |
| `aarch64-pc-windows-msvc` | `windows-11-arm` | Optional (`continue-on-error`) |
| `x86_64-apple-darwin` | `macos-15-intel` | Optional known blocker (`continue-on-error`) |
| `aarch64-apple-darwin` | `macos-15` | Required |

Each attempted build uses `cargo build --release --locked --target ...`, copies the executable to `bin/<platform>-<arch>/`, checks that it is nonempty, prints its SHA-256, checks Linux/macOS dynamic dependencies for an unintended `onnxruntime` dependency, runs the no-argument protocol smoke test, and uploads `dsh-parakeet-stt-<rust-target>`.

No workflow run or release was created while preparing this change because pushing and release creation were prohibited. The workflow passed `actionlint` 1.7.12 locally.

## Exact blockers and unverified targets

### Intel macOS Parakeet

`ort-sys` 2.0.0-rc.15 downloads ONNX Runtime 1.31.0 from a fixed distribution table. That table contains `aarch64-apple-darwin` but no `x86_64-apple-darwin` entry. The pinned manifest uses `download-binaries` and does not supply a custom `ORT_LIB_PATH`, so the Intel macOS target has no static runtime to link. The workflow reports this exact condition and intentionally does not upload a corrupt or placeholder binary.

A future build would require either an upstream `ort-sys` distribution for `x86_64-apple-darwin` or a separately built, verified static ONNX Runtime supplied through `ORT_LIB_PATH`.

### Windows ARM64 Parakeet

The pinned `ort-sys` table does contain an `aarch64-pc-windows-msvc` ONNX Runtime distribution. However, its Windows binaries are built with DirectML and require the ARM64 DirectML/DX12 import libraries. The target is therefore optional until the `windows-11-arm` runner and SDK linkage are verified. Phonon 0.7.1 does not publish a Windows ARM64 CLI archive, so no Phonon binary is fabricated for that platform.

### Other cross-built Parakeet targets

Linux ARM64, Windows x64, Windows ARM64, and macOS ARM64 have suitable pinned ONNX Runtime distributions. The workflow builds them on matching native runners. Linux ARM64 and both Windows architectures are already committed from successful workflow artifacts. macOS ARM64 requires the `MACOSX_DEPLOYMENT_TARGET=13.4` setting because ONNX Runtime 1.31.0 emits objects targeting macOS 13.4. Missing target directories contain no placeholder files.
