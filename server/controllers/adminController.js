const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const { User, Crop, Disease, DetectionHistory, PlantReport, Feedback, ChatSession } = require('../models');
const { Op } = require('sequelize');
exports.listUsers = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'name', 'email'] });
  const where = p.search ? { [Op.or]: [{ name: { [Op.iLike]: `%${p.search}%` } }, { email: { [Op.iLike]: `%${p.search}%` } }] } : {};
  if (req.query.role) where.role = req.query.role;
  const { rows, count } = await User.findAndCountAll({ where, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.user), 200, paginationMeta(p, count));
});
exports.patchUser = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  const updates = {};
  if (req.body.name !== undefined) updates.name = req.body.name.trim();
  if (req.body.role !== undefined) updates.role = req.body.role;
  await user.update(updates);
  return ok(res, S.user(user));
});
exports.deleteUser = asyncHandler(async (req, res) => {
  if (Number(req.params.id) === req.user.id) throw ApiError.badRequest('You cannot delete your own account.', 'CANNOT_DELETE_SELF');
  const user = await User.findByPk(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  await user.destroy();
  return ok(res, { deleted: true });
});
exports.stats = asyncHandler(async (req, res) => {
  const [users, farmers, admins, crops, diseases, detections, uncertainDetections, reports, openReports, feedback, chatSessions] = await Promise.all([
    User.count(), User.count({ where: { role: 'farmer' } }), User.count({ where: { role: 'admin' } }),
    Crop.count(), Disease.count(), DetectionHistory.count(), DetectionHistory.count({ where: { status: 'uncertain' } }),
    PlantReport.count(), PlantReport.count({ where: { status: 'open' } }), Feedback.count(), ChatSession.count(),
  ]);
  return ok(res, { users, farmers, admins, crops, diseases, detections, uncertainDetections, reports, openReports, feedback, chatSessions });
});
