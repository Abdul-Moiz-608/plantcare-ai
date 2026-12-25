const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const { parseCookies } = require('../utils/cookies');
const { ok } = require('../utils/response');

function issueCsrf(req, res) {
  const csrfToken = crypto.randomBytes(32).toString('hex');
  res.cookie('csrfToken', csrfToken, { httpOnly: false, sameSite: 'lax', secure: env.isProduction, path: '/' });
  return ok(res, { csrfToken });
}
// Double-submit: header must equal the csrfToken cookie on every non-GET /api request.
function verifyCsrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const cookieToken = parseCookies(req).csrfToken;
  const headerToken = req.get('X-CSRF-Token');
  const valid = cookieToken && headerToken && cookieToken.length === headerToken.length
    && crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  if (!valid) return next(new ApiError(403, 'CSRF_TOKEN_INVALID', 'Missing or invalid CSRF token. Fetch GET /api/auth/csrf and send X-CSRF-Token.'));
  return next();
}
module.exports = { issueCsrf, verifyCsrf };
