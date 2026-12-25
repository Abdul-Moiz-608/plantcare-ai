// Password hashing via bcrypt; bcryptjs only as a fallback if the native
// bcrypt module cannot load (noted in the build report if that happens).
let bcryptLib; let usingFallback = false;
try { bcryptLib = require('bcrypt'); } catch (e) { bcryptLib = require('bcryptjs'); usingFallback = true; }
function validatePassword(password) {
  const errors = [];
  if (typeof password !== 'string' || password.length < 8) errors.push('Password must be at least 8 characters long.');
  if (typeof password === 'string' && password.length > 128) errors.push('Password must be at most 128 characters long.');
  return { valid: errors.length === 0, errors };
}
async function hashPassword(password) { return bcryptLib.hash(password, 12); }
async function comparePassword(password, hash) {
  if (!hash) return false;
  try { return await bcryptLib.compare(password, hash); } catch (e) { return false; }
}
module.exports = { validatePassword, hashPassword, comparePassword, usingFallback };
