import base64
import json
import os
import re
import sys
import tempfile
import time
import traceback

import soundfile as sf
import torch
from emotion_engine import apply_emotional_dsp, build_emotion_plan
from kokoro_onnx import Kokoro
from omnivoice import OmniVoice
from omnivoice.models.omnivoice import OmniVoiceGenerationConfig
from text_normalizer import normalize_spoken_text

OMNIVOICE_LANG_MAP = {
    "en": "English",
    "en-us": "English",
    "en-gb": "English",
    "uz": "Uzbek",
    "es": "Spanish",
    "fr": "French",
    "fr-fr": "French",
    "it": "Italian",
    "pt": "Portuguese",
    "pt-br": "Portuguese",
    "hi": "Hindi",
    "ja": "Japanese",
    "zh": "Chinese",
    "cmn": "Chinese",
    "ru": "Russian",
    "de": "German",
    "ar": "Arabic",
    "tr": "Turkish",
    "ko": "Korean",
}

KOKORO_SUPPORTED_LANGS = {
    "en-us",
    "en-gb",
    "es",
    "fr-fr",
    "it",
    "pt-br",
    "hi",
    "ja",
    "cmn",
}

KOKORO_DEFAULT_VOICE_BY_LANG = {
    "en-us": {"female": "af_heart", "male": "am_adam"},
    "en-gb": {"female": "bf_emma", "male": "bm_george"},
    "es": {"female": "ef_dora", "male": "em_alex"},
    "fr-fr": {"female": "ff_siwis", "male": "ff_siwis"},
    "it": {"female": "if_sara", "male": "im_nicola"},
    "pt-br": {"female": "pf_dora", "male": "pm_alex"},
    "hi": {"female": "hf_alpha", "male": "hm_omega"},
    "ja": {"female": "jf_alpha", "male": "jm_kumo"},
    "cmn": {"female": "zf_xiaobei", "male": "zm_yunjian"},
}

VALID_ACCENTS = {
    "american accent",
    "british accent",
    "australian accent",
    "chinese accent",
    "canadian accent",
    "indian accent",
    "korean accent",
    "portuguese accent",
    "russian accent",
    "japanese accent",
}

ACCENT_SHORTHANDS = {
    "american": "american accent",
    "us": "american accent",
    "british": "british accent",
    "uk": "british accent",
    "australian": "australian accent",
    "chinese": "chinese accent",
    "canadian": "canadian accent",
    "indian": "indian accent",
    "korean": "korean accent",
    "portuguese": "portuguese accent",
    "russian": "russian accent",
    "japanese": "japanese accent",
}


def log(msg: str) -> None:
    print(f"[tts_worker] {msg}", file=sys.stderr, flush=True)


def load_omnivoice(base_dir: str):
    local_dir = os.path.join(base_dir, "models", "omnivoice")
    model_source = os.environ.get(
        "OMNIVOICE_MODEL",
        local_dir if os.path.isdir(local_dir) else "k2-fsa/OmniVoice",
    )
    requested_device = os.environ.get("OMNIVOICE_DEVICE")

    if requested_device:
        device = requested_device
    elif torch.cuda.is_available():
        device = "cuda:0"
    else:
        device = "cpu"

    dtype = torch.float16 if device.startswith("cuda") else torch.float32
    is_local = os.path.isdir(model_source)
    log(f"Loading OmniVoice from {model_source} (local={is_local}) on {device}...")
    model = OmniVoice.from_pretrained(
        model_source,
        device_map=device,
        dtype=dtype,
        local_files_only=is_local,
    )
    return model, device


def load_kokoro(base_dir: str):
    model_path = os.environ.get(
        "KOKORO_MODEL_PATH", os.path.join(base_dir, "models", "kokoro-v1.0.onnx")
    )
    voices_path = os.environ.get(
        "KOKORO_VOICES_PATH", os.path.join(base_dir, "models", "voices-v1.0.bin")
    )
    if not (os.path.isfile(model_path) and os.path.isfile(voices_path)):
        log("Kokoro ONNX files not found; Kokoro engine disabled.")
        return None, []
    log(f"Loading Kokoro ONNX from {model_path}...")
    kokoro = Kokoro(model_path, voices_path)
    voices = sorted(list(kokoro.get_voices()))
    # Warm up ONNX runtime graph once at boot so first user request is instant
    try:
        if "af_heart" in voices:
            kokoro.create("Ready.", voice="af_heart", speed=1.0, lang="en-us")
    except Exception:
        pass
    log(f"Kokoro ONNX ready & warmed up ({len(voices)} voices).")
    return kokoro, voices


def resolve_omnivoice_lang(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip()
    if cleaned.lower() == "auto":
        return None
    return OMNIVOICE_LANG_MAP.get(cleaned.lower(), cleaned)


def sanitize_omnivoice_instruct(
    req: dict,
    pitch_override: str | None = None,
    whisper_override: bool = False,
) -> tuple[str | None, str | None]:
    """Build a strictly valid OmniVoice instruct string without ValueError crashes.

    Also extracts any free-form emotion hint (e.g. 'angry', 'laughing', 'sad')
    from user-entered custom instruct text.
    """
    inferred_emo: str | None = None
    gender: str | None = None
    age: str | None = None
    pitch: str | None = None
    style: str | None = "whisper" if whisper_override else None
    accent: str | None = None

    raw_instruct = req.get("instruct")
    if isinstance(raw_instruct, str) and raw_instruct.strip():
        tokens = [t.strip().lower() for t in re.split(r"[,;]+", raw_instruct) if t.strip()]
        joined = " ".join(tokens)

        if re.search(r"\bfemale|woman|girl\b", joined):
            gender = "female"
        elif re.search(r"\bmale|man|boy\b", joined):
            gender = "male"

        for candidate_age in ("child", "teenager", "young adult", "middle-aged", "elderly"):
            if candidate_age in joined:
                age = candidate_age
                break

        for candidate_pitch in (
            "very low pitch",
            "very high pitch",
            "low pitch",
            "moderate pitch",
            "high pitch",
        ):
            if candidate_pitch in joined:
                pitch = candidate_pitch
                break
        if pitch is None:
            if re.search(r"\bdeep|baritone|bass\b", joined):
                pitch = "low pitch"
            elif re.search(r"\bbright|soprano\b", joined):
                pitch = "high pitch"

        if "whisper" in joined or "soft" in joined and "whisper" in joined:
            style = "whisper"

        for acc in VALID_ACCENTS:
            if acc in joined:
                accent = acc
                break
        if accent is None:
            for short_k, full_acc in ACCENT_SHORTHANDS.items():
                if re.search(rf"\b{re.escape(short_k)}\b", joined):
                    accent = full_acc
                    break

        # Free-form emotion keywords inside custom instruct
        for emo_kw, target_emo in (
            ("angry", "angry"),
            ("furious", "angry"),
            ("laugh", "laughing"),
            ("cheerful", "happy"),
            ("happy", "happy"),
            ("cry", "crying"),
            ("tearful", "crying"),
            ("sad", "sad"),
            ("excited", "excited"),
            ("surprised", "surprised"),
            ("whisper", "whisper"),
        ):
            if emo_kw in joined:
                inferred_emo = target_emo
                break
    else:
        g = (req.get("gender") or "").strip().lower()
        if g in ("male", "female"):
            gender = g

        a = (req.get("age") or "").strip().lower()
        if a in ("child", "teenager", "young adult", "middle-aged", "elderly"):
            age = a

        p = (pitch_override or req.get("pitch") or "").strip().lower()
        if p in (
            "very low pitch",
            "low pitch",
            "moderate pitch",
            "high pitch",
            "very high pitch",
        ):
            pitch = p

        st = (req.get("style") or "").strip().lower()
        if whisper_override or st == "whisper":
            style = "whisper"

        acc_raw = (req.get("accent") or "").strip().lower()
        if acc_raw in VALID_ACCENTS:
            accent = acc_raw
        elif acc_raw in ACCENT_SHORTHANDS:
            accent = ACCENT_SHORTHANDS[acc_raw]

    if pitch_override and pitch in (None, "moderate pitch"):
        pitch = pitch_override

    parts = [x for x in (gender, age, pitch, style, accent) if x]
    return (", ".join(parts) if parts else None), inferred_emo


def decode_ref_audio_to_temp(raw_b64: str) -> str:
    ext = ".wav"
    payload = raw_b64.strip()
    match = re.match(r"^data:audio/([a-zA-Z0-9.+-]+);base64,(.*)$", payload, re.DOTALL)
    if match:
        mime_sub = match.group(1).lower()
        payload = match.group(2)
        if "mpeg" in mime_sub or "mp3" in mime_sub:
            ext = ".mp3"
        elif "ogg" in mime_sub:
            ext = ".ogg"
        elif "mp4" in mime_sub or "m4a" in mime_sub:
            ext = ".m4a"
        elif "webm" in mime_sub:
            ext = ".webm"

    audio_bytes = base64.b64decode(payload)
    fd, temp_path = tempfile.mkstemp(prefix="omnivoice_ref_", suffix=ext)
    with os.fdopen(fd, "wb") as f:
        f.write(audio_bytes)
    return temp_path


def main() -> None:
    cpu_threads = max(1, (os.cpu_count() or 4) - 1)
    try:
        torch.set_num_threads(cpu_threads)
    except Exception:
        pass
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    omnivoice_model, device = load_omnivoice(base_dir)
    kokoro_model, kokoro_voices = load_kokoro(base_dir)

    engines = ["omnivoice"] + (["kokoro"] if kokoro_model is not None else [])
    print(
        json.dumps(
            {
                "status": "ready",
                "device": device,
                "engines": engines,
                "voices": kokoro_voices,
            }
        ),
        flush=True,
    )

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue

        req_id = None
        temp_ref_path = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            text = req.get("text", "")
            output_path = req.get("outputPath")
            engine = (req.get("engine") or "omnivoice").lower()

            if not isinstance(text, str) or not text.strip():
                raise ValueError("Field 'text' must be a non-empty string.")
            if not isinstance(output_path, str) or not output_path.strip():
                raise ValueError("Field 'outputPath' must be a non-empty string.")

            os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

            t_start = time.perf_counter()
            speed_mode = (req.get("speedMode") or "standard").strip().lower()
            raw_lang = (req.get("language") or "auto").strip().lower()
            if engine == "kokoro" and raw_lang != "auto" and raw_lang not in KOKORO_SUPPORTED_LANGS:
                log(f"Language '{raw_lang}' is not supported by Kokoro; routing to OmniVoice.")
                engine = "omnivoice"

            # Extract any emotion cue embedded in free-form instruct
            _, instruct_emo = sanitize_omnivoice_instruct(req)
            requested_emotion = req.get("emotion") or instruct_emo or "auto"
            auto_emotion = bool(req.get("autoEmotion", True))
            emotion_intensity = float(
                req.get("emotionIntensity")
                if req.get("emotionIntensity") is not None
                else 0.75
            )

            emo_plan = build_emotion_plan(
                raw_text=text,
                engine=engine,
                requested_emotion=requested_emotion,
                auto_emotion=auto_emotion,
                emotion_intensity=emotion_intensity,
                user_pitch=req.get("pitch"),
                user_style=req.get("style"),
            )

            base_speed = float(req.get("speed") if req.get("speed") is not None else 1.0)
            effective_speed = max(
                0.5, min(2.0, round(base_speed * emo_plan.speed_multiplier, 3))
            )

            if engine == "kokoro":
                if kokoro_model is None:
                    raise RuntimeError("Kokoro ONNX model is not available.")
                lang = "en-us" if raw_lang == "auto" else raw_lang
                req_voice = req.get("voice")
                if (
                    not req_voice
                    or str(req_voice).strip().lower() == "auto"
                    or str(req_voice).strip() not in kokoro_voices
                ):
                    req_gender = (req.get("gender") or "female").strip().lower()
                    gender_key = "male" if req_gender == "male" else "female"
                    voice = KOKORO_DEFAULT_VOICE_BY_LANG.get(lang, {}).get(
                        gender_key, "af_heart"
                    )
                else:
                    voice = str(req_voice).strip()
                spoken_text = normalize_spoken_text(emo_plan.processed_text, lang)
                samples, sample_rate = kokoro_model.create(
                    spoken_text, voice=voice, speed=effective_speed, lang=lang
                )
                samples = apply_emotional_dsp(
                    samples,
                    int(sample_rate),
                    emo_plan.resolved_emotion,
                    emotion_intensity,
                )
                sf.write(output_path, samples, sample_rate)
                sr = int(sample_rate)
            else:
                lang = resolve_omnivoice_lang(req.get("language"))
                spoken_text = (
                    normalize_spoken_text(
                        emo_plan.processed_text, req.get("language") or lang
                    )
                    if lang
                    else emo_plan.processed_text
                )
                gen_kwargs: dict = {"text": spoken_text}
                if lang:
                    gen_kwargs["language"] = lang

                ref_b64 = req.get("refAudioBase64")
                if isinstance(ref_b64, str) and ref_b64.strip():
                    temp_ref_path = decode_ref_audio_to_temp(ref_b64)
                    gen_kwargs["ref_audio"] = temp_ref_path
                    if req.get("refText") and str(req["refText"]).strip():
                        gen_kwargs["ref_text"] = str(req["refText"]).strip()
                else:
                    instruct, _ = sanitize_omnivoice_instruct(
                        req,
                        pitch_override=emo_plan.pitch_override,
                        whisper_override=emo_plan.whisper_override,
                    )
                    if instruct:
                        gen_kwargs["instruct"] = instruct

                gen_kwargs["speed"] = effective_speed

                if req.get("numStep") is not None:
                    steps = int(req["numStep"])
                elif device == "cpu":
                    if speed_mode == "turbo":
                        steps = 8
                    elif speed_mode == "fast":
                        steps = 12
                    else:
                        steps = int(os.environ.get("OMNIVOICE_CPU_STEPS", "16"))
                else:
                    steps = 32

                gen_kwargs["generation_config"] = OmniVoiceGenerationConfig(
                    num_step=steps,
                    guidance_scale=emo_plan.guidance_scale,
                    class_temperature=emo_plan.class_temperature,
                    position_temperature=emo_plan.position_temperature,
                )

                with torch.inference_mode():
                    audio_output = omnivoice_model.generate(**gen_kwargs)

                audio_array = audio_output[0]
                if hasattr(audio_array, "cpu"):
                    audio_array = audio_array.cpu().numpy()
                audio_array = apply_emotional_dsp(
                    audio_array,
                    24000,
                    emo_plan.resolved_emotion,
                    emotion_intensity,
                )
                sf.write(output_path, audio_array, 24000)
                sr = 24000

            generation_ms = max(1, int((time.perf_counter() - t_start) * 1000))
            print(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": True,
                        "outputPath": output_path,
                        "sampleRate": sr,
                        "generationMs": generation_ms,
                        "resolvedEmotion": emo_plan.resolved_emotion,
                        "autoDetectedEmotion": emo_plan.auto_detected,
                        "appliedTags": emo_plan.applied_tags,
                    }
                ),
                flush=True,
            )
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            print(
                json.dumps({"id": req_id, "ok": False, "error": str(exc)}),
                flush=True,
            )
        finally:
            if temp_ref_path and os.path.exists(temp_ref_path):
                try:
                    os.remove(temp_ref_path)
                except OSError:
                    pass


if __name__ == "__main__":
    main()
