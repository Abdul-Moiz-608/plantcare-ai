# Server tests

Unit tests (`npm test`, Node's built-in runner) need **no database** and cover
label parsing (all 38 labels + aliases), image magic-byte validation, chatbot
DB-retrieval scoring, Hugging Face response parsing, pagination, password
policy and seed-catalogue safety (sources present, no dosages).

## API / DB integration tests (require PostgreSQL)

These are not faked: run them against a real Postgres, e.g.:

```bash
# 1. Start Postgres and create the database
createdb plant_disease_db   # or: psql -c "CREATE DATABASE plant_disease_db;"

# 2. Configure server/.env (see .env.example): DB_* or DATABASE_URL,
#    SESSION_SECRET, CLIENT_URL, optionally ADMIN_EMAIL/ADMIN_PASSWORD

# 3. Migrate + seed, then start the server
cd server
npm install
npm run migrate
npm run seed
npm start            # http://localhost:5000

# 4. Smoke the API (CSRF first, then register/login with cookies)
curl -c cookies.txt http://localhost:5000/api/auth/csrf
# copy csrfToken from the response/cookie, then:
curl -b cookies.txt -c cookies.txt -H 'Content-Type: application/json' \
  -H 'X-CSRF-Token: <token>' \
  -d '{"name":"Test Farmer","email":"farmer@example.com","password":"long-enough-password"}' \
  http://localhost:5000/api/auth/register
curl -b cookies.txt http://localhost:5000/api/auth/me
curl 'http://localhost:5000/api/diseases?limit=5'
curl http://localhost:5000/api/health
```

Detection integration additionally requires a real AI provider
(`AI_SERVICE_URL` running the FastAPI service, or `HF_TOKEN` with a model
actually served by hf-inference); without one, `POST /api/detections`
correctly returns `503 AI_NOT_CONFIGURED` and persists nothing.
