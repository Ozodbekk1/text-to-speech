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
from emotion_engine import (
    apply_emotional_dsp,
    build_emotion_plan,
    parse_emotion_spans,
    stitch_audio_segments,
)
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
        elif "mp4" in mime_sub or "m4a" in mime_sub or "aac" in mime_sub:
            ext = ".m4a"
        elif "webm" in mime_sub:
            ext = ".webm"

    audio_bytes = base64.b64decode(payload)
    fd, temp_path = tempfile.mkstemp(prefix="omnivoice_ref_", suffix=ext)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(audio_bytes)
    except Exception:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise

    # Verify soundfile can read it directly; if not (e.g. .m4a/.mp3/.webm via direct API), transcode to WAV
    try:
        sf.info(temp_path)
        return temp_path
    except Exception:
        wav_fd, wav_path = tempfile.mkstemp(prefix="omnivoice_ref_", suffix=".wav")
        os.close(wav_fd)
        converted = False

        # Fallback 1: PyAV (handles m4a/mp3/webm/aac natively without system ffmpeg)
        try:
            import av  # type: ignore

            container = av.open(temp_path)
            resampler = av.audio.resampler.AudioResampler(
                format="fltp", layout="mono", rate=24000
            )
            chunks = []
            for frame in container.decode(audio=0):
                for resampled in resampler.resample(frame):
                    chunks.append(resampled.to_ndarray().reshape(-1))
            container.close()
            if chunks:
                import numpy as np

                audio_np = np.concatenate(chunks).astype(np.float32)
                sf.write(wav_path, audio_np, 24000)
                converted = True
        except Exception:
            pass

        # Fallback 2: torchaudio
        if not converted:
            try:
                import torchaudio  # type: ignore

                waveform, orig_sr = torchaudio.load(temp_path)
                mono = waveform.mean(dim=0).numpy()
                sf.write(wav_path, mono, int(orig_sr))
                converted = True
            except Exception:
                pass

        try:
            os.remove(temp_path)
        except OSError:
            pass

        if converted:
            return wav_path

        try:
            os.remove(wav_path)
        except OSError:
            pass
        raise ValueError(
            f"Unsupported audio format ({ext}). Please upload WAV, MP3, OGG, or M4A from the Studio."
        )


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

            # Parse paired [emotion]...[/emotion] spans so only wrapped words get that behavior
            spans = parse_emotion_spans(text)
            has_explicit_spans = any(s.emotion is not None for s in spans)

            base_speed = float(req.get("speed") if req.get("speed") is not None else 1.0)
            rendered_chunks: list = []
            applied_tags: list[str] = []
            primary_emotion = "neutral"
            auto_detected_any = False

            # Resolve shared engine settings once
            kokoro_lang = "en-us" if raw_lang == "auto" else raw_lang
            kokoro_voice = "af_heart"
            if engine == "kokoro":
                if kokoro_model is None:
                    raise RuntimeError("Kokoro ONNX model is not available.")
                req_voice = req.get("voice")
                if (
                    not req_voice
                    or str(req_voice).strip().lower() == "auto"
                    or str(req_voice).strip() not in kokoro_voices
                ):
                    req_gender = (req.get("gender") or "female").strip().lower()
                    gender_key = "male" if req_gender == "male" else "female"
                    kokoro_voice = KOKORO_DEFAULT_VOICE_BY_LANG.get(kokoro_lang, {}).get(
                        gender_key, "af_heart"
                    )
                else:
                    kokoro_voice = str(req_voice).strip()
                sr = 24000
            else:
                sr = 24000
                omni_lang = resolve_omnivoice_lang(req.get("language"))
                ref_b64 = req.get("refAudioBase64")
                if isinstance(ref_b64, str) and ref_b64.strip():
                    temp_ref_path = decode_ref_audio_to_temp(ref_b64)

                if req.get("numStep") is not None:
                    steps = max(4, min(64, int(req["numStep"])))
                elif device == "cpu":
                    if speed_mode == "turbo":
                        steps = 8
                    elif speed_mode == "fast":
                        steps = 12
                    else:
                        steps = int(os.environ.get("OMNIVOICE_CPU_STEPS", "16"))
                else:
                    steps = 32

            for span in spans:
                span_req_emo = span.emotion if span.emotion is not None else requested_emotion
                span_auto = False if span.emotion is not None else auto_emotion
                chunk_input = span.text
                if (
                    span.emotion is not None
                    and span.vocal_prefix
                    and engine == "omnivoice"
                    and span.vocal_prefix not in chunk_input
                ):
                    chunk_input = f"{span.vocal_prefix} {chunk_input}"

                chunk_plan = build_emotion_plan(
                    raw_text=chunk_input,
                    engine=engine,
                    requested_emotion=span_req_emo,
                    auto_emotion=span_auto,
                    emotion_intensity=emotion_intensity,
                    user_pitch=req.get("pitch"),
                    user_style=req.get("style"),
                )

                if span.tag_name:
                    applied_tags.append(span.tag_name)
                applied_tags.extend(chunk_plan.applied_tags)
                if primary_emotion == "neutral" and chunk_plan.resolved_emotion != "neutral":
                    primary_emotion = chunk_plan.resolved_emotion
                if chunk_plan.auto_detected:
                    auto_detected_any = True

                effective_speed = max(
                    0.5, min(2.0, round(base_speed * chunk_plan.speed_multiplier, 3))
                )

                if engine == "kokoro":
                    spoken_text = normalize_spoken_text(chunk_plan.processed_text, kokoro_lang)
                    if not spoken_text.strip():
                        continue
                    samples, sample_rate = kokoro_model.create(
                        spoken_text, voice=kokoro_voice, speed=effective_speed, lang=kokoro_lang
                    )
                    sr = int(sample_rate)
                    samples = apply_emotional_dsp(
                        samples, sr, chunk_plan.resolved_emotion, emotion_intensity
                    )
                    rendered_chunks.append(samples)
                else:
                    spoken_text = (
                        normalize_spoken_text(
                            chunk_plan.processed_text, req.get("language") or omni_lang
                        )
                        if omni_lang
                        else chunk_plan.processed_text
                    )
                    if not spoken_text.strip():
                        continue
                    gen_kwargs: dict = {"text": spoken_text}
                    if omni_lang:
                        gen_kwargs["language"] = omni_lang

                    if temp_ref_path:
                        gen_kwargs["ref_audio"] = temp_ref_path
                        if req.get("refText") and str(req["refText"]).strip():
                            gen_kwargs["ref_text"] = str(req["refText"]).strip()
                    else:
                        instruct, _ = sanitize_omnivoice_instruct(
                            req,
                            pitch_override=chunk_plan.pitch_override,
                            whisper_override=chunk_plan.whisper_override,
                        )
                        if instruct:
                            gen_kwargs["instruct"] = instruct

                    gen_kwargs["speed"] = effective_speed
                    gen_kwargs["generation_config"] = OmniVoiceGenerationConfig(
                        num_step=steps,
                        guidance_scale=chunk_plan.guidance_scale,
                        class_temperature=chunk_plan.class_temperature,
                        position_temperature=chunk_plan.position_temperature,
                    )

                    with torch.inference_mode():
                        audio_output = omnivoice_model.generate(**gen_kwargs)

                    audio_array = audio_output[0]
                    if hasattr(audio_array, "cpu"):
                        audio_array = audio_array.float().cpu().numpy()
                    audio_array = apply_emotional_dsp(
                        audio_array, 24000, chunk_plan.resolved_emotion, emotion_intensity
                    )
                    rendered_chunks.append(audio_array)

            final_audio = (
                stitch_audio_segments(rendered_chunks, sr)
                if len(rendered_chunks) > 1
                else (
                    rendered_chunks[0]
                    if rendered_chunks
                    else stitch_audio_segments([], sr)
                )
            )
            sf.write(output_path, final_audio, sr)

            deduped_tags = list(dict.fromkeys(applied_tags))
            generation_ms = max(1, int((time.perf_counter() - t_start) * 1000))
            print(
                json.dumps(
                    {
                        "id": req_id,
                        "ok": True,
                        "outputPath": output_path,
                        "sampleRate": sr,
                        "generationMs": generation_ms,
                        "resolvedEmotion": primary_emotion,
                        "autoDetectedEmotion": auto_detected_any and not has_explicit_spans,
                        "appliedTags": deduped_tags,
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
