const { Op } = require('sequelize');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { parsePagination, paginationMeta } = require('../utils/pagination');
const { matchDisease, parseLabel } = require('../utils/labelParser');
const S = require('../utils/serializers');
const aiProvider = require('../services/aiProvider');
const imageStorage = require('../services/imageStorage');
const { DetectionHistory, DetectionPrediction, Disease, Crop, DiseaseSymptom, DiseaseTreatment, sequelize } = require('../models');

const include = [
  { model: Crop, as: 'crop', attributes: ['id', 'name'] },
  { model: Disease, as: 'disease', include: [
    { model: Crop, as: 'crop', attributes: ['id', 'name', 'scientificName'] },
    { model: DiseaseSymptom, as: 'symptoms' }, { model: DiseaseTreatment, as: 'treatments' }] },
  { model: DetectionPrediction, as: 'predictions' },
];
function assertOwner(req, detection) {
  if (req.user.role !== 'admin' && detection.userId !== req.user.id) throw ApiError.forbidden('You do not have access to this detection.');
}
exports.create = asyncHandler(async (req, res) => {
  // Predict first: if no AI is configured (503) or upstream fails (502),
  // nothing is persisted as a prediction and no image is stored.
  const result = await aiProvider.predict(req.file.buffer, req.file.detectedMime, req.file.originalname);
  const diseases = await Disease.findAll({ attributes: ['id', 'cropId', 'modelLabel', 'isHealthy'] });
  const enriched = result.predictions.map((p, i) => {
    const matched = matchDisease(p.label, diseases);
    return { ...p, rank: i + 1, diseaseId: matched ? matched.id : null, cropId: matched ? matched.cropId : null };
  });
  const top = enriched[0];
  const threshold = result.threshold != null ? result.threshold : env.confidenceThreshold;
  const uncertain = top.confidence < threshold;
  const warning = uncertain
    ? `Low confidence (${Math.round(top.confidence * 100)}% is below the ${Math.round(threshold * 100)}% threshold). This is an uncertain result, not a confirmed diagnosis; please retake a clear close-up photo or consult your local agricultural extension officer.`
    : (!top.diseaseId ? 'The model label did not match a disease in the PlantCare database, so no verified treatment information is linked. Please consult your local agricultural extension officer.' : null);
  const stored = await imageStorage.saveImage({ buffer: req.file.buffer, mimeType: req.file.detectedMime, ext: req.file.detectedExt, originalName: req.file.originalname, userId: req.user.id });
  try {
    const detection = await sequelize.transaction(async (t) => {
      const d = await DetectionHistory.create({
        userId: req.user.id, diseaseId: top.diseaseId, cropId: top.cropId,
        imagePath: stored.imagePath, imageMimeType: stored.mimeType,
        confidence: top.confidence, status: uncertain ? 'uncertain' : 'completed',
        isHealthy: parseLabel(top.label).isHealthy, aiModel: result.model, provider: result.provider,
        inferenceTimeMs: result.inferenceTimeMs, threshold, warning,
      }, { transaction: t });
      await DetectionPrediction.bulkCreate(enriched.map((p) => ({
        detectionId: d.id, diseaseId: p.diseaseId, rank: p.rank, label: p.label,
        crop: p.crop, diseaseName: p.diseaseName, confidence: p.confidence,
      })), { transaction: t });
      return d;
    });
    return ok(res, S.detection(await DetectionHistory.findByPk(detection.id, { include })), 201);
  } catch (e) { await imageStorage.deleteImage(stored.imagePath); throw e; }
});
exports.list = asyncHandler(async (req, res) => {
  const p = parsePagination(req.query, { allowedSorts: ['createdAt', 'confidence'] });
  const where = {};
  if (req.user.role !== 'admin') where.userId = req.user.id;
  if (req.query.status) where.status = req.query.status;
  if (p.search) where[Op.or] = [{ '$disease.name$': { [Op.iLike]: `%${p.search}%` } }, { '$crop.name$': { [Op.iLike]: `%${p.search}%` } }];
  const { rows, count } = await DetectionHistory.findAndCountAll({ where, include, distinct: true, limit: p.limit, offset: p.offset, order: [[p.sort, p.order]] });
  return ok(res, rows.map(S.detection), 200, paginationMeta(p, count));
});
exports.get = asyncHandler(async (req, res) => {
  const detection = await DetectionHistory.findByPk(req.params.id, { include });
  if (!detection) throw ApiError.notFound('Detection not found');
  assertOwner(req, detection);
  return ok(res, S.detection(detection));
});
exports.remove = asyncHandler(async (req, res) => {
  const detection = await DetectionHistory.findByPk(req.params.id);
  if (!detection) throw ApiError.notFound('Detection not found');
  assertOwner(req, detection);
  await imageStorage.deleteImage(detection.imagePath);
  await detection.destroy();
  return ok(res, { deleted: true });
});
exports.image = asyncHandler(async (req, res) => {
  const detection = await DetectionHistory.findByPk(req.params.id);
  if (!detection) throw ApiError.notFound('Detection not found');
  assertOwner(req, detection);
  const { buffer, mimeType } = await imageStorage.readImage(detection.imagePath);
  res.set({ 'Content-Type': detection.imageMimeType || mimeType, 'Content-Length': buffer.length, 'Cache-Control': 'private, max-age=3600' });
  return res.send(buffer);
});
exports.include = include;
