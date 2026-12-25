const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { hashPassword, comparePassword } = require('../utils/password');
const S = require('../utils/serializers');
const { User } = require('../models');

function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = user.id;
      req.session.save((e) => (e ? reject(e) : resolve()));
    });
  });
}
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const existing = await User.findOne({ where: { email: email.toLowerCase() } });
  if (existing) throw ApiError.conflict('An account with this email already exists.');
  const user = await User.create({ name: name.trim(), email: email.toLowerCase(), passwordHash: await hashPassword(password), role: 'farmer' });
  await startSession(req, user);
  return ok(res, S.user(user), 201);
});
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ where: { email: email.toLowerCase() } });
  if (!user || !(await comparePassword(password, user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }
  await startSession(req, user);
  return ok(res, S.user(user));
});
exports.logout = asyncHandler(async (req, res) => {
  await new Promise((resolve) => { if (req.session) req.session.destroy(() => resolve()); else resolve(); });
  res.clearCookie('plantcare.sid', { path: '/' });
  return ok(res, { loggedOut: true });
});
exports.me = asyncHandler(async (req, res) => ok(res, S.user(req.user)));
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;
  const clash = await User.findOne({ where: { email: email.toLowerCase() } });
  if (clash && clash.id !== req.user.id) throw ApiError.conflict('An account with this email already exists.');
  await req.user.update({ name: name.trim(), email: email.toLowerCase() });
  return ok(res, S.user(req.user));
});
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!(await comparePassword(currentPassword, req.user.passwordHash))) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Current password is incorrect.');
  }
  await req.user.update({ passwordHash: await hashPassword(newPassword) });
  return ok(res, { passwordChanged: true });
});
