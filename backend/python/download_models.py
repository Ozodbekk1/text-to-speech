"""Download local neural Sound FX model weights (Voiceone FX / AudioLDM-S-Full-v2).

Usage:
  python download_models.py
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from huggingface_hub import snapshot_download


def download_audioldm(models_dir: Path) -> dict:
    target = models_dir / "audioldm-s-full-v2"
    target.mkdir(parents=True, exist_ok=True)
    snapshot_download(
        repo_id="cvssp/audioldm-s-full-v2",
        local_dir=str(target),
        ignore_patterns=["*.h5", "*.msgpack", "*.ot", "*.tflite"],
    )
    return {
        "model": "audioldm-s-full-v2",
        "repoId": "cvssp/audioldm-s-full-v2",
        "ok": True,
        "localDir": str(target),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Download local SFX model weights.")
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print a single JSON summary line to stdout.",
    )
    args = parser.parse_args()

    backend_dir = Path(__file__).resolve().parent.parent
    models_dir = backend_dir / "models"
    models_dir.mkdir(parents=True, exist_ok=True)

    print("[download_models] Downloading cvssp/audioldm-s-full-v2 ...", file=sys.stderr, flush=True)
    res = download_audioldm(models_dir)

    if args.json:
        print(json.dumps({"results": [res]}, ensure_ascii=False), flush=True)
    else:
        print(f"[download_models] {res['model']}: OK", flush=True)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
