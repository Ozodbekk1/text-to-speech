"""Dedicated Sound Effects, Foley, Ambient & Music Generation Worker.

Runs inside `.venv-audio` and exposes a JSON-over-stdin/stdout line protocol
supporting two neural text-to-audio engines:
  1. `audioldm`     -> `cvssp/audioldm-s-full-v2` (Diffusers `AudioLDMPipeline`, 16 kHz mono)
  2. `stable_audio` -> `stabilityai/stable-audio-open-small` (`stable-audio-tools`, 44.1 kHz stereo)
"""

from __future__ import annotations

import gc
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


_IPC_STDOUT = sys.stdout
sys.stdout = sys.stderr


def emit_ipc(payload: dict[str, Any]) -> None:
    print(json.dumps(payload), file=_IPC_STDOUT, flush=True)


def log(msg: str) -> None:
    print(f"[sfx_worker] {msg}", file=sys.stderr, flush=True)


# Lightweight Uzbek/Russian -> English acoustic keyword enhancer so prompts in Uzbek or Russian
# still produce rich, accurate sound effects & music on CLAP / T5-conditioned audio models.
_MULTILINGUAL_SFX_TERMS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\byomg'ir|yomgir|дожд\w*\b", re.I), "rain falling"),
    (re.compile(r"\bmomaqaldiroq|chaqmoq|гром\w*|гроз\w*\b", re.I), "distant thunder rumble"),
    (re.compile(r"\bshamol|шамол|ветер|ветр\w*\b", re.I), "wind blowing"),
    (re.compile(r"\bdengiz|to'lqin|tolqin|море|волн\w*|океан\w*\b", re.I), "ocean waves crashing on shore"),
    (re.compile(r"\bo'rmon|ormon|лес\w*\b", re.I), "peaceful forest ambience"),
    (re.compile(r"\bqush\w*|птиц\w*\b", re.I), "birds chirping"),
    (re.compile(r"\bolov|gulxan|костер|костёр|огонь\b", re.I), "warm crackling campfire"),
    (re.compile(r"\bsuv|daryo|soy|вода|река|ручей\b", re.I), "flowing water stream"),
    (re.compile(r"\bqadam\w*|шаг\w*\b", re.I), "footsteps walking"),
    (re.compile(r"\beshik\w*|двер\w*\b", re.I), "wooden door creaking and closing"),
    (re.compile(r"\bmashina|avtomobil|motor|машин\w*|двигател\w*\b", re.I), "car engine roaring"),
    (re.compile(r"\bportlash|взрыв\w*\b", re.I), "cinematic deep explosion boom"),
    (re.compile(r"\bqarsak\w*|olqish\w*|аплодисмент\w*\b", re.I), "crowd applause cheering"),
    (re.compile(r"\bkulgi|смех\b", re.I), "people laughing"),
    (re.compile(r"\bgitara|гитар\w*\b", re.I), "acoustic guitar melody"),
    (re.compile(r"\bpianino|royal|пианино|фортепиано\b", re.I), "expressive piano solo"),
    (re.compile(r"\bbaraban\w*|барабан\w*|ударн\w*\b", re.I), "punchy drum beat loop"),
    (re.compile(r"\bskripka|скрипк\w*\b", re.I), "emotional violin strings"),
    (re.compile(r"\btexno|техно\b", re.I), "upbeat 128 BPM techno synth loop"),
    (re.compile(r"\blo-?fi|lofi\b", re.I), "warm chill lofi hip hop beat with vinyl crackle"),
    (re.compile(r"\bkinematik|kino|кинематограф\w*|эпичн\w*\b", re.I), "cinematic orchestral soundtrack"),
    (re.compile(r"\bquvnoq|sho'x|весел\w*|бодр\w*\b", re.I), "upbeat cheerful"),
    (re.compile(r"\bsokin|tinch|спокойн\w*|расслабляющ\w*\b", re.I), "calm relaxing ambient"),
    (re.compile(r"\bqo'rqinchli|ваҳимали|страшн\w*|хоррор\b", re.I), "dark eerie suspense horror ambience"),
    (re.compile(r"\bklaviatura|клавиатур\w*\b", re.I), "mechanical keyboard typing clicks"),
    (re.compile(r"\bsoat\b|\bчасы\b", re.I), "clock ticking steadily"),
    (re.compile(r"\btelefon|qo'ng'iroq|звонок\b", re.I), "phone notification ring"),
    (re.compile(r"\bmushuk|кошк\w*|кот\b", re.I), "cat purring and meowing"),
    (re.compile(r"\bit\s+hur\w*|kuchuk|собак\w*\b", re.I), "dog barking"),
]


def enhance_sfx_prompt(raw_prompt: str) -> tuple[str, bool]:
    """Translate/enrich non-English acoustic keywords while preserving English prompts."""
    prompt = raw_prompt.strip()
    matched_hints: list[str] = []
    for pat, eng in _MULTILINGUAL_SFX_TERMS:
        if pat.search(prompt):
            matched_hints.append(eng)

    if matched_hints:
        # Check if prompt is mostly non-English words or short keywords
        deduped = list(dict.fromkeys(matched_hints))
        combined = f"{', '.join(deduped)}, {prompt}, high quality clear studio audio"
        return combined, True

    return prompt, False


def get_device() -> str:
    req = os.environ.get("SFX_DEVICE")
    if req and req.strip():
        return req.strip()
    return "cuda:0" if torch.cuda.is_available() else "cpu"


def inspect_models_status(base_dir: str) -> dict[str, Any]:
    audioldm_dir = os.path.join(base_dir, "models", "audioldm-s-full-v2")
    audioldm_ready = os.path.isfile(os.path.join(audioldm_dir, "model_index.json"))

    stable_dir = os.path.join(base_dir, "models", "stable-audio-open-small")
    stable_ready = os.path.isfile(os.path.join(stable_dir, "model_config.json")) and (
        os.path.isfile(os.path.join(stable_dir, "model.safetensors"))
        or os.path.isfile(os.path.join(stable_dir, "model.ckpt"))
    )

    engines: list[str] = []
    if audioldm_ready:
        engines.append("audioldm")
    if stable_ready:
        engines.append("stable_audio")

    return {
        "engines": engines,
        "models": [
            {
                "id": "audioldm",
                "name": "AudioLDM-S-Full-v2",
                "repoId": "cvssp/audioldm-s-full-v2",
                "installed": audioldm_ready,
                "gated": False,
                "sampleRate": 16000,
                "channels": 1,
                "minDurationSec": 2.0,
                "maxDurationSec": 15.0,
                "defaultDurationSec": 5.0,
                "description": "Realistic sound effects, foley, nature ambience, and musical textures.",
            },
            {
                "id": "stable_audio",
                "name": "Stable Audio Open Small",
                "repoId": "stabilityai/stable-audio-open-small",
                "installed": stable_ready,
                "gated": True,
                "sampleRate": 44100,
                "channels": 2,
                "minDurationSec": 1.0,
                "maxDurationSec": 11.0,
                "defaultDurationSec": 6.0,
                "description": "44.1 kHz stereo musical loops, drum beats, synths, and crisp studio SFX (up to 11s).",
            },
        ],
    }


class SfxRuntime:
    def __init__(self, base_dir: str, device: str) -> None:
        self.base_dir = base_dir
        self.device = device
        self.audioldm_pipe: Any = None
        self.stable_model: Any = None
        self.stable_config: Optional[dict[str, Any]] = None
        self.keep_both = os.environ.get("SFX_KEEP_BOTH_LOADED") == "true"

    def _free_other(self, target: str) -> None:
        if self.keep_both or self.device.startswith("cuda"):
            return
        if target == "audioldm" and self.stable_model is not None:
            log("Releasing Stable Audio Open Small from CPU RAM to load AudioLDM...")
            self.stable_model = None
            self.stable_config = None
            gc.collect()
        elif target == "stable_audio" and self.audioldm_pipe is not None:
            log("Releasing AudioLDM from CPU RAM to load Stable Audio Open Small...")
            self.audioldm_pipe = None
            gc.collect()

    def ensure_audioldm(self) -> Any:
        if self.audioldm_pipe is not None:
            return self.audioldm_pipe

        self._free_other("audioldm")
        from diffusers import AudioLDMPipeline

        local_dir = os.path.join(self.base_dir, "models", "audioldm-s-full-v2")
        if not os.path.isfile(os.path.join(local_dir, "model_index.json")):
            raise RuntimeError(
                "AudioLDM-S-Full-v2 is not downloaded yet. Run download_models.py --model audioldm."
            )

        dtype = torch.float16 if self.device.startswith("cuda") else torch.float32
        log(f"Loading AudioLDM-S-Full-v2 from {local_dir} on {self.device}...")
        pipe = AudioLDMPipeline.from_pretrained(
            local_dir,
            torch_dtype=dtype,
            local_files_only=True,
        )
        pipe = pipe.to(self.device)
        self.audioldm_pipe = pipe
        log("AudioLDM-S-Full-v2 ready.")
        return pipe

    def ensure_stable_audio(self) -> tuple[Any, dict[str, Any]]:
        if self.stable_model is not None and self.stable_config is not None:
            return self.stable_model, self.stable_config

        self._free_other("stable_audio")
        from safetensors.torch import load_file
        from stable_audio_tools.models import create_model_from_config
        from stable_audio_tools.models.utils import copy_state_dict

        local_dir = os.path.join(self.base_dir, "models", "stable-audio-open-small")
        cfg_path = os.path.join(local_dir, "model_config.json")
        st_path = os.path.join(local_dir, "model.safetensors")
        ckpt_path = os.path.join(local_dir, "model.ckpt")

        if not os.path.isfile(cfg_path) or not (
            os.path.isfile(st_path) or os.path.isfile(ckpt_path)
        ):
            raise RuntimeError(
                "Stable Audio Open Small weights are not installed locally yet. "
                "Provide a Hugging Face token (HF_TOKEN) after accepting the Stability AI license "
                "to download stabilityai/stable-audio-open-small."
            )

        with open(cfg_path, encoding="utf-8") as f:
            model_config = json.load(f)

        # Point T5 conditioner to local models/t5-base if available so offline inference works cleanly
        local_t5 = os.path.join(self.base_dir, "models", "t5-base")
        if os.path.isfile(os.path.join(local_t5, "config.json")):
            cond_configs = (
                model_config.get("model", {})
                .get("conditioning", {})
                .get("configs", [])
            )
            for cond in cond_configs:
                if cond.get("type") == "t5" and "config" in cond:
                    cond["config"]["t5_model_name"] = local_t5

        log(f"Loading Stable Audio Open Small from {local_dir} on {self.device}...")
        model = create_model_from_config(model_config)
        if os.path.isfile(st_path):
            state_dict = load_file(st_path, device="cpu")
        else:
            raw_ckpt = torch.load(ckpt_path, map_location="cpu", weights_only=True)
            state_dict = raw_ckpt.get("state_dict", raw_ckpt)

        copy_state_dict(model, state_dict)
        dtype = torch.float16 if self.device.startswith("cuda") else torch.float32
        model = model.to(self.device).eval().to(dtype)

        self.stable_model = model
        self.stable_config = model_config
        log("Stable Audio Open Small ready.")
        return model, model_config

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
        # Snap duration to 0.5s increments within [2.0, 15.0] so AudioLDM UNet latent height aligns cleanly
        clamped_dur = max(2.0, min(15.0, round(float(duration_sec) * 2.0) / 2.0))

        if steps is not None:
            num_steps = max(5, min(60, int(steps)))
        elif self.device == "cpu":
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

        gen = None
        if seed is not None:
            gen = torch.Generator(device="cpu").manual_seed(int(seed))

        with torch.inference_mode():
            out = pipe(
                prompt=prompt,
                negative_prompt=neg,
                num_inference_steps=num_steps,
                audio_length_in_s=clamped_dur,
                guidance_scale=float(guidance_scale),
                generator=gen,
            )

        audio = np.asarray(out.audios[0], dtype=np.float32)
        peak = float(np.max(np.abs(audio)))
        if peak > 1e-6:
            audio = np.clip(audio / peak * 0.90, -1.0, 1.0)

        sf.write(output_path, audio, 16000)
        return 16000

    def generate_stable_audio(
        self,
        prompt: str,
        output_path: str,
        duration_sec: float = 6.0,
        steps: Optional[int] = None,
        cfg_scale: Optional[float] = None,
        seed: Optional[int] = None,
        speed_mode: str = "standard",
    ) -> int:
        from einops import rearrange
        from stable_audio_tools.inference.generation import generate_diffusion_cond

        model, model_config = self.ensure_stable_audio()
        sample_rate = int(model_config.get("sample_rate", 44100))
        sample_size = int(model_config.get("sample_size", sample_rate * 11))
        max_sec = round(sample_size / float(sample_rate), 2)
        clamped_dur = max(1.0, min(max_sec, float(duration_sec)))

        # Stable Audio Open Small uses adversarial relativistic-contrastive (ARC) pingpong sampler (8 steps, cfg=1.0)
        model_type = model_config.get("model_type", "diffusion_cond")
        is_arc = (
            model.diffusion_objective == "rf_denoiser"
            if hasattr(model, "diffusion_objective")
            else True
        )
        sampler_type = "pingpong" if is_arc else "dpmpp-3m-sde"

        if steps is not None:
            num_steps = max(4, min(50, int(steps)))
        else:
            if sampler_type == "pingpong":
                num_steps = 6 if speed_mode == "turbo" else 8
            else:
                num_steps = 20 if self.device == "cpu" else 50

        effective_cfg = (
            float(cfg_scale)
            if cfg_scale is not None
            else (1.0 if sampler_type == "pingpong" else 6.0)
        )

        conditioning = [
            {
                "prompt": prompt,
                "seconds_start": 0,
                "seconds_total": clamped_dur,
            }
        ]

        gen_kwargs: dict[str, Any] = {
            "model": model,
            "steps": num_steps,
            "cfg_scale": effective_cfg,
            "conditioning": conditioning,
            "sample_size": sample_size,
            "sampler_type": sampler_type,
            "device": self.device,
        }
        if seed is not None:
            gen_kwargs["seed"] = int(seed)
        if not is_arc and model_type == "diffusion_cond":
            gen_kwargs["sigma_min"] = 0.3
            gen_kwargs["sigma_max"] = 500

        with torch.inference_mode():
            output = generate_diffusion_cond(**gen_kwargs)

        output = rearrange(output, "b d n -> d (b n)")
        target_samples = min(output.shape[-1], int(clamped_dur * sample_rate))
        output = output[:, :target_samples].to(torch.float32).cpu().numpy()

        peak = float(np.max(np.abs(output)))
        if peak > 1e-6:
            output = np.clip(output / peak * 0.92, -1.0, 1.0)

        # soundfile expects shape (samples, channels)
        sf.write(output_path, output.T, sample_rate)
        return sample_rate


def main() -> None:
    cpu_threads = max(1, (os.cpu_count() or 4) - 1)
    try:
        torch.set_num_threads(cpu_threads)
    except Exception:
        pass

    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    device = get_device()
    runtime = SfxRuntime(base_dir=base_dir, device=device)

    info = inspect_models_status(base_dir)
    emit_ipc(
        {
            "status": "ready",
            "device": device,
            "engines": info["engines"],
            "models": info["models"],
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
            action = req.get("action") or "generate"

            if action == "status":
                fresh = inspect_models_status(base_dir)
                emit_ipc(
                    {
                        "id": req_id,
                        "ok": True,
                        "device": device,
                        "engines": fresh["engines"],
                        "models": fresh["models"],
                    }
                )
                continue

            prompt_raw = req.get("prompt", "")
            output_path = req.get("outputPath", "")
            engine = (req.get("engine") or "audioldm").strip().lower()

            if not isinstance(prompt_raw, str) or not prompt_raw.strip():
                raise ValueError("Field 'prompt' must be a non-empty string.")
            if not isinstance(output_path, str) or not output_path.strip():
                raise ValueError("Field 'outputPath' must be a non-empty string.")

            os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
            t_start = time.perf_counter()

            enhanced_prompt, was_enhanced = enhance_sfx_prompt(prompt_raw)
            duration_sec = float(req.get("durationSec") or 5.0)
            steps = req.get("steps")
            guidance_scale = req.get("guidanceScale")
            negative_prompt = req.get("negativePrompt")
            seed = req.get("seed")
            speed_mode = (req.get("speedMode") or "standard").strip().lower()

            if engine in ("stable_audio", "stable-audio", "stable-audio-open-small"):
                sr = runtime.generate_stable_audio(
                    prompt=enhanced_prompt,
                    output_path=output_path,
                    duration_sec=duration_sec,
                    steps=int(steps) if steps is not None else None,
                    cfg_scale=float(guidance_scale) if guidance_scale is not None else None,
                    seed=int(seed) if seed is not None else None,
                    speed_mode=speed_mode,
                )
                resolved_engine = "stable_audio"
            elif engine in ("audioldm", "audioldm-s-full-v2"):
                sr = runtime.generate_audioldm(
                    prompt=enhanced_prompt,
                    output_path=output_path,
                    duration_sec=duration_sec,
                    steps=int(steps) if steps is not None else None,
                    guidance_scale=float(guidance_scale) if guidance_scale is not None else 2.5,
                    negative_prompt=negative_prompt,
                    seed=int(seed) if seed is not None else None,
                    speed_mode=speed_mode,
                )
                resolved_engine = "audioldm"
            else:
                raise ValueError(
                    f"Unsupported SFX engine '{engine}'. Expected 'audioldm' or 'stable_audio'."
                )

            generation_ms = max(1, int((time.perf_counter() - t_start) * 1000))
            emit_ipc(
                {
                    "id": req_id,
                    "ok": True,
                    "engine": resolved_engine,
                    "outputPath": output_path,
                    "sampleRate": sr,
                    "generationMs": generation_ms,
                    "enhancedPrompt": enhanced_prompt if was_enhanced else None,
                }
            )
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            emit_ipc({"id": req_id, "ok": False, "error": str(exc)})


if __name__ == "__main__":
    main()
