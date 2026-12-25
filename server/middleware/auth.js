const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const requireAuth = asyncHandler(async (req, res, next) => {
  if (!req.session || !req.session.userId) throw ApiError.unauthorized();
  const { User } = require('../models');
  const user = await User.findByPk(req.session.userId);
  if (!user) throw ApiError.unauthorized('Session user no longer exists. Please log in again.');
  req.user = user;
  next();
});
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) return next(ApiError.forbidden('You do not have permission to perform this action.'));
    return next();
  };
}
const requireAdmin = requireRole('admin');
module.exports = { requireAuth, requireRole, requireAdmin };
