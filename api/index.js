// Vercel serverless entry point.
// The Express app is defined in server/app.js (exported without listen(),
// so it can run both as a local server via server/server.js and as a
// Vercel function here). Vercel rewrites /api/(.*) to this function and
// Express still sees the original /api/... path.
module.exports = require('../server/app');
