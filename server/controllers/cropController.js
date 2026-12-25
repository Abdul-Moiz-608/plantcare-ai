const { Op } = require('sequelize');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const { Crop, Disease, sequelize } = require('../models');

exports.list = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'name'] });
  const where = p.search ? { [Op.or]: [{ name: { [Op.iLike]: `%${p.search}%` } }, { scientificName: { [Op.iLike]: `%${p.search}%` } }] } : {};
  const { rows, count } = await Crop.findAndCountAll({
    where, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]],
    attributes: { include: [[sequelize.fn('COUNT', sequelize.col('diseases.id')), 'diseaseCount']] },
    include: [{ model: Disease, as: 'diseases', attributes: [] }],
    group: ['Crop.id'], subQuery: false,
  });
  const total = Array.isArray(count) ? count.length : count;
  return ok(res, rows.map((c) => S.crop(c, Number(c.get('diseaseCount') || 0))), 200, paginationMeta(p, total));
});
exports.get = asyncHandler(async (req, res) => {
  const crop = await Crop.findByPk(req.params.id);
  if (!crop) throw ApiError.notFound('Crop not found');
  const diseaseCount = await Disease.count({ where: { cropId: crop.id } });
  return ok(res, S.crop(crop, diseaseCount));
});
exports.create = asyncHandler(async (req, res) => {
  const crop = await Crop.create({ name: req.body.name.trim(), scientificName: req.body.scientificName || null, description: req.body.description || null, image: req.body.image || null });
  return ok(res, S.crop(crop, 0), 201);
});
exports.update = asyncHandler(async (req, res) => {
  const crop = await Crop.findByPk(req.params.id);
  if (!crop) throw ApiError.notFound('Crop not found');
  await crop.update({ name: req.body.name.trim(), scientificName: req.body.scientificName ?? crop.scientificName, description: req.body.description ?? crop.description, image: req.body.image ?? crop.image });
  return ok(res, S.crop(crop, await Disease.count({ where: { cropId: crop.id } })));
});
exports.remove = asyncHandler(async (req, res) => {
  const crop = await Crop.findByPk(req.params.id);
  if (!crop) throw ApiError.notFound('Crop not found');
  await crop.destroy();
  return ok(res, { deleted: true });
});
