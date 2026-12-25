const { Op } = require('sequelize');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const S = require('../utils/serializers');
const { Disease, Crop, DiseaseSymptom, DiseaseTreatment, sequelize } = require('../models');

const include = [
  { model: Crop, as: 'crop', attributes: ['id', 'name', 'scientificName'] },
  { model: DiseaseSymptom, as: 'symptoms' },
  { model: DiseaseTreatment, as: 'treatments' },
];
exports.list = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'name', 'severity'] });
  const where = {};
  if (req.query.cropId) where.cropId = Number(req.query.cropId);
  if (req.query.severity) where.severity = req.query.severity;
  if (req.query.isHealthy !== undefined) where.isHealthy = ['true', '1'].includes(String(req.query.isHealthy).toLowerCase());
  if (p.search) where[Op.or] = [{ name: { [Op.iLike]: `%${p.search}%` } }, { modelLabel: { [Op.iLike]: `%${p.search}%` } }, { description: { [Op.iLike]: `%${p.search}%` } }];
  const { rows, count } = await Disease.findAndCountAll({ where, include, distinct: true, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.disease), 200, paginationMeta(p, count));
});
exports.get = asyncHandler(async (req, res) => {
  const disease = await Disease.findByPk(req.params.id, { include });
  if (!disease) throw ApiError.notFound('Disease not found');
  return ok(res, S.disease(disease));
});
async function writeChildren(disease, body, transaction) {
  if (Array.isArray(body.symptoms)) {
    await DiseaseSymptom.destroy({ where: { diseaseId: disease.id }, transaction });
    await DiseaseSymptom.bulkCreate(body.symptoms.filter((s) => s && s.symptom).map((s) => ({ diseaseId: disease.id, symptom: s.symptom, description: s.description || null })), { transaction });
  }
  if (Array.isArray(body.treatments)) {
    await DiseaseTreatment.destroy({ where: { diseaseId: disease.id }, transaction });
    await DiseaseTreatment.bulkCreate(body.treatments.filter((t) => t && t.treatmentType && t.description).map((t) => ({
      diseaseId: disease.id, treatmentType: t.treatmentType, description: t.description,
      applicationInstructions: t.applicationInstructions || null, safetyWarnings: t.safetyWarnings || null,
      sourceUrl: t.sourceUrl || null, verificationStatus: t.verificationStatus || 'general-guidance',
    })), { transaction });
  }
}
function fields(body, existing = {}) {
  return { cropId: body.cropId, name: body.name.trim(), modelLabel: body.modelLabel.trim(),
    scientificName: body.scientificName ?? existing.scientificName ?? null,
    description: body.description ?? existing.description ?? null, causes: body.causes ?? existing.causes ?? null,
    severity: body.severity || existing.severity || 'moderate',
    isHealthy: body.isHealthy !== undefined ? body.isHealthy : Boolean(existing.isHealthy) };
}
exports.create = asyncHandler(async (req, res) => {
  if (!(await Crop.findByPk(req.body.cropId))) throw ApiError.badRequest('cropId does not reference an existing crop.', 'INVALID_CROP');
  const disease = await sequelize.transaction(async (t) => {
    const d = await Disease.create(fields(req.body), { transaction: t });
    await writeChildren(d, req.body, t);
    return d;
  });
  return ok(res, S.disease(await Disease.findByPk(disease.id, { include })), 201);
});
exports.update = asyncHandler(async (req, res) => {
  const disease = await Disease.findByPk(req.params.id);
  if (!disease) throw ApiError.notFound('Disease not found');
  if (!(await Crop.findByPk(req.body.cropId))) throw ApiError.badRequest('cropId does not reference an existing crop.', 'INVALID_CROP');
  await sequelize.transaction(async (t) => { await disease.update(fields(req.body, disease), { transaction: t }); await writeChildren(disease, req.body, t); });
  return ok(res, S.disease(await Disease.findByPk(disease.id, { include })));
});
exports.remove = asyncHandler(async (req, res) => {
  const disease = await Disease.findByPk(req.params.id);
  if (!disease) throw ApiError.notFound('Disease not found');
  await disease.destroy();
  return ok(res, { deleted: true });
});
