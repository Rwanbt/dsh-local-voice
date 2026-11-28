#!/usr/bin/env python3
"""Store a Hugging Face access token for the current OS user without echoing it.

SPDX-License-Identifier: MIT
The token is written only to the standard Hugging Face cache with mode 0600.
"""
from __future__ import annotations

import argparse
import getpass
import json
import os
from pathlib import Path
import urllib.error
import urllib.request


def token_path() -> Path:
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache")
    return cache / "huggingface" / "token"


def verify(token: str) -> str:
    request = urllib.request.Request(
        "https://huggingface.co/api/whoami-v2",
        headers={"Authorization": f"Bearer {token}", "User-Agent": "dsh-local-voice-login"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        value = json.load(response)
    name = value.get("name") or value.get("fullname") or "unknown"
    return str(name)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true", help="verify an existing cached token without prompting")
    args = parser.parse_args()
    destination = token_path()
    if args.verify_only:
        try:
            token = destination.read_text(encoding="utf-8").strip()
        except OSError:
            raise SystemExit("No cached Hugging Face token found.")
    else:
        if not destination.parent.exists():
            print(f"Accept the Phonon 40m terms first: https://huggingface.co/gradium/phonon-40m-multilingual")
        token = getpass.getpass("Hugging Face access token (input hidden): ").strip()
    if not token:
        raise SystemExit("No token provided.")
    try:
        name = verify(token)
    except urllib.error.HTTPError as error:
        raise SystemExit(f"Token verification failed (HTTP {error.code}).")
    except (urllib.error.URLError, TimeoutError) as error:
        raise SystemExit(f"Token verification failed: {error.reason if hasattr(error, 'reason') else error}")
    if not args.verify_only:
        destination.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        temporary = destination.with_name(f".{destination.name}.{os.getpid()}.tmp")
        temporary.write_text(token + "\n", encoding="utf-8")
        temporary.chmod(0o600)
        os.replace(temporary, destination)
        destination.chmod(0o600)
    print(f"Hugging Face token verified for {name}; cached at {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
