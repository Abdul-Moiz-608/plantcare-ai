const session = require('express-session');
const env = require('../config/env');

// Lazily build the session middleware (Postgres store) on first use so that
// requiring app.js never connects to the DB (health/smoke tests work DB-down).
let middleware = null;
function getSessionMiddleware() {
  if (middleware) return middleware;
  const PgStore = require('connect-pg-simple')(session);
  const { Pool } = require('pg');
  const { pgPoolConfig } = require('../config/database');
  const pool = new Pool(pgPoolConfig());
  pool.on('error', (err) => console.error('Session pool error:', err.message));
  middleware = session({
    name: 'plantcare.sid',
    // Table created by migration / dbInit (connect-pg-simple v10 has no auto-create).
    store: new PgStore({ pool, tableName: 'session' }),
    secret: env.sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProduction, maxAge: 7 * 24 * 60 * 60 * 1000, path: '/' },
  });
  return middleware;
}
module.exports = (req, res, next) => getSessionMiddleware()(req, res, next);
