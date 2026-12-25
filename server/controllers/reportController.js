const { Op } = require('sequelize');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const imageStorage = require('../services/imageStorage');
const { PlantReport, Crop } = require('../models');
const include = [{ model: Crop, as: 'crop', attributes: ['id', 'name', 'scientificName'] }];
function assertOwner(req, report) {
  if (req.user.role !== 'admin' && report.userId !== req.user.id) throw ApiError.forbidden('You do not have access to this report.');
}
exports.create = asyncHandler(async (req, res) => {
  let cropId = req.body.cropId ? Number(req.body.cropId) : null;
  if (cropId && !(await Crop.findByPk(cropId))) throw ApiError.badRequest('cropId does not reference an existing crop.', 'INVALID_CROP');
  let stored = null;
  if (req.file) stored = await imageStorage.saveImage({ buffer: req.file.buffer, mimeType: req.file.detectedMime, ext: req.file.detectedExt, originalName: req.file.originalname, userId: req.user.id });
  try {
    const report = await PlantReport.create({ userId: req.user.id, cropId, description: req.body.description.trim(), imagePath: stored ? stored.imagePath : null, imageMimeType: stored ? stored.mimeType : null, status: 'open' });
    return ok(res, S.report(await PlantReport.findByPk(report.id, { include })), 201);
  } catch (e) { if (stored) await imageStorage.deleteImage(stored.imagePath); throw e; }
});
exports.list = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'status'] });
  const where = {};
  if (req.user.role !== 'admin') where.userId = req.user.id;
  if (req.query.status) where.status = req.query.status;
  if (p.search) where.description = { [Op.iLike]: `%${p.search}%` };
  const { rows, count } = await PlantReport.findAndCountAll({ where, include, distinct: true, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.report), 200, paginationMeta(p, count));
});
exports.get = asyncHandler(async (req, res) => {
  const report = await PlantReport.findByPk(req.params.id, { include });
  if (!report) throw ApiError.notFound('Report not found');
  assertOwner(req, report);
  return ok(res, S.report(report));
});
exports.update = asyncHandler(async (req, res) => {
  const report = await PlantReport.findByPk(req.params.id, { include });
  if (!report) throw ApiError.notFound('Report not found');
  assertOwner(req, report);
  const updates = {};
  if (req.body.description !== undefined) updates.description = req.body.description.trim();
  if (req.body.cropId !== undefined) {
    if (req.body.cropId && !(await Crop.findByPk(req.body.cropId))) throw ApiError.badRequest('cropId does not reference an existing crop.', 'INVALID_CROP');
    updates.cropId = req.body.cropId || null;
  }
  if (req.body.status !== undefined) {
    // Status changes: admin any; owner may only close their own report.
    if (req.user.role !== 'admin' && req.body.status !== 'closed') throw ApiError.forbidden('Only an admin can set this report status; owners may close their own report.');
    updates.status = req.body.status;
  }
  await report.update(updates);
  return ok(res, S.report(await PlantReport.findByPk(report.id, { include })));
});
exports.remove = asyncHandler(async (req, res) => {
  const report = await PlantReport.findByPk(req.params.id);
  if (!report) throw ApiError.notFound('Report not found');
  assertOwner(req, report);
  await imageStorage.deleteImage(report.imagePath);
  await report.destroy();
  return ok(res, { deleted: true });
});
exports.image = asyncHandler(async (req, res) => {
  const report = await PlantReport.findByPk(req.params.id);
  if (!report) throw ApiError.notFound('Report not found');
  assertOwner(req, report);
  if (!report.imagePath) throw ApiError.notFound('Report has no image');
  const { buffer, mimeType } = await imageStorage.readImage(report.imagePath);
  res.set({ 'Content-Type': report.imageMimeType || mimeType, 'Content-Length': buffer.length, 'Cache-Control': 'private, max-age=3600' });
  return res.send(buffer);
});
