"""PlantCare AI service: FastAPI app exposing GET /health and POST /predict.

Run locally with::

    uvicorn app.main:app --host 0.0.0.0 --port 8000

The model is loaded once in the lifespan handler. If loading fails the
service still starts: ``/health`` reports ``modelLoaded: false`` with an
error summary and ``/predict`` returns ``503 MODEL_NOT_LOADED``.
Predictions are never fabricated.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import Settings
from .predictor import ModelNotLoadedError, Predictor
from .preprocessing import ImageValidationError, validate_and_load_image
from .schemas import (
    ErrorDetail,
    ErrorResponse,
    HealthResponse,
    PredictResponse,
    TopPrediction,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

# HTTP status per image-validation error code.
_IMAGE_ERROR_STATUS = {
    "EMPTY_FILE": 400,
    "INVALID_IMAGE": 400,
    "IMAGE_TOO_LARGE": 413,
    "UNSUPPORTED_IMAGE_FORMAT": 415,
}


class ApiError(Exception):
    """An error that maps directly onto the structured error envelope."""

    def __init__(self, status_code: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    body = ErrorResponse(error=ErrorDetail(code=code, message=message))
    return JSONResponse(status_code=status_code, content=body.model_dump())


def create_app(
    settings: Settings | None = None,
    predictor: Predictor | None = None,
) -> FastAPI:
    settings = settings or Settings.from_env()
    predictor = predictor or Predictor(settings)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        # Load once at startup. to_thread keeps the event loop free during
        # a potentially slow first-time model download; load() itself
        # never raises, so a failure leaves a degraded-but-up service.
        await asyncio.to_thread(predictor.load)
        yield

    app = FastAPI(
        title="PlantCare AI Service",
        description=(
            "Plant leaf disease classification (ResNet50, 38 PlantVillage "
            "classes). Low-confidence results are flagged `uncertain` and "
            "must not be presented as a confirmed diagnosis."
        ),
        version="1.0.0",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.predictor = predictor

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    # ------------------------------------------------------------------
    # Structured errors: {success: false, error: {code, message}}
    # ------------------------------------------------------------------
    @app.exception_handler(ApiError)
    async def _api_error_handler(_request: Request, exc: ApiError) -> JSONResponse:
        return _error_response(exc.status_code, exc.code, exc.message)

    @app.exception_handler(StarletteHTTPException)
    async def _http_error_handler(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        code = {
            404: "NOT_FOUND",
            405: "METHOD_NOT_ALLOWED",
            413: "IMAGE_TOO_LARGE",
        }.get(exc.status_code, "HTTP_ERROR")
        return _error_response(exc.status_code, code, str(exc.detail))

    @app.exception_handler(RequestValidationError)
    async def _validation_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        # e.g. missing multipart 'file' field.
        first = exc.errors()[0] if exc.errors() else {}
        message = first.get("msg", "Request validation failed.")
        return _error_response(422, "VALIDATION_ERROR", message)

    @app.exception_handler(Exception)
    async def _unhandled_handler(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("Unhandled error")
        return _error_response(
            500, "INTERNAL_ERROR", "An unexpected error occurred."
        )

    # ------------------------------------------------------------------
    # Routes
    # ------------------------------------------------------------------
    @app.get("/", include_in_schema=False)
    async def root() -> dict:
        return {
            "success": True,
            "service": "plantcare-ai-service",
            "health": "/health",
            "predict": "/predict",
            "docs": "/docs",
        }

    @app.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        loaded = predictor.is_loaded
        return HealthResponse(
            status="ok" if loaded else "degraded",
            model=predictor.model_name,
            modelLoaded=loaded,
            threshold=settings.confidence_threshold,
            device=predictor.device,
            error=None if loaded else predictor.load_error,
        )

    @app.post("/predict", response_model=PredictResponse)
    async def predict(file: UploadFile = File(...)) -> PredictResponse:
        if not predictor.is_loaded:
            raise ApiError(
                503,
                "MODEL_NOT_LOADED",
                "The disease classification model is not loaded, so no "
                "prediction can be made. Check GET /health for details.",
            )

        # Read at most limit+1 bytes so an oversized upload cannot exhaust
        # memory before validation gets a chance to reject it.
        data = await file.read(settings.max_image_size + 1)
        if len(data) > settings.max_image_size:
            raise ApiError(
                413,
                "IMAGE_TOO_LARGE",
                f"Image exceeds the maximum allowed size of "
                f"{settings.max_image_size} bytes.",
            )

        def _run() -> PredictResponse:
            # CPU-bound decode + inference: runs in a worker thread.
            try:
                image = validate_and_load_image(data, settings.max_image_size)
            except ImageValidationError as exc:
                raise ApiError(
                    _IMAGE_ERROR_STATUS.get(exc.code, 400), exc.code, exc.message
                ) from exc
            try:
                result = predictor.predict(image, top_k=3)
            except ModelNotLoadedError as exc:
                raise ApiError(
                    503,
                    "MODEL_NOT_LOADED",
                    "The disease classification model is not loaded, so no "
                    "prediction can be made. Check GET /health for details.",
                ) from exc

            best = result.best
            return PredictResponse(
                success=True,
                crop=best.parsed.crop,
                predictedDisease=best.parsed.disease_name,
                isHealthy=best.parsed.is_healthy,
                confidence=best.confidence,
                topPredictions=[
                    TopPrediction(
                        label=item.label,
                        crop=item.parsed.crop,
                        diseaseName=item.parsed.disease_name,
                        confidence=item.confidence,
                    )
                    for item in result.top
                ],
                model=predictor.model_name,
                inferenceTimeMs=round(result.inference_time_ms, 2),
                threshold=settings.confidence_threshold,
                # Low confidence still returns the best match, clearly
                # flagged as uncertain rather than a confirmed diagnosis.
                uncertain=best.confidence < settings.confidence_threshold,
            )

        return await asyncio.to_thread(_run)

    return app


app = create_app()


if __name__ == "__main__":  # `python -m app.main`
    import uvicorn

    _settings = app.state.settings
    uvicorn.run(app, host=_settings.host, port=_settings.port)
