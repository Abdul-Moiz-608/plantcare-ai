const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const { Feedback, DetectionHistory } = require('../models');
exports.create = asyncHandler(async (req, res) => {
  let detectionId = req.body.detectionId || null;
  if (detectionId) {
    const d = await DetectionHistory.findByPk(detectionId);
    if (!d) throw ApiError.badRequest('detectionId does not reference an existing detection.', 'INVALID_DETECTION');
    if (req.user.role !== 'admin' && d.userId !== req.user.id) throw ApiError.forbidden('You do not have access to that detection.');
  }
  const fb = await Feedback.create({ userId: req.user.id, detectionId, rating: req.body.rating, comment: req.body.comment || null });
  return ok(res, S.feedback(fb), 201);
});
exports.list = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'rating'] });
  const where = req.user.role === 'admin' ? {} : { userId: req.user.id };
  const { rows, count } = await Feedback.findAndCountAll({ where, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.feedback), 200, paginationMeta(p, count));
});
