const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Lazy one-time DB init per process: connect + migrate/seed when enabled,
// so Vercel serverless cold starts can initialise a fresh database.
let initPromise = null;
async function doInit() {
  const { sequelize } = require('../config/database');
  await sequelize.authenticate();
  if (env.autoMigrate) {
    // Skip Umzug entirely once tables exist: concurrent serverless cold
    // starts racing the same migration caused "relation already exists"
    // failures, and checking first is one fast query.
    const [rows] = await sequelize.query("SELECT to_regclass('public.crops') AS crops_table");
    if (!rows[0] || !rows[0].crops_table) {
      const { createMigrator } = require('../config/migrator');
      try {
        await createMigrator().up();
      } catch (err) {
        // Another instance may have migrated first; only fail if the
        // tables still are not there.
        const [check] = await sequelize.query("SELECT to_regclass('public.crops') AS crops_table");
        if (!check[0] || !check[0].crops_table) throw err;
      }
    }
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
