# PlantCare AI — Architecture (short)

Companion to [API_CONTRACT.md](API_CONTRACT.md), which is the authoritative
shared build contract. This file only summarises components, the detection
data flow, and two design decisions (image storage fallback, AI provider
order).

## Components

| Component | Path | Role |
|---|---|---|
| React client | `client/` | Vite SPA. API base `VITE_API_URL || '/api'`; dev proxy `/api -> http://localhost:5000`. Fetches CSRF token on load, sends `X-CSRF-Token` on mutations, relies on the httpOnly session cookie. |
| Express API | `server/` | CommonJS. `server/app.js` exports the app (no `listen`, lazy DB init); `server/server.js` listens locally (default port 5000). Sequelize over PostgreSQL; sessions in Postgres via connect-pg-simple. |
| Vercel entry | `api/index.js` | `module.exports = require('../server/app')`. Vercel rewrites `/api/(.*)` to this function (Express sees the original path) and everything else to the SPA `index.html`. |
| AI service (optional) | `ai-service/` | FastAPI service exposing `POST /predict` (multipart `file`). Runs the model locally; weights download on first use and are never committed. |
| Database | PostgreSQL | Users, crops, diseases (+ symptoms/treatments), detections, reports, chat, feedback, `session`, and `stored_images` when images live in the DB. Local: Docker/pgAdmin `plant_disease_db`. Production: hosted (Neon/Supabase) via `DATABASE_URL`. |

```mermaid
flowchart LR
    B[Browser] --> C[client SPA]
    C -->|/api + cookie + CSRF| E[Express server/app]
    E --> DB[(PostgreSQL)]
    E -->|AI_SERVICE_URL| AI[FastAPI ai-service]
    E -->|HF_TOKEN| HF[HF Inference router]
    E -->|optional| LLM[Groq / Gemini]
```

## Detection data flow

1. Authenticated user uploads a leaf image (`POST /api/detections`,
   multipart field `image`, CSRF header required).
2. Express validates auth, CSRF, file type/size, then sends the image to
   the configured AI provider (order below).
3. Provider returns ranked labels + confidences. Express normalises each
   label (lowercase, strip punctuation/underscores; aliases such as
   maize=corn, bell pepper=pepper bell) and matches it against seeded
   `Disease.modelLabel` values (the 38 PlantVillage classes).
4. If confidence < `CONFIDENCE_THRESHOLD` (default 0.60) the detection is
   stored as `status: "uncertain"` with a warning — best match linked, but
   never presented as confirmed. Otherwise `status: "completed"`.
5. Detection row (user, disease, crop, confidence, top predictions,
   provider, model, inference time, threshold) and the image are persisted;
   the client renders the result and links to the disease record.
   Images are served back owner/admin-only via
   `GET /api/detections/:id/image`.
6. If no AI provider is configured, step 2 short-circuits: HTTP 503
   `AI_NOT_CONFIGURED`, nothing persisted as a prediction. Predictions are
   never fabricated.

Chat follows a similar honesty rule: database retrieval first, optional
Groq/Gemini fallback second, explicit "no verified information"
(`sourceType: "none"`) otherwise.

## Image storage fallback rationale

`IMAGE_STORAGE=auto|local|db`:

- **Local development** can keep uploads on disk (`local:<file>` under
  `UPLOAD_DIR`) — simple, inspectable, no DB bloat.
- **Vercel** has an ephemeral, read-only-ish filesystem: files written by
  one function invocation may not exist for the next. So when
  `IMAGE_STORAGE=db` **or** `VERCEL=1`, images are stored in the Postgres
  `stored_images` table (`db:<id>`) and streamed from there. This trades
  some database size/performance for correctness with zero extra
  infrastructure (no S3/Blob account needed to deploy). If image volume
  grows, object storage would be the next step — the `imagePath` prefix
  scheme (`local:` / `db:`) leaves room for an `s3:`-style backend later.

## AI provider order

Express tries, in order:

1. **`AI_SERVICE_URL`** → `POST ${AI_SERVICE_URL}/predict`. Preferred when
   available: full control of model/version, no per-request third-party
   dependency, works offline after weights download. Requires running the
   FastAPI service somewhere the API can reach (localhost in dev; a real
   deployed URL in production).
2. **`HF_TOKEN`** → Hugging Face Inference router for `HF_MODEL_ID`
   (default `mesabo/agri-plant-disease-resnet50`). Zero local compute, but
   only works if hf-inference actually serves that model — check the model
   page. Upstream failures surface as `502 AI_PROVIDER_ERROR`.
3. **Neither** → `503 AI_NOT_CONFIGURED`. Deliberate fail-closed behaviour:
   a clear "not configured" beats a fake or guessed prediction.

`GET /api/health` reports which provider is configured/reachable so
misconfiguration is diagnosable without exposing secrets.
