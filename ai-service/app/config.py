"""Service configuration from environment variables (see .env.example).

Standard library only, plus python-dotenv when available. Invalid values
fall back to safe defaults rather than crashing the service at import time;
the effective values are visible via GET /health.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field

try:  # Optional at import time; listed in requirements.txt for real runs.
    from dotenv import load_dotenv

    load_dotenv()
except Exception:  # pragma: no cover - dotenv missing/broken
    pass

DEFAULT_MODEL_ID = "mesabo/agri-plant-disease-resnet50"
DEFAULT_CONFIDENCE_THRESHOLD = 0.60
DEFAULT_MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10 MiB, in bytes
DEFAULT_HOST = "0.0.0.0"
DEFAULT_PORT = 8000


def _parse_float(value: str | None, default: float) -> float:
    try:
        return float(value) if value not in (None, "") else default
    except (TypeError, ValueError):
        return default


def _parse_int(value: str | None, default: int) -> int:
    try:
        return int(value) if value not in (None, "") else default
    except (TypeError, ValueError):
        return default


def _parse_origins(value: str | None) -> list[str]:
    if not value:
        return ["*"]
    origins = [item.strip() for item in value.split(",") if item.strip()]
    return origins or ["*"]


@dataclass(frozen=True)
class Settings:
    """Runtime settings. ``hf_token`` must never be logged or returned."""

    model_id: str = DEFAULT_MODEL_ID
    model_path: str | None = None  # local directory; overrides model_id
    confidence_threshold: float = DEFAULT_CONFIDENCE_THRESHOLD
    max_image_size: int = DEFAULT_MAX_IMAGE_SIZE  # bytes
    host: str = DEFAULT_HOST
    port: int = DEFAULT_PORT
    hf_token: str | None = field(default=None, repr=False)
    cors_origins: list[str] = field(default_factory=lambda: ["*"])
    device: str = "auto"  # auto | cpu | cuda

    @property
    def model_source(self) -> str:
        """What to hand to ``from_pretrained``: local path wins."""
        return self.model_path or self.model_id

    @classmethod
    def from_env(cls) -> "Settings":
        threshold = _parse_float(
            os.getenv("CONFIDENCE_THRESHOLD"), DEFAULT_CONFIDENCE_THRESHOLD
        )
        # Clamp into a sane probability range instead of trusting env input.
        threshold = min(1.0, max(0.0, threshold))

        max_image_size = _parse_int(
            os.getenv("MAX_IMAGE_SIZE"), DEFAULT_MAX_IMAGE_SIZE
        )
        if max_image_size <= 0:
            max_image_size = DEFAULT_MAX_IMAGE_SIZE

        port = _parse_int(os.getenv("PORT"), DEFAULT_PORT)
        if not 1 <= port <= 65535:
            port = DEFAULT_PORT

        model_path = (os.getenv("MODEL_PATH") or "").strip() or None
        hf_token = (os.getenv("HF_TOKEN") or "").strip() or None
        device = (os.getenv("DEVICE") or "auto").strip().lower()
        if device not in ("auto", "cpu", "cuda"):
            device = "auto"

        return cls(
            model_id=(os.getenv("MODEL_ID") or DEFAULT_MODEL_ID).strip(),
            model_path=model_path,
            confidence_threshold=threshold,
            max_image_size=max_image_size,
            host=(os.getenv("HOST") or DEFAULT_HOST).strip(),
            port=port,
            hf_token=hf_token,
            cors_origins=_parse_origins(os.getenv("CORS_ORIGINS")),
            device=device,
        )
