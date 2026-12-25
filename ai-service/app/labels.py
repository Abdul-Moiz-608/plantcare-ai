"""Robust parsing of PlantVillage-style model labels.

Pure standard library only: this module must stay importable without
PyTorch / Transformers / FastAPI so label parsing can be unit-tested
anywhere.

Model labels (from ``model.config.id2label``) look like::

    Tomato___Early_blight
    Corn_(maize)___Common_rust_
    Pepper,_bell___Bacterial_spot
    Cherry_(including_sour)___healthy
    Orange___Haunglongbing_(Citrus_greening)

Spaced variants such as ``"Tomato - Early blight"`` are also handled, and
anything unrecognised degrades gracefully to an "Unknown" crop with the
humanised label as the disease name instead of raising.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# The 38 canonical PlantVillage labels, in the order given by the shared
# API contract. Used as documentation / test fixture and, in the predictor,
# only as a fallback if a model ships without an ``id2label`` mapping but
# has exactly 38 output classes.
CANONICAL_LABELS: tuple[str, ...] = (
    "Apple___Apple_scab",
    "Apple___Black_rot",
    "Apple___Cedar_apple_rust",
    "Apple___healthy",
    "Blueberry___healthy",
    "Cherry_(including_sour)___Powdery_mildew",
    "Cherry_(including_sour)___healthy",
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Orange___Haunglongbing_(Citrus_greening)",
    "Peach___Bacterial_spot",
    "Peach___healthy",
    "Pepper,_bell___Bacterial_spot",
    "Pepper,_bell___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Raspberry___healthy",
    "Soybean___healthy",
    "Squash___Powdery_mildew",
    "Strawberry___Leaf_scorch",
    "Strawberry___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy",
)

# Display names for the 14 canonical crops, keyed by normalised crop text.
_CROP_DISPLAY: dict[str, str] = {
    "apple": "Apple",
    "blueberry": "Blueberry",
    "cherry": "Cherry",
    "cherry including sour": "Cherry",
    "corn": "Corn (Maize)",
    "corn maize": "Corn (Maize)",
    "maize": "Corn (Maize)",
    "grape": "Grape",
    "orange": "Orange",
    "peach": "Peach",
    "pepper bell": "Bell Pepper",
    "bell pepper": "Bell Pepper",
    "pepper": "Pepper",
    "potato": "Potato",
    "raspberry": "Raspberry",
    "soybean": "Soybean",
    "squash": "Squash",
    "strawberry": "Strawberry",
    "tomato": "Tomato",
}

# Crop/disease separator: two-or-more underscores (canonical "___"), or a
# spaced dash / colon for human-written variants. A bare hyphen is NOT a
# separator so "Two-spotted" inside a disease name survives intact.
_SEPARATOR_RE = re.compile(r"_{2,}|\s+[-:]\s+")
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


@dataclass(frozen=True)
class ParsedLabel:
    """A model label broken into display-ready parts."""

    raw: str
    crop: str
    disease_name: str
    is_healthy: bool


def normalize(text: object) -> str:
    """Lowercase, punctuation/underscores -> single spaces, trimmed.

    Useful for matching labels against other data sources regardless of
    separator style, e.g. ``"Pepper,_bell"`` -> ``"pepper bell"``.
    """
    if text is None:
        return ""
    return _NON_ALNUM_RE.sub(" ", str(text).lower()).strip()


def _humanize(text: str) -> str:
    """Turn ``Leaf_blight_(Isariopsis_Leaf_Spot)`` into title-cased words.

    Underscores and commas become spaces, stray trailing punctuation is
    dropped (``Common_rust_`` -> ``Common Rust``), and each word is
    capitalised while keeping parentheses attached to their word.
    """
    cleaned = text.replace("_", " ").replace(",", " ")
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .")
    if not cleaned:
        return ""
    words = []
    for word in cleaned.split(" "):
        # Capitalise the first alphabetic character, lowercase the rest of
        # the alphabetic run: "(maize)" -> "(Maize)", "Two-spotted" ->
        # "Two-Spotted".
        words.append(
            re.sub(
                r"[A-Za-z]+",
                lambda m: m.group(0).capitalize(),
                word,
            )
        )
    return " ".join(words)


def _crop_display(crop_raw: str) -> str:
    known = _CROP_DISPLAY.get(normalize(crop_raw))
    if known:
        return known
    return _humanize(crop_raw) or "Unknown"


def parse_label(label: object) -> ParsedLabel:
    """Parse one raw model label. Never raises for odd input.

    >>> parse_label("Tomato___Early_blight").crop
    'Tomato'
    >>> parse_label("Pepper,_bell___healthy").is_healthy
    True
    >>> parse_label("something-else").crop
    'Unknown'
    """
    raw = "" if label is None else str(label).strip()
    if not raw:
        return ParsedLabel(raw=raw, crop="Unknown", disease_name="Unknown",
                           is_healthy=False)

    parts = _SEPARATOR_RE.split(raw, maxsplit=1)
    if len(parts) == 2 and parts[0].strip() and parts[1].strip():
        crop_raw, disease_raw = parts
        crop = _crop_display(crop_raw)
    else:
        # Unknown format: keep the whole label as the disease name rather
        # than guessing a crop.
        crop = "Unknown"
        disease_raw = raw

    is_healthy = normalize(disease_raw) == "healthy"
    disease_name = "Healthy" if is_healthy else (_humanize(disease_raw) or "Unknown")
    return ParsedLabel(raw=raw, crop=crop, disease_name=disease_name,
                       is_healthy=is_healthy)
