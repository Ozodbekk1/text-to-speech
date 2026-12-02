"""Dedicated Sound Effects, Foley & Ambient Generation Worker.

Runs inside `.venv-audio` and exposes a JSON-over-stdin/stdout line protocol
powered by `cvssp/audioldm-s-full-v2` (Diffusers `AudioLDMPipeline`, 16 kHz mono).
"""

from __future__ import annotations

import json
import os
import re
import sys
import time
import traceback
from typing import Any, Optional

import numpy as np
import soundfile as sf
import torch

try:
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

_IPC_STDOUT = sys.stdout
sys.stdout = sys.stderr


def emit_ipc(payload: dict[str, Any]) -> None:
    print(json.dumps(payload), file=_IPC_STDOUT, flush=True)


def log(msg: str) -> None:
    print(f"[sfx_worker] {msg}", file=sys.stderr, flush=True)


_MULTILINGUAL_SFX_TERMS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(?:yomg['ʻ’]?ir|дожд[ьяюе]?|ливень)\b", re.I), "gentle rain falling on leaves"),
    (re.compile(r"\b(?:momaqaldiroq|chaqmoq|гром|гроза)\b", re.I), "distant rolling thunder rumble"),
    (re.compile(r"\b(?:shamol|ветер|ураган)\b", re.I), "blowing wind howling outdoors"),
    (re.compile(r"\b(?:dengiz|to['ʻ’]?lqin|океан|море|волны)\b", re.I), "calm ocean waves crashing on beach"),
    (re.compile(r"\b(?:olov|gulxan|костер|огонь|пламя)\b", re.I), "warm crackling wood campfire"),
    (re.compile(r"\b(?:o['ʻ’]?rmon|qushlar|лес|птицы)\b", re.I), "peaceful forest birds chirping ambience"),
    (re.compile(r"\b(?:qadam|шаги|поступь)\b", re.I), "clear footsteps walking on gravel"),
    (re.compile(r"\b(?:eshik|дверь|стук)\b", re.I), "wooden door creaking and closing"),
    (re.compile(r"\b(?:portlash|взрыв|бомба)\b", re.I), "deep cinematic explosion boom impact"),
    (re.compile(r"\b(?:mashina|dvigatel|машина|двигатель)\b", re.I), "car engine roaring and accelerating"),
    (re.compile(r"\b(?:klaviatura|клавиатура|печатает)\b", re.I), "mechanical keyboard typing clicks"),
    (re.compile(r"\b(?:qahvaxona|kafe|кафе|кофейня)\b", re.I), "cozy coffee shop chatter and espresso machine ambience"),
    (re.compile(r"\b(?:suv|daryo|sharshara|вода|река|водопад)\b", re.I), "flowing river water stream"),
    (re.compile(r"\b(?:shahar|ko['ʻ’]?cha|город|улица|трафик)\b", re.I), "city street traffic ambience"),
    (re.compile(r"\b(?:mushuk|кошка|кот|мяу)\b", re.I), "cat meowing softly"),
    (re.compile(r"\b(?:it|kuchuk|собака|лай)\b", re.I), "dog barking outdoors"),
    (re.compile(r"\b(?:soat|часы|тиканье)\b", re.I), "antique wall clock ticking steadily"),
    (re.compile(r"\b(?:qarsak|аплодисменты|хлопки)\b", re.I), "enthusiastic audience applause clapping"),
    (re.compile(r"\b(?:qo['ʻ’]?ng['ʻ’]?iroq|звонок|колокол)\b", re.I), "clear metallic bell chime ringing"),
]


def enhance_prompt(raw_prompt: str) -> tuple[str, bool]:
    """Translate common Uzbek/Russian sound terms to crisp English acoustic prompts."""
    cleaned = re.sub(r"\s+", " ", (raw_prompt or "").strip())
    if not cleaned:
        return "ambient studio soundscape", False

    matched_phrases: list[str] = []
    for pattern, english_phrase in _MULTILINGUAL_SFX_TERMS:
        if pattern.search(cleaned):
            matched_phrases.append(english_phrase)

    has_non_ascii = any(ord(ch) > 127 for ch in cleaned)
    if matched_phrases:
        deduped = list(dict.fromkeys(matched_phrases))
        if has_non_ascii:
            return f"{', '.join(deduped)}, high quality clean studio audio recording", True
        return f"{', '.join(deduped)}, {cleaned}", True

    return cleaned, False


def detect_device() -> str:
    forced = os.environ.get("SFX_DEVICE", "").strip().lower()
    if forced in ("cpu", "cuda", "cuda:0", "mps"):
        return forced
    if torch.cuda.is_available():
        return "cuda:0"
    if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


def inspect_models_status(base_dir: str) -> dict[str, Any]:
    audioldm_dir = os.path.join(base_dir, "models", "audioldm-s-full-v2")
    audioldm_ready = os.path.isfile(os.path.join(audioldm_dir, "model_index.json"))

    engines: list[str] = ["audioldm"] if audioldm_ready else []

    return {
        "engines": engines,
        "models": [
            {
                "id": "audioldm",
                "name": "Voiceone FX",
                "repoId": "cvssp/audioldm-s-full-v2",
                "installed": audioldm_ready,
                "gated": False,
                "sampleRate": 16000,
                "channels": 1,
                "minDurationSec": 2.0,
                "maxDurationSec": 15.0,
                "defaultDurationSec": 5.0,
                "description": "Realistic sound effects, foley, nature ambience, footsteps, and weather.",
            },
        ],
    }


class SfxRuntime:
    def __init__(self, base_dir: str, device: str):
        self.base_dir = base_dir
        self.device = device
        self.audioldm_pipe: Any = None

    def ensure_audioldm(self) -> Any:
        if self.audioldm_pipe is not None:
            return self.audioldm_pipe

        from diffusers import AudioLDMPipeline

        local_dir = os.path.join(self.base_dir, "models", "audioldm-s-full-v2")
        if not os.path.isfile(os.path.join(local_dir, "model_index.json")):
            raise RuntimeError(
                "Voiceone FX model weights are not installed locally yet. "
                "Run download_models.py first."
            )

        log(f"Loading Voiceone FX from {local_dir} on {self.device}...")
        dtype = torch.float16 if self.device.startswith("cuda") else torch.float32
        pipe = AudioLDMPipeline.from_pretrained(
            local_dir,
            torch_dtype=dtype,
            local_files_only=True,
        )
        pipe = pipe.to(self.device)
        if hasattr(pipe, "set_progress_bar_config"):
            pipe.set_progress_bar_config(disable=True)
        self.audioldm_pipe = pipe
        log("Voiceone FX ready.")
        return pipe

    def generate_audioldm(
        self,
        prompt: str,
        output_path: str,
        duration_sec: float = 5.0,
        steps: Optional[int] = None,
        guidance_scale: float = 2.5,
        negative_prompt: Optional[str] = None,
        seed: Optional[int] = None,
        speed_mode: str = "standard",
    ) -> int:
        pipe = self.ensure_audioldm()
        clamped_dur = max(2.0, min(15.0, float(duration_sec)))
        clamped_dur = round(clamped_dur * 2.0) / 2.0

        if steps is not None:
            num_steps = max(5, min(60, int(steps)))
        else:
            if self.device == "cpu":
                if speed_mode == "turbo":
                    num_steps = 10
                elif speed_mode == "fast":
                    num_steps = 14
                else:
                    num_steps = 18
            else:
                num_steps = 25

        neg = (
            negative_prompt.strip()
            if isinstance(negative_prompt, str) and negative_prompt.strip()
            else "Low quality, average quality, muffled, distorted, noise"
        )

        generator = None
        if seed is not None:
            generator = torch.Generator(device="cpu").manual_seed(int(seed))

        with torch.inference_mode():
            result = pipe(
                prompt=prompt,
                negative_prompt=neg,
                num_inference_steps=num_steps,
                audio_length_in_s=clamped_dur,
                guidance_scale=max(0.5, min(12.0, float(guidance_scale))),
                generator=generator,
            )

        audio = np.asarray(result.audios[0], dtype=np.float32)
        audio = np.nan_to_num(audio, nan=0.0, posinf=1.0, neginf=-1.0)
        peak = float(np.max(np.abs(audio)))
        if peak > 1e-6:
            audio = np.clip(audio / peak * 0.90, -1.0, 1.0)

        sf.write(output_path, audio, 16000)
        return 16000


def main() -> None:
    cpu_threads = max(1, (os.cpu_count() or 4) - 1)
    try:
        torch.set_num_threads(cpu_threads)
    except Exception:
        pass

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    device = detect_device()
    runtime = SfxRuntime(base_dir=base_dir, device=device)

    status = inspect_models_status(base_dir)
    emit_ipc(
        {
            "type": "ready",
            "device": device,
            "engines": status["engines"],
            "models": status["models"],
        }
    )

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue

        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            action = req.get("action", "generate")

            if action == "status":
                st = inspect_models_status(base_dir)
                emit_ipc(
                    {
                        "id": req_id,
                        "ok": True,
                        "device": device,
                        "engines": st["engines"],
                        "models": st["models"],
                    }
                )
                continue

            raw_prompt = str(req.get("prompt", "")).strip()
            output_path = str(req.get("outputPath", "")).strip()
            if not raw_prompt:
                raise ValueError("Prompt must not be empty.")
            if not output_path:
                raise ValueError("outputPath is required.")

            duration_sec = float(req.get("durationSec") or 5.0)
            steps = req.get("steps")
            guidance_scale = req.get("guidanceScale")
            negative_prompt = req.get("negativePrompt")
            seed = req.get("seed")
            speed_mode = str(req.get("speedMode") or "standard").strip().lower()

            enhanced, was_translated = enhance_prompt(raw_prompt)
            t0 = time.perf_counter()

            sr = runtime.generate_audioldm(
                prompt=enhanced,
                output_path=output_path,
                duration_sec=duration_sec,
                steps=int(steps) if steps is not None else None,
                guidance_scale=float(guidance_scale)
                if guidance_scale is not None
                else 2.5,
                negative_prompt=negative_prompt,
                seed=int(seed) if seed is not None else None,
                speed_mode=speed_mode,
            )

            elapsed_ms = int((time.perf_counter() - t0) * 1000)
            emit_ipc(
                {
                    "id": req_id,
                    "ok": True,
                    "engine": "audioldm",
                    "sampleRate": sr,
                    "generationMs": elapsed_ms,
                    "enhancedPrompt": enhanced if was_translated else None,
                }
            )
        except Exception as exc:
            log(f"Request {req_id} failed: {exc}")
            traceback.print_exc(file=sys.stderr)
            emit_ipc(
                {
                    "id": req_id,
                    "ok": False,
                    "error": str(exc),
                }
            )


if __name__ == "__main__":
    main()
