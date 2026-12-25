# PlantCare AI — Server

Express (CommonJS) + Sequelize + PostgreSQL API. See `../docs/API_CONTRACT.md`
for the shared contract and `.env.example` for configuration.

```bash
npm install
cp .env.example .env   # set DB_*/DATABASE_URL, SESSION_SECRET, CLIENT_URL
npm run migrate        # sequelize-cli (or AUTO_MIGRATE=true at startup)
npm run seed           # 14 crops + 38 diseases, idempotent (or SEED_ON_START=true)
npm start              # PORT 5000; npm run dev for nodemon
npm test               # unit tests, no DB required
```

`app.js` exports the Express app without listening or connecting to the DB
(lazy init middleware runs migrations/seed once per process when
`AUTO_MIGRATE`/`SEED_ON_START` are set), so it works as a Vercel serverless
function via the root `api/index.js`. `GET /api/health` answers even if the
database is down. Images are stored on local disk (`UPLOAD_DIR`) or in
Postgres `stored_images` when `IMAGE_STORAGE=db` or on Vercel, and are only
served through authenticated owner/admin routes.
