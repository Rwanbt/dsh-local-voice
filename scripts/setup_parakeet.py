#!/usr/bin/env python3
"""Download and verify the pinned Parakeet TDT 0.6B v3 INT8 model.

SPDX-License-Identifier: MIT
Model weights: NVIDIA CC-BY-4.0, distributed separately.
"""
from __future__ import annotations

import argparse
import hashlib
import os
from pathlib import Path
import shutil
import tempfile
import urllib.request
import zipfile

SOURCE = "https://github.com/Kieirra/murmure-model/releases/download/1.0.0/parakeet-tdt-0.6b-v3-int8.zip"
ARCHIVE_SHA256 = "c5d0197e0b98552d8b88c569dbd9715199b68f6d0de17045b96e8541d4f75c03"
ARCHIVE_BYTES = 463_415_355
MAX_UNCOMPRESSED = 3_221_225_472
FILES = {
    "nemo128.onnx": "a9fde1486ebfcc08f328d75ad4610c67835fea58c73ba57e3209a6f6cf019e9f",
    "encoder-model.int8.onnx": "6139d2fa7e1b086097b277c7149725edbab89cc7c7ae64b23c741be4055aff09",
    "decoder_joint-model.int8.onnx": "eea7483ee3d1a30375daedc8ed83e3960c91b098812127a0d99d1c8977667a70",
    "vocab.txt": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d",
}


def digest(path: Path) -> str:
    value = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            value.update(chunk)
    return value.hexdigest()


def download(destination: Path) -> None:
    request = urllib.request.Request(SOURCE, headers={"User-Agent": "dsh-local-voice-setup"})
    with urllib.request.urlopen(request, timeout=60) as response, destination.open("wb") as output:
        total = 0
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > ARCHIVE_BYTES:
                raise RuntimeError("archive exceeds its pinned size")
            output.write(chunk)
            print(f"\r{total / 1_000_000:.1f} / {ARCHIVE_BYTES / 1_000_000:.1f} MB", end="", flush=True)
    print()
    if total != ARCHIVE_BYTES or digest(destination) != ARCHIVE_SHA256:
        raise RuntimeError("archive integrity verification failed")


def extract(archive: Path, staging: Path) -> None:
    selected: dict[str, zipfile.ZipInfo] = {}
    with zipfile.ZipFile(archive) as bundle:
        total = 0
        for member in bundle.infolist():
            if member.is_dir():
                continue
            name = Path(member.filename).name
            if name not in FILES:
                continue
            if name in selected:
                raise RuntimeError(f"duplicate required model member: {name}")
            if member.file_size > MAX_UNCOMPRESSED:
                raise RuntimeError("model member exceeds the uncompressed limit")
            selected[name] = member
            total += member.file_size
        if set(selected) != set(FILES):
            raise RuntimeError(f"missing model members: {sorted(set(FILES) - set(selected))}")
        if total > MAX_UNCOMPRESSED:
            raise RuntimeError("model extraction exceeds the uncompressed limit")
        for name, member in selected.items():
            target = staging / name
            with bundle.open(member) as source, target.open("wb") as output:
                shutil.copyfileobj(source, output, length=1024 * 1024)
            if target.stat().st_size != member.file_size or digest(target) != FILES[name]:
                raise RuntimeError(f"model member integrity verification failed: {name}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path, help="new model directory to create")
    args = parser.parse_args()
    output = args.output.expanduser().resolve()
    if output.exists():
        raise SystemExit(f"refusing to replace existing path: {output}")
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="dsh-parakeet-", dir=output.parent) as temporary:
        root = Path(temporary)
        archive = root / "model.zip"
        staging = root / "model"
        staging.mkdir()
        download(archive)
        extract(archive, staging)
        os.replace(staging, output)
    print(f"Parakeet model installed at {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
