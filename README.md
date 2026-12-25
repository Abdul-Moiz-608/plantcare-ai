# PlantCare AI 🌱

PlantCare AI is a full-stack web app that helps farmers and gardeners identify
plant leaf diseases from a photo. A user uploads a leaf image, an AI image
classification model predicts the most likely crop/disease (from the 38
PlantVillage classes), and the app shows the matched disease record —
symptoms, severity, and treatment guidance stored in the database — with an
honest confidence score. Low-confidence results are labelled **uncertain**,
never presented as confirmed. The app also includes a crop/disease library,
detection history, a dashboard, problem reports, feedback, an admin area, and
a chatbot that answers from the database first and only falls back to an LLM
(Groq or Gemini) when one is configured.

> **Honest status / what still needs configuration**
>
> This repository is the application code. It does **not** come with a live
> database, AI credentials, or a deployment. Before it can do real work you
> must configure:
>
> - a **hosted PostgreSQL** database (`DATABASE_URL`, e.g. Neon or Supabase)
>   for production, or a local Postgres for development;
> - an **AI provider**: either the local FastAPI `ai-service/` running
>   somewhere reachable (`AI_SERVICE_URL`) **or** a Hugging Face token
>   (`HF_TOKEN`) for a model that hf-inference actually serves. With neither,
>   detection returns HTTP `503 AI_NOT_CONFIGURED` **by design** — the app
>   never fabricates a prediction;
> - optionally an **LLM key** (`GROQ_API_KEY` or `GEMINI_API_KEY`) for chatbot
>   fallback answers;
> - a **Vercel project connected to this GitHub repository** if you want the
>   live deployment (steps below).
>
> **Live AI inference is not verified by installing this repo.** Verifying it
> requires downloading the model weights and running a real leaf image
> through the configured provider, then checking the returned label and
> confidence. See [TESTING.md](TESTING.md).

## Features

- **Leaf disease detection** — upload a leaf photo; get the predicted
  crop/disease, confidence, top predictions, and a link to the full disease
  record. Predictions below `CONFIDENCE_THRESHOLD` (default `0.60`) are
  returned with status `uncertain` and a warning.
- **Crop & disease library** — 14 crops and the 38 PlantVillage classes
  (healthy classes included), each disease with symptoms and treatments.
  Writes are admin-only.
- **Accounts & roles** — session-cookie auth (`farmer` / `admin`), profile
  editing, password change, CSRF protection on every mutation.
- **Dashboard** — per-user detection totals, healthy/diseased/uncertain
  counts, average confidence, recent detections, disease distribution.
  Admins can request `?scope=all`.
- **Reports** — users can report a problem (description, optional crop,
  optional image); admins review and update status.
- **Chatbot** — database-first retrieval over crops/diseases; optional
  Groq/Gemini fallback; otherwise an explicit "no verified information"
  reply. It does not invent pesticides or dosages.
- **Feedback** — 1–5 star rating + comment on detections.
- **Admin** — user management (role changes, deletion) and platform stats.
- **Health endpoint** — `GET /api/health` reports database, AI, and chatbot
  configuration/reachability without exposing secrets.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite (`client/`) |
| Backend | Node.js ≥ 18, Express (CommonJS), Sequelize (`server/`) |
| Database | PostgreSQL 16 (local Docker/pgAdmin, or hosted Neon/Supabase) |
| Sessions | `express-session` + `connect-pg-simple` (Postgres `session` table) |
| AI service (optional, local) | Python, FastAPI (`ai-service/`) |
| AI model | `mesabo/agri-plant-disease-resnet50` (ResNet50, 38 PlantVillage classes) via the local service or Hugging Face Inference |
| Chatbot LLM (optional) | Groq or Gemini |
| Deployment | Vercel (static client + `api/index.js` Express serverless function) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## Architecture

```mermaid
flowchart LR
    U[Browser] -->|React SPA| C[client/ Vite build]
    C -->|/api requests, session cookie + CSRF header| E[server/ Express app<br/>api/index.js on Vercel]
    E -->|Sequelize| DB[(PostgreSQL<br/>users, crops, diseases,<br/>detections, sessions, images)]
    E -->|1. AI_SERVICE_URL /predict| AI[ai-service/ FastAPI<br/>local model]
    E -->|2. HF_TOKEN router| HF[Hugging Face Inference<br/>mesabo/agri-plant-disease-resnet50]
    E -->|chat fallback, optional| LLM[Groq / Gemini]
```

ASCII fallback:

```
Browser (React SPA, client/)
   |  /api  (session cookie plantcare.sid + X-CSRF-Token header)
   v
Express API (server/app.js; on Vercel via api/index.js)
   |-- Sequelize ----------> PostgreSQL (data, sessions, stored images)
   |-- AI_SERVICE_URL -----> FastAPI ai-service/  (option A, local model)
   |-- HF_TOKEN -----------> Hugging Face Inference router (option B)
   |-- (neither) ----------> 503 AI_NOT_CONFIGURED (option C, by design)
   `-- GROQ/GEMINI key ----> LLM chat fallback (optional, DB-first)
```

Detection flow: upload → Express validates auth/CSRF/file → image sent to the
configured AI provider → returned label is normalised and matched to a seeded
`Disease.modelLabel` → detection (image, confidence, top predictions, status)
is persisted → client displays the result, flagging `uncertain` results.
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the shared build contract
in [docs/API_CONTRACT.md](docs/API_CONTRACT.md).

## Folder structure

```
plantcare-ai/
├── api/
│   └── index.js            # Vercel serverless entry: exports server/app
├── client/                 # React + Vite frontend
├── server/                 # Express API (app.js exports app; server.js listens)
├── ai-service/             # Optional local FastAPI inference service
├── docs/
│   ├── API_CONTRACT.md     # Shared build contract (routes, env vars, rules)
│   └── ARCHITECTURE.md     # Components, data flow, storage/provider rationale
├── .github/workflows/ci.yml
├── docker-compose.yml      # Local-dev Postgres only
├── vercel.json             # Vercel build/rewrites/function config
├── .env.example            # All server variables, placeholders only
├── package.json            # Root scripts (dev/build/start/migrate/seed/test)
├── README.md
└── TESTING.md              # Honest verification checklist
```

## Prerequisites

- **Node.js ≥ 18** (CI uses Node 20) and npm.
- **PostgreSQL** — either Docker (for the compose file) or a local install
  managed with pgAdmin.
- **Python 3.11+** — only if you run the local `ai-service/` (Option A).
- Optional accounts: Hugging Face (Option B), Groq or Gemini (chatbot),
  Neon/Supabase + Vercel (production deployment).

Check your versions:

Windows PowerShell:

```powershell
node --version; npm --version; python --version; docker --version
```

Linux / macOS:

```bash
node --version && npm --version && python3 --version && docker --version
```

## Quick start (local development)

### 1. Clone and enter the project

Windows PowerShell:

```powershell
git clone https://github.com/<your-username>/plantcare-ai.git
Set-Location plantcare-ai
```

Linux / macOS:

```bash
git clone https://github.com/<your-username>/plantcare-ai.git
cd plantcare-ai
```

### 2. Start PostgreSQL

**Option 1 — Docker Compose (easiest).** Creates database
`plant_disease_db`, user/password `plantcare` / `plantcare` (local-only
placeholders), on port `5432`, with a named volume and healthcheck.

Windows PowerShell / Linux / macOS (same command):

```powershell
docker compose up -d
docker compose ps        # wait until the db service reports (healthy)
```

**Option 2 — Local PostgreSQL with pgAdmin.**

1. Install PostgreSQL 16 and pgAdmin, and make sure the PostgreSQL service
   is running.
2. In pgAdmin, connect to your local server (usually host `localhost`,
   port `5432`, user `postgres`).
3. Create a login role: right-click **Login/Group Roles → Create**, name it
   `plantcare`, set a password on the **Definition** tab, and enable
   **Can login?** on the **Privileges** tab.
4. Create the database: right-click **Databases → Create → Database**, name
   it exactly `plant_disease_db`, and set the owner to `plantcare`.
5. Put the same user/password in your `.env` (`DB_USER` / `DB_PASSWORD`).
   If you prefer your existing `postgres` user, set `DB_USER=postgres` and
   its password instead — just keep `.env` consistent with pgAdmin.

### 3. Configure environment variables

Copy the root example file to `server/.env` (the Express server loads
`dotenv` from its own folder), then edit `server/.env` with your real local values
(database password, a long random `SESSION_SECRET`, and optionally the AI /
LLM settings described later). Never commit any `.env` file.

Windows PowerShell:

```powershell
Copy-Item .env.example server\.env
notepad server\.env
```

Linux / macOS:

```bash
cp .env.example server/.env
nano server/.env   # or your editor of choice
```

Generate a session secret:

Windows PowerShell:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Linux / macOS:

```bash
openssl rand -base64 48
```

For local Docker Postgres the defaults already match
(`DB_NAME=plant_disease_db`, `DB_USER=plantcare`, `DB_PASSWORD=plantcare`
— set `DB_PASSWORD=plantcare` in `server/.env` to match compose; it is a
throwaway local credential only).

### 4. Install dependencies

Root (installs `concurrently` for the combined dev script), server, and
client:

Windows PowerShell / Linux / macOS (same commands):

```powershell
npm install
npm --prefix server install
npm --prefix client install
```

### 5. Migrate and seed the database

Creates the tables, then seeds the 14 crops, 38 PlantVillage disease
classes, symptoms/treatments, and (if `ADMIN_EMAIL` / `ADMIN_PASSWORD` are
set in `.env`) an admin user.

Windows PowerShell / Linux / macOS (same commands):

```powershell
npm run migrate
npm run seed
```

### 6. Run in development

Everything together (Express on `http://localhost:5000`, Vite client on
`http://localhost:5173`, with `/api` proxied to the server):

Windows PowerShell / Linux / macOS (same command):

```powershell
npm run dev
```

Or run each service in its own terminal:

Windows PowerShell:

```powershell
# Terminal 1 — API server
npm run dev:server
# Terminal 2 — React client
npm run dev:client
# Terminal 3 (optional) — local AI service, see "AI options" below
```

Linux / macOS:

```bash
# Terminal 1 — API server
npm run dev:server
# Terminal 2 — React client
npm run dev:client
# Terminal 3 (optional) — local AI service, see "AI options" below
```

Then open <http://localhost:5173>, register an account, and check
<http://localhost:5000/api/health> to see database/AI/chatbot status.

Production-style local run (build the client, start only the server):

Windows PowerShell / Linux / macOS (same commands):

```powershell
npm run build
npm start
```

## AI options (disease detection)

The Express server tries providers **in this order** and never fabricates a
result:

### Option A — Local FastAPI ai-service (recommended for local dev)

Runs the model on your machine. First start downloads the model weights
(`mesabo/agri-plant-disease-resnet50` by default) — this can take a while
and needs disk space and network access; weights are git-ignored and must
not be committed.

Windows PowerShell:

```powershell
Set-Location ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Linux / macOS:

```bash
cd ai-service
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Then set in `server/.env`:

```ini
AI_SERVICE_URL=http://localhost:8000
```

and restart the API server. Verify with `GET /api/health`
(`ai.provider` should be `ai-service`) and then a real leaf image upload.
**Until you have done that upload, live inference is unverified.**

### Option B — Hugging Face Inference (`HF_TOKEN`)

No local Python needed. Create a token at
<https://huggingface.co/settings/tokens> and set:

```ini
HF_TOKEN=hf_your_token_here
HF_MODEL_ID=mesabo/agri-plant-disease-resnet50
```

The server posts the raw image bytes to
`https://router.huggingface.co/hf-inference/models/<HF_MODEL_ID>`.

> ⚠️ **Caveat:** a model is only callable this way if Hugging Face's
> hf-inference actually serves it. Check the model page
> (<https://huggingface.co/mesabo/agri-plant-disease-resnet50>) for an
> Inference API / "Deploy" availability indicator before relying on this
> option. If the model is not served, requests fail upstream and the API
> surfaces that honestly as `502 AI_PROVIDER_ERROR` — switch to Option A or
> pick a served model via `HF_MODEL_ID` (its labels must still match the
> seeded PlantVillage `modelLabel`s).

### Option C — No AI configured

With neither `AI_SERVICE_URL` nor `HF_TOKEN` set, `POST /api/detections`
returns **HTTP 503, code `AI_NOT_CONFIGURED`**, and nothing is persisted as
a prediction. This is deliberate: the rest of the app (library, reports,
chatbot database answers, dashboard) still works, but detection is disabled
until a provider is configured.

## Chatbot configuration (Groq / Gemini)

The chatbot answers from the crop/disease database first. Only when no
verified database answer exists does it use an LLM, and only if configured;
otherwise it replies explicitly that it has no verified information
(`sourceType: "none"`). It must not invent pesticides or dosages — chemical
advice is always "follow the product label and your local extension
service".

Configure **one** provider in `server/.env`:

```ini
# Groq
LLM_PROVIDER=groq
GROQ_API_KEY=your_groq_key_here
LLM_MODEL=

# …or Gemini
LLM_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_key_here
LLM_MODEL=
```

Set `LLM_MODEL` to a model your key has access to, or leave it empty to use
the server's default for that provider (verify the default in the server
configuration — provider model catalogues change). Restart the server after
changing these, and confirm via `GET /api/health` (`chatbot.configured`).

## Deployment to Vercel

Production shape: Vercel serves the static React build (`client/dist`) and
runs the Express app as a serverless function (`api/index.js`, which simply
exports `server/app`). `vercel.json` already defines the install/build
commands, output directory, `/api/(.*)` → function rewrite, SPA fallback
rewrite, and a 60-second function duration. Because Vercel's filesystem is
ephemeral, images are stored in Postgres (`IMAGE_STORAGE=db`), and the
database must be hosted (Neon, Supabase, …) — local Docker/pgAdmin Postgres
is **not** reachable from Vercel.

### Step by step

1. **Push this repository to GitHub** (if it isn't already).
2. **Create a hosted Postgres** (e.g. a free Neon or Supabase project) and
   copy its connection string. This becomes `DATABASE_URL`. Most hosted
   providers require SSL, so also set `DATABASE_SSL=true` unless the
   connection string already forces it.
3. **Import the repo into Vercel**: Vercel dashboard → **Add New → Project**
   → import the GitHub repository. Set **Framework Preset: Other** (the
   committed `vercel.json` provides install/build/output settings; do not
   override them in the dashboard).
4. **Add environment variables** (Project → Settings → Environment
   Variables), for Production (and Preview if you want previews to work):

   | Variable | Value / notes |
   |---|---|
   | `DATABASE_URL` | Hosted Postgres connection string (Neon/Supabase). **Required.** |
   | `DATABASE_SSL` | `true` for most hosted providers |
   | `SESSION_SECRET` | Long random secret (generate as above). **Required.** |
   | `NODE_ENV` | `production` |
   | `AUTO_MIGRATE` | `true` — initialises a fresh hosted DB on first run |
   | `SEED_ON_START` | `true` — seeds crops/diseases (and admin, if set) |
   | `IMAGE_STORAGE` | `db` — required on Vercel's ephemeral filesystem |
   | `CLIENT_URL` | Your production URL, e.g. `https://your-app.vercel.app` (update after first deploy if the domain changes) |
   | `AI_SERVICE_URL` | URL of a **deployed** ai-service, if you host one (a `localhost` URL will not work from Vercel) |
   | `HF_TOKEN` | Alternative to `AI_SERVICE_URL` (see Option B caveat) |
   | `HF_MODEL_ID` | `mesabo/agri-plant-disease-resnet50` (or your served model) |
   | `CONFIDENCE_THRESHOLD` | `0.60` |
   | `LLM_PROVIDER` | `groq` or `gemini` (optional) |
   | `GROQ_API_KEY` / `GEMINI_API_KEY` | Matching LLM key (optional) |
   | `LLM_MODEL` | Optional; empty = server default |
   | `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Optional seed admin; use a strong password and change it after first login |

   You need **at least one** of `AI_SERVICE_URL` (reachable from the
   internet) or `HF_TOKEN`, otherwise detection returns
   `503 AI_NOT_CONFIGURED` in production too.
5. **Deploy.** Vercel builds the client and the `api/index.js` function.
6. **Verify**: open the deployment URL, register/login, and visit
   `https://your-app.vercel.app/api/health` — `database.connected` should be
   `true` and `ai.configured` should reflect your provider. Then upload a
   real leaf image to verify live inference end-to-end (model download /
   provider availability can only be proven this way).
7. **Updates**: once the GitHub repo is connected, **every push to the
   production branch auto-deploys**, so you can check each update directly
   on the Vercel URL. Pull requests get Preview deployments. Changing an
   environment variable requires a redeploy to take effect.

## API documentation

Base URL: `/api` (locally `http://localhost:5000/api`; the Vite dev server
proxies `/api` from `http://localhost:5173`). The client uses
`VITE_API_URL || '/api'`.

**Envelope:** success → `{ "success": true, "data": …, "meta": {…} }`
(`meta` only for paginated lists: `page, limit, total, totalPages`; query
params `page, limit, search, sort, order` plus resource filters).
Error → `{ "success": false, "error": { "code", "message", "details" } }`.

**Auth & CSRF:** session cookie `plantcare.sid` (httpOnly, Postgres-backed).
Fetch `GET /api/auth/csrf` first (sets the `csrfToken` cookie and returns
the token), then send header `X-CSRF-Token` on **every** non-GET request —
including register/login. "Auth" below = logged in; "Admin" = role `admin`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Status of DB, AI provider, chatbot (no secrets) |
| GET | `/api/auth/csrf` | Public | Get CSRF token (+ cookie) |
| POST | `/api/auth/register` | Public + CSRF | `{name,email,password}`; role is always `farmer` |
| POST | `/api/auth/login` | Public + CSRF | `{email,password}` |
| POST | `/api/auth/logout` | Auth | End session |
| GET | `/api/auth/me` | Auth | Current user |
| PUT | `/api/auth/profile` | Auth | Update `{name,email}` |
| POST | `/api/auth/change-password` | Auth | `{currentPassword,newPassword}` |
| GET | `/api/crops` | Public | List crops (paginated/search) |
| GET | `/api/crops/:id` | Public | One crop |
| POST | `/api/crops` | Admin | Create crop |
| PUT | `/api/crops/:id` | Admin | Update crop |
| DELETE | `/api/crops/:id` | Admin | Delete crop |
| GET | `/api/diseases` | Public | List diseases; filters `cropId,severity,isHealthy,search` |
| GET | `/api/diseases/:id` | Public | One disease with symptoms + treatments |
| POST | `/api/diseases` | Admin | Create disease |
| PUT | `/api/diseases/:id` | Admin | Update disease |
| DELETE | `/api/diseases/:id` | Admin | Delete disease |
| POST | `/api/detections` | Auth | Multipart field `image`; runs AI detection (503 if no AI configured) |
| GET | `/api/detections` | Auth | Own detections (admin: all); filters `status,search` |
| GET | `/api/detections/:id` | Owner/Admin | One detection |
| DELETE | `/api/detections/:id` | Owner/Admin | Delete detection |
| GET | `/api/detections/:id/image` | Owner/Admin | Streamed uploaded image |
| POST | `/api/reports` | Auth | Multipart `description`, optional `cropId`, optional `image` |
| GET | `/api/reports` | Auth | Own reports (admin: all) |
| GET | `/api/reports/:id` | Owner/Admin | One report |
| PUT | `/api/reports/:id` | Owner/Admin | Update (status changes: admin, or owner closing) |
| DELETE | `/api/reports/:id` | Owner/Admin | Delete report |
| GET | `/api/reports/:id/image` | Owner/Admin | Streamed report image |
| POST | `/api/chat/sessions` | Auth | Create chat session `{title?,detectionId?}` |
| GET | `/api/chat/sessions` | Auth | Own chat sessions |
| DELETE | `/api/chat/sessions/:id` | Owner | Delete chat session |
| GET | `/api/chat/sessions/:id/messages` | Owner | Messages in a session |
| POST | `/api/chat/sessions/:id/messages` | Owner | Send `{message}` → `{session,userMessage,assistantMessage}` |
| POST | `/api/feedback` | Auth | `{detectionId,rating (1–5),comment}` |
| GET | `/api/feedback` | Auth | Own feedback (admin: all) |
| GET | `/api/dashboard/stats` | Auth | Totals, healthy/diseased/uncertain, average confidence (admin: `?scope=all`) |
| GET | `/api/dashboard/recent-detections?limit=5` | Auth | Recent detections |
| GET | `/api/dashboard/disease-distribution` | Auth | Counts/percentages per disease |
| GET | `/api/admin/users` | Admin | List users |
| PATCH | `/api/admin/users/:id` | Admin | Update `{name?,role?}` |
| DELETE | `/api/admin/users/:id` | Admin | Delete user (not yourself) |
| GET | `/api/admin/stats` | Admin | Platform counts |

Detection result fields include `confidence` (0–1), `status`
(`completed` | `uncertain`), `isHealthy`, `aiModel`, `provider`,
`inferenceTimeMs`, `threshold`, `warning`, and `topPredictions`
(ranked label/crop/disease/confidence). An `uncertain` result is a best
match only — the UI must not present it as confirmed.

## Testing

Server tests and the client build run in CI on every push/PR
(`.github/workflows/ci.yml`: Node 20, install server + client, server
tests, client build, Python compile-check of `ai-service/`). Locally:

Windows PowerShell / Linux / macOS (same commands):

```powershell
npm test                  # server test suite
npm run build             # client production build (client/dist)
```

Python syntax check for the AI service:

Windows PowerShell:

```powershell
Get-ChildItem ai-service -Recurse -Filter *.py |
  Where-Object { $_.FullName -notmatch '\\.venv\\' } |
  ForEach-Object { python -m py_compile $_.FullName }
```

Linux / macOS:

```bash
find ai-service -name '*.py' -not -path '*/.venv/*' | xargs python3 -m py_compile
```

These automated checks do **not** prove live AI inference, database-backed
auth, or deployment behaviour. Work through the manual checklist in
[TESTING.md](TESTING.md) — including uploading a real leaf image against a
configured provider — before claiming any of that works.

## Security notes

- **Secrets live only in `.env` / Vercel env vars.** `.env*` is git-ignored
  (except `.env.example`, placeholders only). Never commit `DATABASE_URL`,
  `SESSION_SECRET`, `HF_TOKEN`, LLM keys, or admin passwords; rotate any
  secret that leaks.
- **Sessions** use an httpOnly cookie (`plantcare.sid`) backed by Postgres;
  passwords are hashed server-side and `passwordHash` is never returned by
  the API. Use a long random `SESSION_SECRET` and HTTPS in production so
  cookies are sent securely.
- **CSRF**: every non-GET `/api` request requires the `X-CSRF-Token` header
  matching the `csrfToken` cookie (double-submit). There are no exceptions,
  including login/register.
- **Authorisation**: crop/disease writes and `/api/admin/*` are admin-only;
  detections, reports, chat sessions, and their images are owner/admin-only.
  Registration always creates a `farmer`; promote admins deliberately
  (seed admin or an existing admin via `PATCH /api/admin/users/:id`).
- **Uploads** are size-limited (`MAX_FILE_SIZE`) and should be image-only;
  on Vercel they are stored in Postgres, not on the ephemeral disk.
- **CORS** is driven by `CLIENT_URL` — set it to your exact production
  origin, not a wildcard, since credentialed cookies are involved.
- **AI/chatbot honesty**: no fabricated predictions, dashboard data, or
  chemical dosages. Treatment content comes from the seeded database;
  chemical advice always defers to the product label and local extension
  service.
- The `docker-compose.yml` credentials (`plantcare`/`plantcare`) are
  throwaway local-dev placeholders — never reuse them anywhere reachable.

## Troubleshooting

### Database connection fails

- Local Docker: is the container up and healthy?
  `docker compose ps` and `docker compose logs db`. Port `5432` may already
  be taken by a local Postgres install — stop one of them or change the
  compose port mapping and `DB_PORT` to match.
- pgAdmin/local: confirm a database named exactly `plant_disease_db`
  exists, the `DB_USER` role can log in, and `.env` matches pgAdmin.
- Hosted: check `DATABASE_URL` is complete (including password), the
  provider isn't paused, and `DATABASE_SSL=true` if the provider requires
  SSL. `GET /api/health` shows `database.connected`.
- Fresh database with no tables: run `npm run migrate && npm run seed`
  locally, or set `AUTO_MIGRATE=true` + `SEED_ON_START=true` on Vercel and
  redeploy.

### CSRF errors (403 on POST/PUT/PATCH/DELETE)

Fetch `GET /api/auth/csrf` first, keep cookies enabled
(`credentials: 'include'` / same-origin proxy), and send the returned token
as the `X-CSRF-Token` header on every mutation — including login/register.
A stale token after logout/login or a server restart needs a fresh fetch.
Requests made cross-origin without cookies will always fail this check.

### CORS errors in the browser

Set `CLIENT_URL` to the exact origin serving the client
(`http://localhost:5173` in dev, your `https://…vercel.app` domain in
production) and restart/redeploy. In local dev prefer the Vite proxy
(relative `/api`) so requests are same-origin. Don't use `*` with
credentialed requests — browsers reject it.

### `AI_NOT_CONFIGURED` (503 on detection)

Neither `AI_SERVICE_URL` nor `HF_TOKEN` is set (or the server wasn't
restarted/redeployed after setting them). This is by design. Configure
Option A or B above, then check `ai.configured` in `GET /api/health`.

### Hugging Face 404 / model not served / `AI_PROVIDER_ERROR` (502)

The hf-inference router only serves some models. Open the model page and
check whether an Inference API endpoint is offered; a 404 usually means the
model ID is wrong or the model isn't served. Fix `HF_MODEL_ID`, verify the
token is valid and has inference permission, or switch to the local
ai-service (Option A). Also confirm the model's labels match the seeded
PlantVillage `modelLabel`s, otherwise matches will fail.

### Session cookie not sticking (logged out on refresh)

- Production must be HTTPS; secure cookies are dropped over plain HTTP.
- `CLIENT_URL` must match the real origin, and the client must send
  credentials with API requests.
- The Postgres `session` table must exist (migrations run /
  `AUTO_MIGRATE=true`) and `SESSION_SECRET` must be stable across
  deploys/restarts — changing it invalidates existing sessions.
- On Vercel, make sure `DATABASE_URL` points at the hosted database, not
  `localhost`.

### Upload errors

- Field name must be exactly `image` for detections (multipart/form-data);
  reports use `description`, optional `cropId`, optional `image`.
- File must be an image and under `MAX_FILE_SIZE` bytes (default 5 MB).
- You must be logged in and include the CSRF header.
- On Vercel, `IMAGE_STORAGE=db` is required — disk uploads don't persist.
  Vercel serverless functions also cap request bodies at about 4.5 MB, so
  keep leaf photos under that in production even if `MAX_FILE_SIZE` is higher.

### Client loads but API calls 404 on Vercel

Check `vercel.json` is committed at the repo root, the Vercel project's
Root Directory is the repo root, Framework Preset is **Other**, and you
didn't override install/build/output settings in the dashboard. The
`/api/(.*)` rewrite must come before the SPA fallback rewrite.

## Model attribution & limitations

- Default model: **`mesabo/agri-plant-disease-resnet50`** on Hugging Face —
  a ResNet50 image classifier over the **38 PlantVillage classes**
  (14 crops, including healthy classes), distributed under the
  **Apache-2.0** licence per its model card.
- The model card claims **95%+ accuracy on the PlantVillage test set**.
  That figure is the model card's claim; it has **not been independently
  validated** by this project, and this README makes no accuracy claim of
  its own.
- **Lab vs. field domain gap:** PlantVillage images are mostly single
  leaves photographed against plain backgrounds under controlled
  conditions. Real field photos (cluttered backgrounds, mixed lighting,
  multiple leaves, early-stage symptoms, diseases outside the 38 classes)
  can and will produce wrong or low-confidence predictions. Treat results —
  especially `uncertain` ones — as a starting point for inspection, not a
  diagnosis.
- PlantCare AI is **not a substitute for a local agricultural extension
  officer** or qualified agronomist, particularly before applying any
  chemical treatment. Always follow product labels and local regulations.

## Licence

The AI model above is Apache-2.0 (see its model card). No licence file has
been added for this project's own code yet — add a `LICENSE` file (and
update this section) before inviting reuse or contributions. Until then,
default copyright applies to the code in this repository.
