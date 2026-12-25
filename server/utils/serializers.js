function plain(x) { return x && typeof x.toJSON === 'function' ? x.toJSON() : x; }
function user(u) { const p = plain(u); if (!p) return null;
  return { id: p.id, name: p.name, email: p.email, role: p.role, createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function crop(c, diseaseCount) { const p = plain(c); if (!p) return null;
  const out = { id: p.id, name: p.name, scientificName: p.scientificName, description: p.description, image: p.image, createdAt: p.createdAt, updatedAt: p.updatedAt };
  if (diseaseCount !== undefined) out.diseaseCount = diseaseCount;
  return out; }
function disease(d) { const p = plain(d); if (!p) return null;
  return { id: p.id, cropId: p.cropId,
    crop: p.crop ? { id: p.crop.id, name: p.crop.name, scientificName: p.crop.scientificName } : null,
    name: p.name, modelLabel: p.modelLabel, scientificName: p.scientificName, description: p.description,
    causes: p.causes, severity: p.severity, isHealthy: p.isHealthy,
    symptoms: (p.symptoms || []).map((s) => ({ id: s.id, diseaseId: s.diseaseId, symptom: s.symptom, description: s.description })),
    treatments: (p.treatments || []).map((t) => ({ id: t.id, diseaseId: t.diseaseId, treatmentType: t.treatmentType, description: t.description, applicationInstructions: t.applicationInstructions, safetyWarnings: t.safetyWarnings, sourceUrl: t.sourceUrl, verificationStatus: t.verificationStatus })),
    createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function detection(d) { const p = plain(d); if (!p) return null;
  const preds = (p.predictions || []).slice().sort((a, b) => a.rank - b.rank)
    .map((x) => ({ rank: x.rank, label: x.label, crop: x.crop, diseaseName: x.diseaseName, confidence: x.confidence, diseaseId: x.diseaseId }));
  return { id: p.id, userId: p.userId, diseaseId: p.diseaseId,
    crop: p.crop ? { id: p.crop.id, name: p.crop.name } : (p.disease && p.disease.crop ? { id: p.disease.crop.id, name: p.disease.crop.name } : null),
    disease: p.disease ? disease(p.disease) : null,
    imageUrl: `/api/detections/${p.id}/image`, confidence: p.confidence, status: p.status,
    isHealthy: p.isHealthy, aiModel: p.aiModel, provider: p.provider, inferenceTimeMs: p.inferenceTimeMs,
    threshold: p.threshold, warning: p.warning, topPredictions: preds, createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function report(r) { const p = plain(r); if (!p) return null;
  return { id: p.id, userId: p.userId, cropId: p.cropId,
    crop: p.crop ? { id: p.crop.id, name: p.crop.name, scientificName: p.crop.scientificName } : null,
    description: p.description, imageUrl: p.imagePath ? `/api/reports/${p.id}/image` : null,
    status: p.status, createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function chatSession(s) { const p = plain(s); if (!p) return null;
  return { id: p.id, userId: p.userId, title: p.title, detectionId: p.detectionId, createdAt: p.createdAt, updatedAt: p.updatedAt }; }
function chatMessage(m) { const p = plain(m); if (!p) return null;
  return { id: p.id, sessionId: p.sessionId, role: p.role, message: p.message, sourceType: p.sourceType, createdAt: p.createdAt }; }
function feedback(f) { const p = plain(f); if (!p) return null;
  return { id: p.id, userId: p.userId, detectionId: p.detectionId, rating: p.rating, comment: p.comment, createdAt: p.createdAt }; }
module.exports = { user, crop, disease, detection, report, chatSession, chatMessage, feedback };
