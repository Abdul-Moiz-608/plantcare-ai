"""Model loading and inference.

The model and its image processor are loaded exactly once at service
startup (see the lifespan handler in ``app.main``) and reused for every
request. PyTorch / Transformers are imported lazily inside :meth:`load`
so that:

* the HTTP service still starts (and reports ``modelLoaded: false`` on
  ``/health``) if the ML stack or the model weights are unavailable, and
* lightweight modules/tests never need the heavy dependencies.

Predictions are never fabricated: if the model is not loaded,
:meth:`predict` raises :class:`ModelNotLoadedError` and the API returns
``503 MODEL_NOT_LOADED``.
"""

from __future__ import annotations

import logging
import os
import threading
import time
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

from .config import Settings
from .labels import CANONICAL_LABELS, ParsedLabel, parse_label

if TYPE_CHECKING:  # pragma: no cover - typing only, no runtime import
    from PIL import Image

logger = logging.getLogger(__name__)


class ModelNotLoadedError(RuntimeError):
    """Raised when inference is requested but no model is loaded."""


@dataclass(frozen=True)
class ScoredLabel:
    label: str
    parsed: ParsedLabel
    confidence: float


@dataclass(frozen=True)
class PredictionResult:
    top: list[ScoredLabel]  # up to 3, best first
    inference_time_ms: float

    @property
    def best(self) -> ScoredLabel:
        return self.top[0]


class Predictor:
    """Owns the loaded model + processor for the process lifetime."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._model: Any = None
        self._processor: Any = None
        self._torch: Any = None
        self._id2label: dict[int, str] = {}
        self.device: str = "cpu"
        self.load_error: str | None = None
        # Inference is serialised: a single model instance is not
        # guaranteed thread-safe, and CPU inference gains nothing from
        # concurrent requests anyway.
        self._lock = threading.Lock()

    @property
    def model_name(self) -> str:
        return self.settings.model_source

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._processor is not None

    # ------------------------------------------------------------------
    # Loading
    # ------------------------------------------------------------------
    def load(self) -> bool:
        """Load processor + model once. Returns True on success.

        On any failure the error summary is stored for ``/health`` and
        False is returned; the service keeps running in degraded mode.
        """
        if self.is_loaded:
            return True
        source = self.settings.model_source
        try:
            import torch
            from transformers import (
                AutoImageProcessor,
                AutoModelForImageClassification,
            )

            self._torch = torch
            self.device = self._select_device(torch)

            # Only send a token for Hub downloads, not local directories.
            is_local = os.path.isdir(source)
            token = None if is_local else self.settings.hf_token
            kwargs: dict[str, Any] = {}
            if token:
                kwargs["token"] = token

            logger.info("Loading image processor from %s", source)
            processor = AutoImageProcessor.from_pretrained(source, **kwargs)
            logger.info("Loading model from %s (device=%s)", source, self.device)
            model = AutoModelForImageClassification.from_pretrained(
                source, **kwargs
            )
            model.to(self.device)
            model.eval()

            id2label = self._extract_id2label(model)
            if not id2label:
                raise RuntimeError(
                    "Model config has no usable id2label mapping; "
                    "refusing to guess class labels."
                )

            self._processor = processor
            self._model = model
            self._id2label = id2label
            self.load_error = None
            logger.info(
                "Model loaded: %s (%d classes, device=%s)",
                source,
                len(id2label),
                self.device,
            )
            return True
        except Exception as exc:  # ImportError, OSError (download), etc.
            self._model = None
            self._processor = None
            self._id2label = {}
            # Short summary only: exception type + first line. No stack
            # trace, no token, no filesystem paths beyond the model source
            # already exposed in /health.
            summary = str(exc).strip().splitlines()[0] if str(exc).strip() else ""
            self.load_error = f"{type(exc).__name__}: {summary}"[:300]
            logger.error("Model failed to load from %s: %s", source, self.load_error)
            return False

    def _select_device(self, torch: Any) -> str:
        preference = self.settings.device
        if preference == "cpu":
            return "cpu"
        cuda_available = bool(torch.cuda.is_available())
        if preference == "cuda":
            if cuda_available:
                return "cuda"
            logger.warning("DEVICE=cuda requested but CUDA is unavailable; using CPU")
            return "cpu"
        return "cuda" if cuda_available else "cpu"

    @staticmethod
    def _extract_id2label(model: Any) -> dict[int, str]:
        """Read labels dynamically from ``model.config.id2label``.

        Keys may be ints or strings depending on how the config was saved.
        Falls back to the 38 canonical PlantVillage labels only when the
        config has no mapping at all AND the classifier head has exactly
        38 outputs.
        """
        config = getattr(model, "config", None)
        raw = getattr(config, "id2label", None) or {}
        id2label: dict[int, str] = {}
        for key, value in dict(raw).items():
            try:
                id2label[int(key)] = str(value)
            except (TypeError, ValueError):
                continue
        if id2label:
            return id2label

        num_labels = getattr(config, "num_labels", None)
        if num_labels == len(CANONICAL_LABELS):
            logger.warning(
                "Model config has no id2label; falling back to the %d "
                "canonical PlantVillage labels in contract order.",
                len(CANONICAL_LABELS),
            )
            return dict(enumerate(CANONICAL_LABELS))
        return {}

    # ------------------------------------------------------------------
    # Inference
    # ------------------------------------------------------------------
    def predict(self, image: "Image.Image", top_k: int = 3) -> PredictionResult:
        """Run one image through the model and return the top-k labels.

        Preprocessing is exactly the model's own ``AutoImageProcessor``
        (resize / rescale / normalise as the model card's config defines);
        no hand-rolled transforms are layered on top.
        """
        if not self.is_loaded:
            raise ModelNotLoadedError(
                self.load_error or "Model is not loaded."
            )
        torch = self._torch
        started = time.perf_counter()
        with self._lock:
            inputs = self._processor(images=image, return_tensors="pt")
            inputs = {
                key: value.to(self.device) if hasattr(value, "to") else value
                for key, value in inputs.items()
            }
            with torch.no_grad():
                outputs = self._model(**inputs)
            logits = outputs.logits[0]
            probabilities = torch.softmax(logits, dim=-1)
            k = max(1, min(top_k, int(probabilities.shape[-1])))
            top_probs, top_indices = torch.topk(probabilities, k=k)

        top: list[ScoredLabel] = []
        for prob, index in zip(top_probs.tolist(), top_indices.tolist()):
            label = self._id2label.get(int(index), f"class_{int(index)}")
            top.append(
                ScoredLabel(
                    label=label,
                    parsed=parse_label(label),
                    confidence=float(prob),
                )
            )
        elapsed_ms = (time.perf_counter() - started) * 1000.0
        return PredictionResult(top=top, inference_time_ms=elapsed_ms)
