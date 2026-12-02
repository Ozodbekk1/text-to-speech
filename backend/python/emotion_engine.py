"""Multilingual Emotion Detection, Vocal Behavior Tagging, and Expressive Prosody Engine.

Supports:
1. Automatic sentence-level emotion & vocal behavior inference across Uzbek, English,
   Russian, Turkish, and general punctuation/emoji cues (`emotion="auto"`).
2. Explicit emotion presets (`neutral`, `happy`, `laughing`, `angry`, `sad`, `crying`,
   `excited`, `surprised`, `whisper`, `curious`).
3. User-friendly inline behavior tags (`[laugh]`, `[kulgi]`, `[sigh]`, `[cry]`, `[angry]`,
   `[gasp]`, `[wow]`, `[hmm]`, `[pause]`, etc.) mapped cleanly to OmniVoice's native
   paralinguistic vocabulary (`[laughter]`, `[sigh]`, `[dissatisfaction-hnn]`,
   `[surprise-ah]`, `[surprise-oh]`, `[surprise-wa]`, `[question-en]`, `[question-oh]`,
   `[confirmation-en]`) or natural spoken interjections for Kokoro ONNX.
4. Subtle studio-grade acoustic coloring (presence, warmth, micro-tremolo for tearful speech)
   that preserves naturalness without artifacts.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Optional

import numpy as np
from scipy import signal

NATIVE_OMNIVOICE_TAGS = {
    "laughter",
    "sigh",
    "confirmation-en",
    "question-en",
    "question-ah",
    "question-oh",
    "question-ei",
    "question-yi",
    "surprise-ah",
    "surprise-oh",
    "surprise-wa",
    "surprise-yo",
    "dissatisfaction-hnn",
}

# Friendly inline aliases (English, Uzbek, Russian, Turkish) -> (native_omnivoice_tag, implied_emotion)
TAG_ALIAS_MAP: dict[str, tuple[str, Optional[str]]] = {
    # Laughter
    "laughter": ("laughter", "laughing"),
    "laugh": ("laughter", "laughing"),
    "laughs": ("laughter", "laughing"),
    "chuckle": ("laughter", "laughing"),
    "giggle": ("laughter", "laughing"),
    "haha": ("laughter", "laughing"),
    "kulgi": ("laughter", "laughing"),
    "kulib": ("laughter", "laughing"),
    "смех": ("laughter", "laughing"),
    "kahkaha": ("laughter", "laughing"),
    # Sigh / Sadness / Crying
    "sigh": ("sigh", "sad"),
    "sighs": ("sigh", "sad"),
    "exhale": ("sigh", "sad"),
    "breath": ("sigh", None),
    "xo'rsinish": ("sigh", "sad"),
    "xorsinish": ("sigh", "sad"),
    "вздох": ("sigh", "sad"),
    "sad": ("sigh", "sad"),
    "cry": ("sigh", "crying"),
    "crying": ("sigh", "crying"),
    "sob": ("sigh", "crying"),
    "sobbing": ("sigh", "crying"),
    "sniffle": ("sigh", "crying"),
    "yig'i": ("sigh", "crying"),
    "yigi": ("sigh", "crying"),
    "yig'lab": ("sigh", "crying"),
    "плач": ("sigh", "crying"),
    "всхлип": ("sigh", "crying"),
    # Anger / Frustration / Dissatisfaction
    "dissatisfaction-hnn": ("dissatisfaction-hnn", "angry"),
    "angry": ("dissatisfaction-hnn", "angry"),
    "anger": ("dissatisfaction-hnn", "angry"),
    "mad": ("dissatisfaction-hnn", "angry"),
    "frustrated": ("dissatisfaction-hnn", "angry"),
    "groan": ("dissatisfaction-hnn", "angry"),
    "grumble": ("dissatisfaction-hnn", "angry"),
    "ugh": ("dissatisfaction-hnn", "angry"),
    "jahl": ("dissatisfaction-hnn", "angry"),
    "jahli": ("dissatisfaction-hnn", "angry"),
    "g'azab": ("dissatisfaction-hnn", "angry"),
    "злость": ("dissatisfaction-hnn", "angry"),
    "рычание": ("dissatisfaction-hnn", "angry"),
    # Surprise / Gasp / Wow
    "surprise-ah": ("surprise-ah", "surprised"),
    "gasp": ("surprise-ah", "surprised"),
    "shock": ("surprise-ah", "surprised"),
    "startled": ("surprise-ah", "surprised"),
    "hayrat": ("surprise-ah", "surprised"),
    "cho'chish": ("surprise-ah", "surprised"),
    "ах": ("surprise-ah", "surprised"),
    "surprise-oh": ("surprise-oh", "surprised"),
    "oh": ("surprise-oh", "surprised"),
    "ooh": ("surprise-oh", "excited"),
    "ого": ("surprise-oh", "surprised"),
    "surprise-wa": ("surprise-wa", "excited"),
    "wow": ("surprise-wa", "excited"),
    "amazed": ("surprise-wa", "excited"),
    "qoyil": ("surprise-wa", "excited"),
    "voy": ("surprise-wa", "surprised"),
    "вау": ("surprise-wa", "excited"),
    "surprise-yo": ("surprise-yo", "excited"),
    "yo": ("surprise-yo", "excited"),
    # Questioning / Confirmation
    "question-en": ("question-en", "curious"),
    "question-ah": ("question-ah", "curious"),
    "question-oh": ("question-oh", "curious"),
    "question-ei": ("question-ei", "curious"),
    "question-yi": ("question-yi", "curious"),
    "hmm": ("question-en", "curious"),
    "huh": ("question-ah", "curious"),
    "savol": ("question-oh", "curious"),
    "confirmation-en": ("confirmation-en", "happy"),
    "mm-hmm": ("confirmation-en", "happy"),
    "aha": ("confirmation-en", "happy"),
    "confirm": ("confirmation-en", None),
    "tasdiq": ("confirmation-en", None),
}

# Fallback spoken interjections for Kokoro ONNX (which does not use OmniVoice special tokens)
KOKORO_TAG_FALLBACK: dict[str, str] = {
    "laughter": "Haha! ",
    "sigh": "Ahh... ",
    "dissatisfaction-hnn": "Ugh! ",
    "surprise-ah": "Oh! ",
    "surprise-oh": "Oh! ",
    "surprise-wa": "Wow! ",
    "surprise-yo": "Hey! ",
    "question-en": "Hmm? ",
    "question-ah": "Huh? ",
    "question-oh": "Oh? ",
    "question-ei": "Eh? ",
    "question-yi": "Hmm? ",
    "confirmation-en": "Mm-hmm, ",
}

SUPPORTED_EMOTIONS = {
    "auto",
    "neutral",
    "happy",
    "laughing",
    "angry",
    "sad",
    "crying",
    "excited",
    "surprised",
    "whisper",
    "curious",
}

# Multilingual keyword patterns for automatic text-based emotion inference
_LEXICONS: dict[str, list[re.Pattern[str]]] = {
    "laughing": [
        re.compile(
            r"\b(ha-?ha+|he-?he+|xa-?xa+|xe-?xe+|ха-?ха+|хе-?хе+|lol|lmao|rofl|kulgili|kuldi\w*|kulib|kulgim|qotib\s+kul\w*|hazil\w*|hilarious|laughing|laughed|giggle\w*|chuckl\w*|смешно|смеюсь|рассмеш\w*|шутк\w*|прикол\w*|kahkaha|komik|güldüm)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😂🤣😆😹]"),
    ],
    "angry": [
        re.compile(
            r"\b(jahl\w*|g'azab\w*|gazab\w*|asab\w*|jin\s+ursin|bas\s+qil\w*|to'xtat\w*|yo'qol\w*|ahmoq\w*|tentak\w*|nafrat\w*|chidab\s+bo'lmaydi|jonimga\s+teg\w*|uyat\s+emasmi|aldad\w*|nega\s+bunday\s+qil\w*|furious|outrageous|unacceptable|ridiculous|shut\s+up|stop\s+(?:it|this|that|lying)|lie\s+to\s+me|lied\s+to|how\s+dare|sick\s+of|fed\s+up|hate\s+this|disgusting|damn\s+it|enough\s+is\s+enough|angry|злой|злит|бесит|ненавиж\w*|хватит|прекрати\w*|возмутительн\w*|достало|как\s+ты\s+смеешь|kızgın|sinirli|yeter\s+artık|saçmalık|nefret)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😡🤬😠💢]"),
    ],
    "crying": [
        re.compile(
            r"\b(yig'la\w*|yigla\w*|ko'z\s*yosh\w*|kozyosh\w*|yuragim\s+ezil\w*|chidolmayman|ayriliq|armon|kechir\s+meni|yolvor\w*|dardim\w*|crying|sobbing|tears|heartbroken|devastated|forgive\s+me|miss\s+you\s+so\s+much|плачу|рыда\w*|слез\w*|слёз\w*|разбито\s+сердце|прости\s+меня|больно\s+мне|ağlıyorum|gözyaş\w*|kalbim\s+kırık|dayanamıyorum)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😭😢💔😿]"),
    ],
    "sad": [
        re.compile(
            r"\b(afsus\w*|achinarli|xafa\w*|g'amgin|gamgin|charchadim|tushkun\w*|yolg'iz\w*|attang|og'ir\s+holat|unfortunately|sadly|exhausted|lonely|regret\w*|hopeless|disappointed|sorry\s+to\s+hear|грустно|печально|к\s+сожалению|устал\w*|одиноко|жаль|увы|maalesef|üzgün\w*|yoruldum|yalnız)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😔😞😟🥺]"),
    ],
    "surprised": [
        re.compile(
            r"\b(nahotki|rostanmi|rostdanmi|bo'lishi\s+mumkin\s+emas|ishonmayman|voy-?bo'\w*|kutilmagan\w*|unbelievable|no\s+way|oh\s+my\s+god|shocked|seriously|what\s+on\s+earth|неужели|не\s+может\s+быть|ничего\s+себе|ого|шокир\w*|inanılmaz|gerçekten\s+mi|vay\s+canına)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😱😲😮🤯]"),
    ],
    "excited": [
        re.compile(
            r"\b(qoyil\w*|ajoyib|zo'r-?ku|tabriklay\w*|ura+|g'alaba|muvaffaqiyat|amazing|incredible|awesome|congratulations|fantastic|woohoo|thrilled|excited|brilliant|потрясающе|поздравля\w*|ура+|невероятно|супер|великолепно|harika|muhteşem|tebrikler|süper)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[🎉🥳🤩🔥✨]"),
    ],
    "happy": [
        re.compile(
            r"\b(xursand\w*|baxtli\w*|rahmat\s+katta|mamnun\w*|yoqimli|xush\s+kelibsiz|glad|delighted|happy|wonderful|grateful|thank\s+you\s+so\s+much|lovely|рад\w*|счастлив\w*|прекрасно|спасибо\s+большое|замечательно|mutlu\w*|memnun\w*|harika\s+bir)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[😊😄🙂❤️]"),
    ],
    "whisper": [
        re.compile(
            r"\b(pichirla\w*|sekin\s+gapir\w*|hech\s+kim\s+eshitmasin|sir\s+bo'lsin|shh+|jim\s+bo'l|whisper\w*|quietly|don't\s+tell\s+anyone|secretly|keep\s+your\s+voice\s+down|шепотом|шёпотом|тише|никому\s+не\s+говори|тсс+|fısıltı\w*|sessizce)\b",
            re.IGNORECASE,
        ),
        re.compile(r"[🤫]"),
    ],
}

EMOTION_PRIMARY_TAG: dict[str, Optional[str]] = {
    "neutral": None,
    "happy": None,
    "laughing": "laughter",
    "angry": "dissatisfaction-hnn",
    "sad": "sigh",
    "crying": "sigh",
    "excited": "surprise-wa",
    "surprised": "surprise-ah",
    "whisper": None,
    "curious": "question-oh",
}


@dataclass
class EmotionProsodyPlan:
    resolved_emotion: str = "neutral"
    auto_detected: bool = False
    applied_tags: list[str] = field(default_factory=list)
    processed_text: str = ""
    speed_multiplier: float = 1.0
    pitch_override: Optional[str] = None
    whisper_override: bool = False
    guidance_scale: float = 2.0
    class_temperature: float = 0.0
    position_temperature: float = 5.0


_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?…])\s+")
_INLINE_TAG_RE = re.compile(r"\[([^\[\]]{1,32})\]")
_RAW_LAUGH_RE = re.compile(
    r"\b(?:(?:ha|he|xa|xe|ха|хе)-?){2,}[haexае]*\b[!,.]*",
    re.IGNORECASE,
)


def _normalize_inline_tags(
    text: str, engine: str
) -> tuple[str, list[str], Optional[str], bool]:
    """Convert friendly `[laugh]`, `[angry]`, `[cry]`, `[whisper]`, `[pause]` tags."""
    applied_tags: list[str] = []
    implied_emotion: Optional[str] = None
    whisper_flag = False

    def _replace(match: re.Match[str]) -> str:
        nonlocal implied_emotion, whisper_flag
        raw_tag = match.group(1).strip().lower()

        if raw_tag in ("pause", "beat", "short pause", "pauza", "пауза"):
            return "... "

        if raw_tag in ("whisper", "whispers", "pichirlab", "шепот", "шёпот"):
            whisper_flag = True
            if implied_emotion is None:
                implied_emotion = "whisper"
            return ""

        if raw_tag in TAG_ALIAS_MAP:
            native_tag, emo = TAG_ALIAS_MAP[raw_tag]
            applied_tags.append(native_tag)
            if emo and implied_emotion is None:
                implied_emotion = emo
            if engine == "kokoro":
                return KOKORO_TAG_FALLBACK.get(native_tag, "")
            return f"[{native_tag}]"

        if raw_tag in NATIVE_OMNIVOICE_TAGS:
            applied_tags.append(raw_tag)
            if engine == "kokoro":
                return KOKORO_TAG_FALLBACK.get(raw_tag, "")
            return f"[{raw_tag}]"

        # Leave CMU phoneme overrides like [B EY1 S] untouched for OmniVoice; strip for Kokoro
        if engine == "kokoro":
            return ""
        return match.group(0)

    cleaned = _INLINE_TAG_RE.sub(_replace, text)
    # Remove emojis so TTS doesn't try to read emoji names aloud
    cleaned = re.sub(
        r"[\U0001F600-\U0001F64F\U0001F300-\U0001F5FF\U0001F680-\U0001F6FF\U0001F900-\U0001F9FF\u2600-\u26FF\u2700-\u27BF]+",
        " ",
        cleaned,
    )
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return cleaned, applied_tags, implied_emotion, whisper_flag


def score_sentence_emotion(sentence: str) -> tuple[str, int]:
    """Detect the strongest emotion in a single sentence."""
    scores: dict[str, int] = {k: 0 for k in _LEXICONS}

    for emo, patterns in _LEXICONS.items():
        for pat in patterns:
            matches = pat.findall(sentence)
            if matches:
                scores[emo] += len(matches) * 3

    stripped = sentence.strip()
    # Punctuation & capitalization signals
    if stripped.endswith("?!") or stripped.endswith("!?"):
        scores["surprised"] += 3
        scores["angry"] += 1
    elif stripped.endswith("!!!"):
        scores["excited"] += 2
        scores["angry"] += 2
    elif stripped.endswith("!!"):
        scores["excited"] += 2
        scores["angry"] += 1
    elif stripped.endswith("...") or stripped.endswith("…"):
        scores["sad"] += 2
        scores["crying"] += 1

    # Shouting detection (2+ uppercase words of >=3 letters)
    upper_words = re.findall(r"\b[A-ZА-ЯЁЎҚҒҲ]{3,}\b", stripped)
    if len(upper_words) >= 2:
        if stripped.endswith("!"):
            scores["angry"] += 3
        else:
            scores["excited"] += 2

    best_emo = "neutral"
    best_score = 0
    # Priority order when tied
    priority = [
        "crying",
        "laughing",
        "angry",
        "whisper",
        "surprised",
        "excited",
        "sad",
        "happy",
    ]
    for emo in priority:
        sc = scores.get(emo, 0)
        if sc > best_score:
            best_score = sc
            best_emo = emo

    if best_score < 2:
        # Check mild conversational question
        if stripped.endswith("?") and len(stripped.split()) <= 10:
            if re.search(
                r"\b(qiziq|nahot|rost|balki|wonder|really|seriously|интересно|правда)\b",
                stripped,
                re.IGNORECASE,
            ):
                return "curious", 2
        return "neutral", 0

    return best_emo, best_score


def build_emotion_plan(
    raw_text: str,
    engine: str = "omnivoice",
    requested_emotion: Optional[str] = None,
    auto_emotion: bool = True,
    emotion_intensity: float = 0.75,
    user_pitch: Optional[str] = None,
    user_style: Optional[str] = None,
) -> EmotionProsodyPlan:
    """Analyze text, inject appropriate paralinguistic tags, and compute prosody settings."""
    intensity = max(0.0, min(1.0, float(emotion_intensity)))
    req_emo = (requested_emotion or "auto").strip().lower()
    if req_emo not in SUPPORTED_EMOTIONS:
        req_emo = "auto"

    # If auto_emotion is explicitly turned off and emotion is 'auto', treat as neutral
    if req_emo == "auto" and not auto_emotion:
        req_emo = "neutral"

    # First normalize any explicit inline tags written by the user
    sentences_raw = [
        s.strip() for s in _SENTENCE_SPLIT_RE.split(raw_text.strip()) if s.strip()
    ]
    if not sentences_raw:
        sentences_raw = [raw_text.strip()]

    sentence_scores: list[tuple[str, int]] = [
        score_sentence_emotion(s) for s in sentences_raw
    ]

    normalized_text, explicit_tags, implied_from_tag, whisper_from_tag = (
        _normalize_inline_tags(raw_text, engine=engine)
    )

    # Determine overall dominant emotion
    auto_detected = False
    if req_emo != "auto":
        dominant_emotion = req_emo
    elif implied_from_tag:
        dominant_emotion = implied_from_tag
        auto_detected = True
    else:
        # Aggregate sentence scores
        agg: dict[str, int] = {}
        for emo, sc in sentence_scores:
            if emo != "neutral" and sc > 0:
                agg[emo] = agg.get(emo, 0) + sc
        if agg:
            dominant_emotion = max(agg.items(), key=lambda kv: kv[1])[0]
            auto_detected = True
        else:
            dominant_emotion = "neutral"

    applied_tags = list(explicit_tags)

    # Inject non-verbal behavior tags per sentence if user didn't already hand-place tags
    # (Follows OmniVoice best practice: max 1 tag per sentence, max 3 auto-tags per clip)
    if not explicit_tags and dominant_emotion != "neutral" and intensity > 0.15:
        enriched_sentences: list[str] = []
        auto_tags_count = 0
        norm_sentences = [
            s.strip()
            for s in _SENTENCE_SPLIT_RE.split(normalized_text)
            if s.strip()
        ]
        if not norm_sentences:
            norm_sentences = [normalized_text]

        for idx, sent in enumerate(norm_sentences):
            sent_emo, sent_sc = (
                sentence_scores[idx]
                if idx < len(sentence_scores)
                else (dominant_emotion, 2)
            )
            effective_emo = (
                req_emo
                if req_emo != "auto" and idx == 0
                else (sent_emo if sent_emo != "neutral" else (dominant_emotion if idx == 0 else "neutral"))
            )
            prev_tag = applied_tags[-1] if applied_tags else None

            # Replace spelled-out "xaxaxa" / "hahaha" with native [laughter] in OmniVoice
            if engine == "omnivoice" and _RAW_LAUGH_RE.search(sent):
                sent_clean = _RAW_LAUGH_RE.sub("", sent).strip(" ,;-")
                if prev_tag != "laughter":
                    sent = f"[laughter] {sent_clean}" if sent_clean else "[laughter]"
                    applied_tags.append("laughter")
                    auto_tags_count += 1
                else:
                    sent = sent_clean
                if sent:
                    enriched_sentences.append(sent)
                continue

            tag_to_add = EMOTION_PRIMARY_TAG.get(effective_emo)
            should_inject = (
                tag_to_add is not None
                and tag_to_add != prev_tag
                and auto_tags_count < 3
                and (idx == 0 or sent_sc >= 3)
            )

            if should_inject and tag_to_add:
                if engine == "omnivoice":
                    sent = f"[{tag_to_add}] {sent}"
                else:
                    # For Kokoro, only add spoken interjection on strong cues or explicit emotion
                    if req_emo != "auto" or sent_sc >= 4:
                        sent = f"{KOKORO_TAG_FALLBACK.get(tag_to_add, '')}{sent}"
                applied_tags.append(tag_to_add)
                auto_tags_count += 1

            # Ensure angry/excited sentences carry energetic exclamation prosody
            if effective_emo in ("angry", "excited") and sent.endswith("."):
                sent = sent[:-1] + "!"
            elif effective_emo in ("sad", "crying") and sent.endswith("!"):
                sent = sent[:-1] + "..."

            enriched_sentences.append(sent)

        processed_text = " ".join(enriched_sentences)
    else:
        processed_text = normalized_text

    # Compute prosody & diffusion sampling parameters scaled by intensity
    speed_mult = 1.0
    pitch_override: Optional[str] = None
    whisper_override = whisper_from_tag or (user_style == "whisper")
    guidance = 2.0
    class_temp = 0.0
    pos_temp = 5.0

    user_pitch_is_default = (
        not user_pitch
        or user_pitch.strip().lower() in ("auto", "moderate pitch", "")
    )

    if dominant_emotion == "angry":
        speed_mult = 1.0 + 0.08 * intensity
        guidance = 2.0 + 0.65 * intensity
        class_temp = 0.12 * intensity
        if user_pitch_is_default and intensity >= 0.6:
            pitch_override = "high pitch"
    elif dominant_emotion == "laughing":
        speed_mult = 1.0 + 0.06 * intensity
        guidance = 2.0 + 0.35 * intensity
        class_temp = 0.18 * intensity
        if user_pitch_is_default:
            pitch_override = "high pitch"
    elif dominant_emotion == "happy":
        speed_mult = 1.0 + 0.05 * intensity
        guidance = 2.0 + 0.25 * intensity
        class_temp = 0.10 * intensity
        if user_pitch_is_default and intensity >= 0.65:
            pitch_override = "high pitch"
    elif dominant_emotion == "excited":
        speed_mult = 1.0 + 0.10 * intensity
        guidance = 2.0 + 0.45 * intensity
        class_temp = 0.15 * intensity
        if user_pitch_is_default:
            pitch_override = "high pitch"
    elif dominant_emotion == "surprised":
        speed_mult = 1.0 + 0.04 * intensity
        guidance = 2.0 + 0.40 * intensity
        class_temp = 0.14 * intensity
        if user_pitch_is_default:
            pitch_override = "high pitch"
    elif dominant_emotion == "sad":
        speed_mult = 1.0 - 0.11 * intensity
        guidance = 2.0 - 0.15 * intensity
        if user_pitch_is_default:
            pitch_override = "low pitch"
    elif dominant_emotion == "crying":
        speed_mult = 1.0 - 0.15 * intensity
        guidance = 2.0 + 0.25 * intensity
        class_temp = 0.16 * intensity
    elif dominant_emotion == "whisper":
        whisper_override = True
        speed_mult = 1.0 - 0.08 * intensity
    elif dominant_emotion == "curious":
        speed_mult = 1.0 - 0.02 * intensity
        class_temp = 0.08 * intensity

    return EmotionProsodyPlan(
        resolved_emotion=dominant_emotion,
        auto_detected=auto_detected,
        applied_tags=applied_tags,
        processed_text=processed_text,
        speed_multiplier=round(speed_mult, 3),
        pitch_override=pitch_override,
        whisper_override=whisper_override,
        guidance_scale=round(guidance, 2),
        class_temperature=round(class_temp, 3),
        position_temperature=pos_temp,
    )


def apply_emotional_dsp(
    waveform: np.ndarray,
    sample_rate: int,
    emotion: str,
    intensity: float = 0.75,
) -> np.ndarray:
    """Apply subtle, artifact-free studio acoustic coloring matching the target emotion."""
    if waveform is None or waveform.size < 256 or emotion in ("neutral", "auto", "curious"):
        return np.asarray(waveform, dtype=np.float32) if waveform is not None else waveform

    if emotion == "whisper":
        audio = np.asarray(waveform, dtype=np.float32).copy()
        return (audio * 0.78).astype(np.float32)

    strength = max(0.0, min(1.0, float(intensity)))
    if strength <= 0.05:
        return waveform

    audio = np.asarray(waveform, dtype=np.float32).copy()
    nyq = 0.5 * sample_rate

    try:
        if emotion == "angry":
            # Crisp 2.5kHz vocal presence boost + subtle soft-knee dynamic punch
            freq = min(0.85, 2500.0 / nyq)
            b, a = signal.iirpeak(freq, Q=1.4)
            presence = signal.lfilter(b, a, audio)
            audio = audio + (0.22 * strength) * presence
            drive = 1.0 + 0.35 * strength
            audio = np.tanh(audio * drive) / np.tanh(drive)

        elif emotion == "crying":
            # Subtle ~5.3 Hz emotional vocal tremor + gentle breath warmth
            t = np.arange(audio.shape[-1], dtype=np.float32) / float(sample_rate)
            tremolo = 1.0 + (0.055 * strength) * np.sin(2.0 * np.pi * 5.3 * t)
            audio = audio * tremolo
            cutoff = min(0.90, 5200.0 / nyq)
            b, a = signal.butter(1, cutoff, btype="low")
            warm = signal.lfilter(b, a, audio)
            audio = (1.0 - 0.25 * strength) * audio + (0.25 * strength) * warm

        elif emotion == "sad":
            # Warm subdued high-frequency roll-off
            cutoff = min(0.90, 4800.0 / nyq)
            b, a = signal.butter(1, cutoff, btype="low")
            warm = signal.lfilter(b, a, audio)
            audio = (1.0 - 0.35 * strength) * audio + (0.35 * strength) * warm

        elif emotion in ("happy", "laughing", "excited", "surprised"):
            # Subtle air/smile brightness above 3.6 kHz
            cutoff = min(0.88, 3600.0 / nyq)
            b, a = signal.butter(1, cutoff, btype="high")
            air = signal.lfilter(b, a, audio)
            audio = audio + (0.16 * strength) * air
    except Exception:
        return waveform

    peak = float(np.max(np.abs(audio)))
    orig_peak = float(np.max(np.abs(waveform)))
    target_peak = min(0.95, max(0.35, orig_peak))
    if peak > 1e-6:
        audio = audio * (target_peak / peak)

    return audio.astype(np.float32)


# ---------------------------------------------------------------------------
# Paired span-level emotion parsing: [laugh]text[/laugh], [whisper]...[/whisper]
# ---------------------------------------------------------------------------

_SPAN_TAG_TO_EMOTION: dict[str, tuple[str, Optional[str]]] = {
    "laugh": ("laughing", "[laughter]"),
    "laughter": ("laughing", "[laughter]"),
    "happy": ("happy", None),
    "angry": ("angry", "[dissatisfaction-hnn]"),
    "sad": ("sad", None),
    "crying": ("crying", "[sigh]"),
    "cry": ("crying", "[sigh]"),
    "excited": ("excited", None),
    "surprised": ("surprised", "[surprise-ah]"),
    "surprise": ("surprised", "[surprise-ah]"),
    "whisper": ("whisper", None),
    "sigh": ("sad", "[sigh]"),
    "curious": ("curious", None),
}

_SPAN_RE = re.compile(
    r"\[(laugh|laughter|happy|angry|sad|crying|cry|excited|surprised|surprise|whisper|sigh|curious)\]"
    r"(.*?)"
    r"\[/\1\]",
    re.IGNORECASE | re.DOTALL,
)


@dataclass
class EmotionSpan:
    text: str
    emotion: Optional[str]  # None means inherit global/auto emotion
    tag_name: Optional[str] = None
    vocal_prefix: Optional[str] = None


def parse_emotion_spans(raw_text: str) -> list[EmotionSpan]:
    """Split text into ordered segments for paired [emotion]...[/emotion] spans.

    Example:
      'Wait, [whisper]come closer[/whisper] and [laugh]listen to this![/laugh]'
    -> [
         EmotionSpan('Wait,', None),
         EmotionSpan('come closer', 'whisper', 'whisper', None),
         EmotionSpan('and', None),
         EmotionSpan('listen to this!', 'laughing', 'laugh', '[laughter]'),
       ]
    """
    if not raw_text or not _SPAN_RE.search(raw_text):
        return [EmotionSpan(text=raw_text, emotion=None)]

    spans: list[EmotionSpan] = []
    cursor = 0
    for match in _SPAN_RE.finditer(raw_text):
        start, end = match.span()
        before = raw_text[cursor:start].strip()
        if before:
            spans.append(EmotionSpan(text=before, emotion=None))

        tag_key = match.group(1).lower()
        inner = match.group(2).strip()
        if inner:
            canon_emo, prefix = _SPAN_TAG_TO_EMOTION.get(tag_key, ("neutral", None))
            spans.append(
                EmotionSpan(
                    text=inner,
                    emotion=canon_emo,
                    tag_name=tag_key,
                    vocal_prefix=prefix,
                )
            )
        cursor = end

    tail = raw_text[cursor:].strip()
    if tail:
        spans.append(EmotionSpan(text=tail, emotion=None))

    return spans if spans else [EmotionSpan(text=raw_text, emotion=None)]


def stitch_audio_segments(
    segments: list[np.ndarray],
    sample_rate: int,
    pause_ms: int = 75,
    fade_ms: int = 12,
) -> np.ndarray:
    """Seamlessly stitch multiple rendered emotion segments with cosine fades & micro-pauses."""
    cleaned: list[np.ndarray] = []
    fade_len = max(1, int(sample_rate * (fade_ms / 1000.0)))

    for seg in segments:
        arr = np.asarray(seg, dtype=np.float32).squeeze()
        if arr.ndim > 1:
            arr = arr.reshape(-1)
        if arr.size == 0:
            continue
        arr = np.nan_to_num(arr, nan=0.0, posinf=1.0, neginf=-1.0).copy()
        n = min(fade_len, arr.size // 4)
        if n > 1:
            ramp = 0.5 * (1.0 - np.cos(np.linspace(0.0, np.pi, n, dtype=np.float32)))
            arr[:n] *= ramp
            arr[-n:] *= ramp[::-1]
        cleaned.append(arr)

    if not cleaned:
        return np.zeros(int(sample_rate * 0.1), dtype=np.float32)
    if len(cleaned) == 1:
        return cleaned[0]

    pause = np.zeros(max(1, int(sample_rate * (pause_ms / 1000.0))), dtype=np.float32)
    pieces: list[np.ndarray] = []
    for idx, seg in enumerate(cleaned):
        if idx > 0:
            pieces.append(pause)
        pieces.append(seg)

    combined = np.concatenate(pieces)
    peak = float(np.max(np.abs(combined)))
    if peak > 0.96:
        combined = combined * (0.94 / peak)
    return combined.astype(np.float32)
