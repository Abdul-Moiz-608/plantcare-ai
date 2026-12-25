# PlantCare AI Service

FastAPI inference service for PlantCare AI. It classifies a plant leaf
photo into one of 38 PlantVillage crop/disease classes using a PyTorch
ResNet50 model loaded through Hugging Face Transformers, and returns the
top-3 predictions with confidences.

The service never fabricates a prediction: if the model cannot be loaded,
`GET /health` reports `modelLoaded: false` with an error summary and
`POST /predict` returns `503 MODEL_NOT_LOADED`. Predictions below the
confidence threshold are still returned (best match) but flagged
`uncertain: true` — they are not a confirmed diagnosis.

## Stack

- Python 3.11 or 3.12 (recommended; PyTorch wheels lag brand-new Pythons)
- FastAPI + Uvicorn, PyTorch, Hugging Face Transformers, Pillow, NumPy,
  Pydantic (see `requirements.txt` for pinned versions)

## Setup

### Windows (PowerShell)

```powershell
cd ai-service
py -3.11 -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip

# CPU-only PyTorch first (the default Windows wheel is also large);
# requirements.txt pins the same version so it will be left in place.
pip install torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt

Copy-Item .env.example .env
```

If PowerShell blocks the activation script, run
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` in that
terminal first.

### Linux / macOS

```bash
cd ai-service
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip

# CPU-only PyTorch first: on Linux the default PyPI wheel bundles CUDA
# and is several GB. requirements.txt pins the same version, so the
# second install leaves the CPU build in place.
pip install torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt

cp .env.example .env
```

On Apple Silicon the CPU index above is not applicable — install the
default `torch` wheel from PyPI instead (`pip install -r requirements.txt`
alone) and it will use the MPS/CPU build for your platform.

## Configuration

All settings come from environment variables (or `.env`); see
`.env.example` for the annotated list.

| Variable | Default | Meaning |
| --- | --- | --- |
| `MODEL_ID` | `mesabo/agri-plant-disease-resnet50` | Hugging Face model id to download/load |
| `MODEL_PATH` | _(empty)_ | Local model directory; overrides `MODEL_ID`, no download |
| `CONFIDENCE_THRESHOLD` | `0.60` | Below this confidence, `uncertain: true` |
| `MAX_IMAGE_SIZE` | `10485760` | Max upload size in bytes (10 MiB) |
| `HOST` / `PORT` | `0.0.0.0` / `8000` | Bind address for `python -m app.main` |
| `HF_TOKEN` | _(empty)_ | Optional; only for gated/private Hub models. Keep secret |
| `CORS_ORIGINS` | `*` | Comma-separated browser origins; restrict in production |
| `DEVICE` | `auto` | `auto` (CUDA if available, else CPU), `cpu`, or `cuda` |

## Run

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
# or, using HOST/PORT from .env:
python -m app.main
```

The model and its image processor are loaded **once at startup**. On
first run the weights are downloaded from Hugging Face into the local HF
cache (`~/.cache/huggingface`, or `HF_HOME`); subsequent starts reuse
the cache. Startup therefore takes a while on first run — watch the logs
for `Model loaded: ...` or check `/health`.

Interactive API docs: <http://localhost:8000/docs>

## API

### `GET /health`

```bash
curl http://localhost:8000/health
```

```json
{
  "status": "ok",
  "model": "mesabo/agri-plant-disease-resnet50",
  "modelLoaded": true,
  "threshold": 0.6,
  "device": "cpu",
  "error": null
}
```

If the model failed to load, `status` is `"degraded"`,
`modelLoaded` is `false`, and `error` contains a short summary. The
endpoint still returns HTTP 200 so callers can read the state; treat
`modelLoaded` (not the HTTP status) as the readiness signal.

### `POST /predict`

Multipart form upload, field name **`file`**. Accepted formats: JPEG,
PNG, WebP (verified from the file bytes, not the filename). EXIF
orientation is applied and the image is converted to RGB before the
model's own `AutoImageProcessor` preprocessing.

```bash
curl -X POST http://localhost:8000/predict -F "file=@leaf.jpg"
```

PowerShell (note `curl.exe`, not the `curl` alias):

```powershell
curl.exe -X POST http://localhost:8000/predict -F "file=@leaf.jpg"
```

Response shape (values below are illustrative of the shape only, not a
real prediction):

```json
{
  "success": true,
  "crop": "Tomato",
  "predictedDisease": "Early Blight",
  "isHealthy": false,
  "confidence": 0.87,
  "topPredictions": [
    {"label": "Tomato___Early_blight", "crop": "Tomato", "diseaseName": "Early Blight", "confidence": 0.87},
    {"label": "Tomato___Late_blight", "crop": "Tomato", "diseaseName": "Late Blight", "confidence": 0.08},
    {"label": "Tomato___healthy", "crop": "Tomato", "diseaseName": "Healthy", "confidence": 0.02}
  ],
  "model": "mesabo/agri-plant-disease-resnet50",
  "inferenceTimeMs": 123.45,
  "threshold": 0.6,
  "uncertain": false
}
```

- `topPredictions` holds up to 3 entries, best first, with raw model
  `label` plus parsed display `crop` / `diseaseName`.
- `uncertain: true` means `confidence < threshold`: the best match is
  returned for review but must not be presented as confirmed.
- `isHealthy` is true when the best-matching class is a `healthy` class.

### Errors

All errors use one envelope: `{"success": false, "error": {"code": "...", "message": "..."}}`

| HTTP | Code | When |
| --- | --- | --- |
| 400 | `EMPTY_FILE` / `INVALID_IMAGE` | Empty upload, or bytes are not a readable image |
| 413 | `IMAGE_TOO_LARGE` | Upload exceeds `MAX_IMAGE_SIZE` (or pixel limit) |
| 415 | `UNSUPPORTED_IMAGE_FORMAT` | Image is not JPEG/PNG/WebP (e.g. GIF) |
| 422 | `VALIDATION_ERROR` | Multipart `file` field missing |
| 503 | `MODEL_NOT_LOADED` | Model failed to load; no prediction is made |
| 500 | `INTERNAL_ERROR` | Unexpected failure |

## Model notes

- **Model:** `mesabo/agri-plant-disease-resnet50` (configurable via
  `MODEL_ID` / `MODEL_PATH`) — a ResNet50 image classifier for the 38
  PlantVillage classes (14 crops: apple, blueberry, cherry, corn/maize,
  grape, orange, peach, bell pepper, potato, raspberry, soybean,
  squash, strawberry, tomato; each crop has one `healthy` class plus its
  disease classes where applicable).
- **Licence:** Apache-2.0, per the model card.
- **Accuracy:** the model card claims 95%+ accuracy on a PlantVillage
  test set. That figure is the card's claim only — it has **not** been
  independently validated by this project, and it should not be quoted
  as this service's real-world accuracy.
- **Domain-gap limitation:** PlantVillage images are lab-style photos of
  single leaves on plain backgrounds. Real field photos (cluttered
  backgrounds, multiple leaves, varied lighting, other growth stages,
  diseases outside the 38 classes) are out of distribution, so
  real-world performance will be lower and mistakes are expected. The
  model can only ever answer with one of its 38 classes, even for a
  plant/disease it has never seen. Treat output as decision support,
  check low-confidence (`uncertain`) results manually, and confirm
  important diagnoses with a local agricultural extension service.
- Labels are read dynamically from `model.config.id2label` at load time
  and parsed into crop/disease display names by `app/labels.py`, so a
  compatible replacement model with the same label style works without
  code changes.

## Tests

Lightweight tests cover label parsing (all 38 canonical labels) and
image preprocessing (format validation, EXIF transpose, RGB conversion).
They need only the standard library + Pillow — no PyTorch, no model
download:

```bash
python -m unittest discover -s tests -t . -v
```

They are also collectable by `pytest` if you have it installed.

## Deployment notes

General: the process needs enough RAM for PyTorch + ResNet50 (allow
~1–2 GB), CPU inference is fine for low traffic, and the first start
downloads the model unless you provide `MODEL_PATH` or a warm HF cache.
Set `CORS_ORIGINS` to your frontend origin in production and keep any
`HF_TOKEN` in the platform's secret store, never in the repo.

### Docker

```bash
docker build -t plantcare-ai-service .
docker run --rm -p 8000:8000 plantcare-ai-service
```

The image installs CPU-only PyTorch, runs as a non-root user, honours
`$PORT`, and health-checks `/health`. To avoid re-downloading the model
on every container start, mount a volume at `/app/.cache/huggingface`
or bake a local model into `models/` and set
`MODEL_PATH=/app/models/<model-dir>`.

### Render

- Create a **Web Service** from this directory, either with the Docker
  runtime (uses the `Dockerfile`) or a Python environment with build
  command `pip install torch==2.5.1 --index-url https://download.pytorch.org/whl/cpu && pip install -r requirements.txt`
  and start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- Set the health check path to `/health`.
- Free/small instances may be too memory-constrained or slow to cold
  start (model download + load); pick an instance with at least ~2 GB
  RAM, and consider a persistent disk mounted at the HF cache
  (`HF_HOME`) so restarts skip the download.
- Point the Express server's `AI_SERVICE_URL` at the service URL.

### Hugging Face Spaces

- Create a **Docker** Space and push this directory (including the
  `Dockerfile`). Spaces route traffic to the port declared as `app_port`
  in the Space README metadata — set `app_port: 8000`, or set the
  `PORT` variable to `7860` and `app_port: 7860` to match the Spaces
  convention. The container already binds `0.0.0.0:$PORT`.
- CPU Basic hardware is enough to run the model; expect a slow first
  build/start while dependencies install and weights download.
- Add `HF_TOKEN` as a Space secret only if you switch to a gated model.
