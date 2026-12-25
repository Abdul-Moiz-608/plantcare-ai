function parseCookies(req) {
  const header = req.headers.cookie || ''; const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}
module.exports = { parseCookies };
