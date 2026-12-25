const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const { generalLimiter } = require('./middleware/rateLimit');
const { verifyCsrf, issueCsrf } = require('./middleware/csrf');
const sessionMiddleware = require('./middleware/session');
const { dbInitMiddleware } = require('./middleware/dbInit');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const healthController = require('./controllers/healthController');

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
const { isOriginAllowed } = require('./utils/cors');
app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  if (isOriginAllowed(origin, req.headers.host, env.clientUrls)) {
    return callback(null, { origin: true, credentials: true });
  }
  return callback(new Error('Origin not allowed by CORS'));
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(generalLimiter);

// Public endpoints that must work even if the DB is down (no session/init).
app.get('/api/health', healthController.health);
app.get('/api/auth/csrf', issueCsrf);

// Lazy DB init (AUTO_MIGRATE/SEED_ON_START, once per process) + session + CSRF.
app.use('/api', dbInitMiddleware);
app.use('/api', sessionMiddleware);
app.use('/api', verifyCsrf);
app.use('/api', require('./routes'));
app.use(notFound);
app.use(errorHandler);
module.exports = app;
