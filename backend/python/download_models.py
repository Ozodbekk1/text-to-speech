import argparse
import json
import os
import sys
from pathlib import Path

from huggingface_hub import snapshot_download
from huggingface_hub.errors import GatedRepoError, HfHubHTTPError


def read_env_token(backend_dir: Path) -> str | None:
    for key in ("HF_TOKEN", "HUGGING_FACE_HUB_TOKEN"):
        val = os.environ.get(key)
        if val and val.strip():
            return val.strip()

    env_path = backend_dir / ".env"
    if env_path.is_file():
        for raw in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            if k.strip() in ("HF_TOKEN", "HUGGING_FACE_HUB_TOKEN"):
                cleaned = v.strip().strip('"').strip("'")
                if cleaned:
                    return cleaned
    return None


def download_audioldm(models_dir: Path, token: str | None = None) -> dict:
    target = models_dir / "audioldm-s-full-v2"
    target.mkdir(parents=True, exist_ok=True)
    snapshot_download(
        repo_id="cvssp/audioldm-s-full-v2",
        local_dir=str(target),
        token=token or None,
        ignore_patterns=["*.bin", "*.ckpt", "*.msgpack", "*.h5"],
    )
    return {
        "model": "audioldm-s-full-v2",
        "repoId": "cvssp/audioldm-s-full-v2",
        "ok": True,
        "localDir": str(target),
    }


def download_stable_audio(models_dir: Path, token: str | None = None) -> dict:
    target = models_dir / "stable-audio-open-small"
    target.mkdir(parents=True, exist_ok=True)
    try:
        snapshot_download(
            repo_id="stabilityai/stable-audio-open-small",
            local_dir=str(target),
            token=token or None,
            allow_patterns=[
                "model.safetensors",
                "model_config.json",
                "README.md",
                "LICENSE",
            ],
        )
        # Also ensure T5-base conditioner tokenizer/encoder is cached locally for offline-ready inference
        t5_target = models_dir / "t5-base"
        if not (t5_target / "config.json").is_file():
            t5_target.mkdir(parents=True, exist_ok=True)
            snapshot_download(
                repo_id="google-t5/t5-base",
                local_dir=str(t5_target),
                token=token or None,
                allow_patterns=[
                    "config.json",
                    "spiece.model",
                    "tokenizer.json",
                    "tokenizer_config.json",
                    "special_tokens_map.json",
                    "model.safetensors",
                ],
            )
        return {
            "model": "stable-audio-open-small",
            "repoId": "stabilityai/stable-audio-open-small",
            "ok": True,
            "localDir": str(target),
        }
    except GatedRepoError as exc:
        return {
            "model": "stable-audio-open-small",
            "repoId": "stabilityai/stable-audio-open-small",
            "ok": False,
            "gated": True,
            "error": (
                "Hugging Face gated repository access required: accept the license at "
                "https://huggingface.co/stabilityai/stable-audio-open-small and provide HF_TOKEN."
            ),
            "details": str(exc),
        }
    except HfHubHTTPError as exc:
        return {
            "model": "stable-audio-open-small",
            "repoId": "stabilityai/stable-audio-open-small",
            "ok": False,
            "gated": exc.response is not None and exc.response.status_code in (401, 403),
            "error": str(exc),
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Download local SFX/Music neural models.")
    parser.add_argument(
        "--model",
        choices=["all", "audioldm", "stable-audio"],
        default="all",
    )
    parser.add_argument("--token", default=None, help="Optional Hugging Face access token")
    parser.add_argument("--json", action="store_true", help="Emit machine-readable JSON")
    args = parser.parse_args()

    backend_dir = Path(__file__).resolve().parent.parent
    models_dir = backend_dir / "models"
    models_dir.mkdir(parents=True, exist_ok=True)

    token = (args.token or "").strip() or read_env_token(backend_dir)
    results = []

    if args.model in ("all", "audioldm"):
        if not args.json:
            print("[download_models] Downloading cvssp/audioldm-s-full-v2 ...", file=sys.stderr)
        results.append(download_audioldm(models_dir, token=token))

    if args.model in ("all", "stable-audio"):
        if not args.json:
            print(
                "[download_models] Downloading stabilityai/stable-audio-open-small ...",
                file=sys.stderr,
            )
        results.append(download_stable_audio(models_dir, token=token))

    if args.json:
        print(json.dumps({"results": results}, ensure_ascii=False))
    else:
        for r in results:
            status = "OK" if r.get("ok") else f"SKIPPED/FAILED ({r.get('error')})"
            print(f"[download_models] {r['repoId']}: {status}")

    if args.model == "stable-audio" and not all(r.get("ok") for r in results):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
