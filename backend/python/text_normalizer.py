import re
from num2words import num2words

UZ_ONES = [
    "",
    "bir",
    "ikki",
    "uch",
    "to'rt",
    "besh",
    "olti",
    "yetti",
    "sakkiz",
    "to'qqiz",
]
UZ_TENS = [
    "",
    "o'n",
    "yigirma",
    "o'ttiz",
    "qirq",
    "ellik",
    "oltmish",
    "yetmish",
    "sakson",
    "to'qson",
]
UZ_SCALES = [
    (1_000_000_000_000, "trillion"),
    (1_000_000_000, "milliard"),
    (1_000_000, "million"),
    (1_000, "ming"),
]


def _uz_under_1000(n: int) -> str:
    parts: list[str] = []
    hundreds = n // 100
    rem = n % 100
    if hundreds:
        parts.append(f"{UZ_ONES[hundreds]} yuz")
    tens = rem // 10
    ones = rem % 10
    if tens:
        parts.append(UZ_TENS[tens])
    if ones:
        parts.append(UZ_ONES[ones])
    return " ".join(parts)


def int_to_uzbek(n: int) -> str:
    if n == 0:
        return "nol"
    if n < 0:
        return f"minus {int_to_uzbek(-n)}"
    parts: list[str] = []
    for scale_val, scale_name in UZ_SCALES:
        if n >= scale_val:
            q, n = divmod(n, scale_val)
            parts.append(f"{_uz_under_1000(q)} {scale_name}")
    if n > 0:
        parts.append(_uz_under_1000(n))
    return " ".join(parts)


def number_to_words(num_str: str, lang_code: str) -> str:
    clean = num_str.replace(",", "")
    if "." in clean:
        whole_str, frac_str = clean.split(".", 1)
        whole = int(whole_str) if whole_str else 0
        if lang_code == "uz":
            frac_digits = " ".join(
                "nol" if d == "0" else UZ_ONES[int(d)] for d in frac_str
            )
            return f"{int_to_uzbek(whole)} butun {frac_digits}"
        try:
            return num2words(float(clean), lang=lang_code)
        except Exception:
            return num_str

    val = int(clean)
    if lang_code == "uz":
        return int_to_uzbek(val)
    try:
        return num2words(val, lang=lang_code)
    except Exception:
        return num_str


def _resolve_short_lang(language: str | None) -> str:
    if not language:
        return "en"
    low = language.strip().lower()
    mapping = {
        "en-us": "en",
        "en-gb": "en",
        "english": "en",
        "uzbek": "uz",
        "uz": "uz",
        "russian": "ru",
        "ru": "ru",
        "turkish": "tr",
        "tr": "tr",
        "spanish": "es",
        "es": "es",
        "french": "fr",
        "fr-fr": "fr",
        "fr": "fr",
        "german": "de",
        "de": "de",
        "italian": "it",
        "it": "it",
        "portuguese": "pt",
        "pt-br": "pt",
        "pt": "pt",
        "arabic": "ar",
        "ar": "ar",
        "japanese": "ja",
        "ja": "ja",
        "korean": "ko",
        "ko": "ko",
    }
    return mapping.get(low, low.split("-")[0])


def _currency_word(symbol: str, lang_code: str) -> str:
    words = {
        "$": {"uz": "dollar", "ru": "долларов", "tr": "dolar", "en": "dollars"},
        "€": {"uz": "yevro", "ru": "евро", "tr": "avro", "en": "euros"},
        "£": {"uz": "funt", "ru": "фунтов", "tr": "sterlin", "en": "pounds"},
    }
    return words.get(symbol, {}).get(lang_code, words.get(symbol, {}).get("en", ""))


def _percent_word(lang_code: str) -> str:
    return {
        "uz": "foiz",
        "ru": "процентов",
        "tr": "yüzde",
        "es": "por ciento",
        "fr": "pour cent",
        "de": "Prozent",
        "it": "per cento",
        "pt": "por cento",
    }.get(lang_code, "percent")


def normalize_spoken_text(text: str, language: str | None = None) -> str:
    """Convert numbers, currencies, and percentages into spoken words in the target language."""
    if not text or not text.strip():
        return text

    lang_code = _resolve_short_lang(language)

    # Preserve bracketed tags like [laughter]
    segments = re.split(r"(\[[^\]]+\])", text)
    out: list[str] = []

    for seg in segments:
        if seg.startswith("[") and seg.endswith("]"):
            out.append(seg)
            continue

        # Currency: $25, €19.50
        seg = re.sub(
            r"([$€£])\s*(\d[\d,]*(?:\.\d+)?)",
            lambda m: f"{number_to_words(m.group(2), lang_code)} {_currency_word(m.group(1), lang_code)}",
            seg,
        )

        # Percentages: 50%, 12.5%
        seg = re.sub(
            r"(\d[\d,]*(?:\.\d+)?)\s*%",
            lambda m: f"{number_to_words(m.group(1), lang_code)} {_percent_word(lang_code)}",
            seg,
        )

        # Standalone numbers (integers and decimals)
        seg = re.sub(
            r"\b\d[\d,]*(?:\.\d+)?\b",
            lambda m: number_to_words(m.group(0), lang_code),
            seg,
        )

        out.append(seg)

    return "".join(out)


def uzbek_latin_to_cyrillic(text: str) -> str:
    """Transliterate Uzbek Latin script into Uzbek Cyrillic for mms-tts-uzb-script_cyrillic."""
    # Normalize apostrophe variants
    s = (
        text.replace("ʻ", "'")
        .replace("ʼ", "'")
        .replace("’", "'")
        .replace("‘", "'")
        .replace("`", "'")
    )

    digraphs = [
        ("O'", "Ў"),
        ("o'", "ў"),
        ("G'", "Ғ"),
        ("g'", "ғ"),
        ("Sh", "Ш"),
        ("SH", "Ш"),
        ("sh", "ш"),
        ("Ch", "Ч"),
        ("CH", "Ч"),
        ("ch", "ч"),
        ("Ng", "Нг"),
        ("ng", "нг"),
        ("Ya", "Я"),
        ("ya", "я"),
        ("Yo", "Ё"),
        ("yo", "ё"),
        ("Yu", "Ю"),
        ("yu", "ю"),
        ("Ye", "Е"),
        ("ye", "е"),
        ("Ts", "Ц"),
        ("ts", "ц"),
    ]
    for lat, cyr in digraphs:
        s = s.replace(lat, cyr)

    single = str.maketrans(
        {
            "A": "А",
            "a": "а",
            "B": "Б",
            "b": "б",
            "D": "Д",
            "d": "д",
            "E": "Э",
            "e": "э",
            "F": "Ф",
            "f": "ф",
            "G": "Г",
            "g": "г",
            "H": "Ҳ",
            "h": "ҳ",
            "I": "И",
            "i": "и",
            "J": "Ж",
            "j": "ж",
            "K": "К",
            "k": "к",
            "L": "Л",
            "l": "л",
            "M": "М",
            "m": "м",
            "N": "Н",
            "n": "н",
            "O": "О",
            "o": "о",
            "P": "П",
            "p": "п",
            "Q": "Қ",
            "q": "қ",
            "R": "Р",
            "r": "р",
            "S": "С",
            "s": "с",
            "T": "Т",
            "t": "т",
            "U": "У",
            "u": "у",
            "V": "В",
            "v": "в",
            "X": "Х",
            "x": "х",
            "Y": "Й",
            "y": "й",
            "Z": "З",
            "z": "з",
            "'": "ъ",
        }
    )
    return s.translate(single)
