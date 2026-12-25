const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const S = require('../utils/serializers');
const { DetectionHistory, PlantReport, Crop, Disease, sequelize } = require('../models');
const detectionInclude = require('./detectionController').include;

function scopeWhere(req) {
  return req.user.role === 'admin' && req.query.scope === 'all' ? {} : { userId: req.user.id };
}
exports.stats = asyncHandler(async (req, res) => {
  const where = scopeWhere(req);
  const [totalDetections, healthyPlants, diseasedPlants, uncertainDetections, totalReports, totalCrops, totalDiseases, avg] = await Promise.all([
    DetectionHistory.count({ where }),
    DetectionHistory.count({ where: { ...where, isHealthy: true } }),
    DetectionHistory.count({ where: { ...where, isHealthy: false } }),
    DetectionHistory.count({ where: { ...where, status: 'uncertain' } }),
    PlantReport.count({ where }),
    Crop.count(), Disease.count(),
    DetectionHistory.findOne({ where, attributes: [[sequelize.fn('AVG', sequelize.col('confidence')), 'avg']], raw: true }),
  ]);
  return ok(res, { totalDetections, healthyPlants, diseasedPlants, uncertainDetections, totalReports, totalCrops, totalDiseases,
    averageConfidence: avg && avg.avg != null ? Number(avg.avg) : 0 });
});
exports.recent = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));
  const rows = await DetectionHistory.findAll({ where: scopeWhere(req), include: detectionInclude, order: [['createdAt', 'DESC']], limit });
  return ok(res, rows.map(S.detection));
});
exports.distribution = asyncHandler(async (req, res) => {
  const where = { ...scopeWhere(req) };
  const rows = await DetectionHistory.findAll({
    where: { ...where, diseaseId: { [require('sequelize').Op.ne]: null } },
    attributes: ['diseaseId', [sequelize.fn('COUNT', sequelize.col('DetectionHistory.id')), 'count']],
    include: [{ model: Disease, as: 'disease', attributes: ['id', 'name'], include: [{ model: Crop, as: 'crop', attributes: ['id', 'name'] }] }],
    group: ['DetectionHistory.disease_id', 'disease.id', 'disease->crop.id'],
    order: [[sequelize.literal('count'), 'DESC']], raw: false, subQuery: false,
  });
  const total = rows.reduce((sum, r) => sum + Number(r.get('count')), 0);
  return ok(res, rows.map((r) => ({ diseaseId: r.diseaseId, name: r.disease ? r.disease.name : null,
    crop: r.disease && r.disease.crop ? r.disease.crop.name : null, count: Number(r.get('count')),
    percentage: total ? Math.round((Number(r.get('count')) / total) * 10000) / 100 : 0 })));
});
