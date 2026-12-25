const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Lazy one-time DB init per process: connect + migrate/seed when enabled,
// so Vercel serverless cold starts can initialise a fresh database.
let initPromise = null;
async function doInit() {
  const { sequelize } = require('../config/database');
  await sequelize.authenticate();
  if (env.autoMigrate) {
    const { createMigrator } = require('../config/migrator');
    await createMigrator().up();
  }
  if (env.seedOnStart) {
    const { seedAll } = require('../services/seedService');
    await seedAll();
  }
  // connect-pg-simple needs its table; migration creates it, this covers
  // databases migrated before that was added. Idempotent.
  await sequelize.query(`CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL,
    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
  )`);
  await sequelize.query('CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")');
}
function ensureDbInit() {
  if (!env.autoMigrate && !env.seedOnStart) return Promise.resolve();
  if (!initPromise) {
    initPromise = doInit().catch((err) => { initPromise = null; throw err; });
  }
  return initPromise;
}
async function dbInitMiddleware(req, res, next) {
  try { await ensureDbInit(); return next(); }
  catch (err) {
    console.error('DB init failed:', err.message);
    return next(new ApiError(503, 'DATABASE_UNAVAILABLE', 'Database initialisation failed. Please try again later.'));
  }
}
module.exports = { dbInitMiddleware, ensureDbInit };
