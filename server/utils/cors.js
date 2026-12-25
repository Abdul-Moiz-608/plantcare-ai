// CORS origin check. Same-origin requests (the React app and API served
// from the same Vercel domain) are always allowed, so a new deployment
// domain never breaks registration/login with a CORS 500. Cross-origin
// requests must be on the CLIENT_URL allowlist.
function isOriginAllowed(origin, host, clientUrls) {
  if (!origin) return true;
  if ((clientUrls || []).includes(origin)) return true;
  try {
    const url = new URL(origin);
    if (host && url.host === host) return true;
  } catch (e) { /* malformed origin: not allowed */ }
  return false;
}
module.exports = { isOriginAllowed };
