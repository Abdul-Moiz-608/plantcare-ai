# PlantCare AI — Testing Checklist

This is an honest verification checklist, **not** a record of passing tests.
Every item starts as `☐ To verify`. Only tick an item (change `☐` to `☑`
and note the date, environment, and evidence) after you have actually run
the command/steps and seen the expected result. In particular, live AI
inference can only be verified with the model downloaded / provider
configured **and** a real leaf image — automated tests, builds, and
compile-checks do not prove it.

Environments to record per run: local (Docker/pgAdmin Postgres, ai-service
or HF) and/or Vercel production URL. Note the commit SHA tested.

## Verified during initial build

Recorded by the build coordinator on 2026-12-25 from commands actually
executed in the build environment (Node 24, Python 3.12). Anything not
listed here was not verified.

| Check | Command / steps | Result | Date / environment |
|---|---|---|---|
| Server unit tests | `cd server && npm install && npm test` | 18/18 pass (label parsing 38 labels, file signatures, chatbot scoring, HF response parsing, pagination, seed safety) | 2026-12-25, build env |
| Client build | `cd client && npm install && npm run build` | Pass; main bundle 394.7 kB (129.4 gzip), Dashboard/recharts + jsPDF lazy chunks | 2026-12-25, build env |
| ai-service compile + unit tests | `python3 -m py_compile app/*.py tests/*.py && python3 -m unittest discover -s tests -t .` | Compile OK; 27/27 tests pass (labels, preprocessing). Torch/FastAPI not installed, model not downloaded | 2026-12-25, build env |
| API integration vs real Postgres | Ephemeral embedded PostgreSQL + `AUTO_MIGRATE=true SEED_ON_START=true`, scripted HTTP flow | Migration + seed (14 crops/38 diseases), register 201, login/me, crops/diseases lists, dashboard, report create/list, chat DB answer (`sourceType:database`) + unknown question (`sourceType:none`), health ok, logout then 401 — all passed. Found and fixed missing `session` table bug during this run | 2026-12-25, ephemeral local Postgres |
| Detection pipeline (stub AI) | Same DB + local stub `/predict` endpoint (test harness only, not shipped), `IMAGE_STORAGE=db` | Detection persisted with top-3, image streamed back, feedback, dashboard/distribution updated, admin route 403 for farmer, bad file signature 400. No-AI-configured detection returned 503 `AI_NOT_CONFIGURED` with nothing persisted | 2026-12-25, ephemeral local Postgres |
| Root JSON/YAML validity | `node -e JSON.parse(...)` on package.json/vercel.json; PyYAML on docker-compose/CI | Pass | 2026-12-25, build env |
| Live AI inference | Requires model download (ai-service) or served HF model + real leaf image | **Not run** — no torch/model weights in build env; verify per README before demo | — |
| Vercel deployment | Requires GitHub repo + Vercel connection + hosted DATABASE_URL | **Not run** — not connected yet | — |

## Authentication

- ☐ To verify — CSRF bootstrap: `GET /api/auth/csrf` returns
  `{success:true,data:{csrfToken}}` and sets a non-httpOnly `csrfToken`
  cookie. Steps: `curl -i http://localhost:5000/api/auth/csrf`
  (PowerShell: `Invoke-WebRequest http://localhost:5000/api/auth/csrf`).
- ☐ To verify — Register: fetch CSRF first, then
  `POST /api/auth/register {name,email,password}` with `X-CSRF-Token`
  header creates a `farmer` (never admin) and sets httpOnly
  `plantcare.sid`. Duplicate email is rejected with a structured error.
- ☐ To verify — Login/logout/me: `POST /api/auth/login` with correct
  credentials succeeds, wrong password fails without leaking which field
  was wrong; `GET /api/auth/me` returns the user (no `passwordHash`);
  `POST /api/auth/logout` ends the session and `/me` then returns 401.
- ☐ To verify — Profile & password: `PUT /api/auth/profile` updates
  name/email; `POST /api/auth/change-password` rejects a wrong current
  password and accepts the correct one; old password no longer logs in.
- ☐ To verify — Session persistence: refresh the client after login and
  confirm you stay logged in; restart the API server and confirm the
  Postgres-backed session still works (same `SESSION_SECRET`).

## Database

- ☐ To verify — Local Docker Postgres: `docker compose up -d`, wait for
  `(healthy)` in `docker compose ps`, then `npm run migrate && npm run seed`
  complete without errors.
- ☐ To verify — Local pgAdmin Postgres: database `plant_disease_db`
  exists, `.env` `DB_*` values match, migrate + seed succeed.
- ☐ To verify — Seed contents: `GET /api/crops` lists 14 crops;
  `GET /api/diseases?limit=50` lists the 38 PlantVillage classes including
  healthy ones, each linked to its crop; seed admin (if configured) can
  log in with role `admin`.
- ☐ To verify — Health reflects DB: `GET /api/health` shows
  `database.connected: true`; stop Postgres and confirm it reports
  disconnected/degraded instead of crashing or faking `ok`.
- ☐ To verify — Hosted DB (production): with `DATABASE_URL` +
  `AUTO_MIGRATE=true` + `SEED_ON_START=true` on Vercel, a fresh hosted
  database is initialised and seeded on first request; `/api/health`
  confirms the connection. (Requires hosted DATABASE_URL — not verifiable
  from code alone.)

## Detection (AI)

- ☐ To verify — No AI configured: unset `AI_SERVICE_URL` and `HF_TOKEN`,
  restart server, `POST /api/detections` with a leaf image returns HTTP
  503 code `AI_NOT_CONFIGURED` and **no** detection row is created
  (check `GET /api/detections` before/after).
- ☐ To verify — Local ai-service: start `ai-service/` (model download on
  first run), set `AI_SERVICE_URL=http://localhost:8000`, restart API,
  `GET /api/health` shows `ai.provider: "ai-service"`. Upload a real leaf
  image of a known PlantVillage class via the UI; confirm the returned
  crop/disease, confidence, top predictions, provider, and inference time
  are plausible, and the detection + image persist
  (`GET /api/detections/:id`, `GET /api/detections/:id/image`).
- ☐ To verify — Hugging Face option: check the model page first — is
  `mesabo/agri-plant-disease-resnet50` actually served by hf-inference?
  Set `HF_TOKEN` (and no `AI_SERVICE_URL`), upload a real leaf image, and
  record the real outcome. If upstream returns 404/not-served, confirm the
  API surfaces `502 AI_PROVIDER_ERROR` honestly rather than a fake result,
  and note that Option B is unavailable for this model.
- ☐ To verify — Uncertain path: upload an ambiguous/non-leaf/low-quality
  image (or temporarily raise `CONFIDENCE_THRESHOLD`) and confirm status
  `uncertain`, a warning is shown, and the UI does not present the best
  match as confirmed.
- ☐ To verify — Healthy class: upload a healthy leaf and confirm
  `isHealthy: true` handling and dashboard healthy count increments.
- ☐ To verify — Upload validation: non-image file, oversized file
  (> `MAX_FILE_SIZE`), missing `image` field, and unauthenticated upload
  are each rejected with structured errors; nothing is persisted.
- ☐ To verify — Ownership: user B cannot read/delete user A's detection
  or its image (403/404); admin can. Dashboard stats/recent/distribution
  reflect only the current user (admin `?scope=all` sees everything).

## Chatbot

- ☐ To verify — Database-first answer: ask about a seeded disease (e.g.
  symptoms of tomato early blight) with no LLM key configured; answer
  comes from the database (`sourceType: "database"`) and matches the
  seeded record.
- ☐ To verify — No verified information: ask something outside the
  database with no LLM configured; reply explicitly says it has no
  verified information (`sourceType: "none"`) and invents no pesticide or
  dosage.
- ☐ To verify — LLM fallback: set `LLM_PROVIDER=groq` + `GROQ_API_KEY`
  (then repeat with `gemini` + `GEMINI_API_KEY` if used), restart, confirm
  `chatbot.configured` in `/api/health`, ask an out-of-database question,
  and confirm `sourceType: "llm"` with sensible, non-dosage-inventing
  content. (Requires a real LLM key.)
- ☐ To verify — Sessions: create/list/delete chat sessions, send messages,
  confirm history persists per user and another user cannot read it.

## Frontend

- ☐ To verify — Dev run: `npm run dev` serves the client at
  `http://localhost:5173`, `/api` proxy reaches the server on `:5000`, and
  register → login → dashboard flow works in the browser.
- ☐ To verify — Production build: `npm run build` succeeds and produces
  `client/dist`; no build warnings that indicate broken imports/routes.
- ☐ To verify — Core pages: crops list/detail, diseases list/detail with
  filters (`cropId`, `severity`, `isHealthy`, search), detection upload +
  result + history, reports create/list, feedback submit, chat UI, admin
  pages hidden/blocked for farmers.
- ☐ To verify — Error/empty states: AI not configured (503), uncertain
  result, empty history, and failed login each show clear UI states — no
  placeholder/fake data anywhere.
- ☐ To verify — Vercel deployment: import repo (Framework: Other), set env
  vars per README, deploy, open the live URL, confirm SPA routing
  (deep-link refresh works), `/api/health` responds, login cookie sticks
  over HTTPS, and a push to the production branch auto-deploys.
  (Requires Vercel connection + hosted DATABASE_URL + AI provider.)

## Security

- ☐ To verify — CSRF enforced: a POST without `X-CSRF-Token` (or with a
  wrong token) is rejected, including register/login; the same request
  with the correct token + cookie succeeds.
- ☐ To verify — AuthZ: farmer gets 403 on `POST /api/crops`,
  `POST /api/diseases`, and all `/api/admin/*`; admin succeeds; admin
  cannot delete themselves via `DELETE /api/admin/users/:id`.
- ☐ To verify — No secret leakage: `/api/health` and all API responses
  contain no `passwordHash`, tokens, `DATABASE_URL`, or `SESSION_SECRET`;
  `.env` is git-ignored (`git status` clean after creating it) and only
  `.env.example` placeholders are committed.
- ☐ To verify — CORS/cookies in production: `CLIENT_URL` is the exact
  production origin (no wildcard), session cookie is httpOnly (and secure
  over HTTPS), and cross-origin credentialed requests from other origins
  are rejected.
- ☐ To verify — CI: push a branch / open a PR and confirm
  `.github/workflows/ci.yml` runs server tests, client build, and the
  ai-service Python compile-check on Node 20.

## Notes / evidence log

Record each verification run here: date, commit SHA, environment
(local/Vercel URL), AI provider used, leaf image used for inference, and
the observed result. Do not delete failed results — note the fix and
re-verify.
