# PlantCare AI service — CPU inference image.
#
# Build:  docker build -t plantcare-ai-service .
# Run:    docker run --rm -p 8000:8000 plantcare-ai-service
#         (model downloads from Hugging Face on first start; mount a
#          volume at /app/.cache/huggingface to persist it, or bake a
#          local model into ./models and set MODEL_PATH=/app/models/<dir>)
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/.cache/huggingface \
    HOST=0.0.0.0 \
    PORT=8000

WORKDIR /app

# libgomp1: OpenMP runtime used by PyTorch CPU wheels.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./

# Install CPU-only torch first (the default PyPI Linux wheel bundles CUDA
# and is several GB). requirements.txt pins the same version, so the
# second install leaves it in place.
RUN pip install --no-cache-dir torch==2.5.1 \
        --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY models ./models

# Run unprivileged; the HF cache dir must be writable for model downloads.
RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /app/.cache/huggingface \
    && chown -R appuser:appuser /app
USER appuser

EXPOSE 8000

# /health returns 200 even when degraded (modelLoaded: false), so this
# checks liveness of the HTTP service, not model readiness. Check the
# JSON body for readiness.
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s --retries=3 \
    CMD python -c "import os,urllib.request; urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT','8000')}/health\", timeout=4)"

# Shell form so hosting platforms can inject $PORT (e.g. Render, HF Spaces).
CMD ["sh", "-c", "exec uvicorn app.main:app --host ${HOST:-0.0.0.0} --port ${PORT:-8000}"]
