"""Response schemas for the AI service (shapes fixed by API_CONTRACT.md)."""

from __future__ import annotations

from pydantic import BaseModel, Field


class TopPrediction(BaseModel):
    label: str = Field(description="Raw model label, e.g. Tomato___Early_blight")
    crop: str = Field(description="Display crop name, e.g. Tomato")
    diseaseName: str = Field(description="Display disease name, e.g. Early Blight")
    confidence: float = Field(ge=0.0, le=1.0)


class PredictResponse(BaseModel):
    success: bool = True
    crop: str
    predictedDisease: str
    isHealthy: bool
    confidence: float = Field(ge=0.0, le=1.0)
    topPredictions: list[TopPrediction]
    model: str = Field(description="Model id or local path actually loaded")
    inferenceTimeMs: float = Field(ge=0.0)
    threshold: float = Field(ge=0.0, le=1.0)
    uncertain: bool = Field(
        description="True when confidence < threshold: best match only, "
        "not a confirmed diagnosis."
    )


class HealthResponse(BaseModel):
    status: str = Field(description="'ok' when the model is loaded, else 'degraded'")
    model: str
    modelLoaded: bool
    threshold: float
    device: str
    # Present only when loading failed; a short summary, never a stack
    # trace or any secret.
    error: str | None = None


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    success: bool = False
    error: ErrorDetail
