const env = require('../config/env');
const { sequelize, Crop, Disease, DiseaseSymptom, DiseaseTreatment, User } = require('../models');
const { CROPS, DISEASES, treatmentsFor } = require('./seedData');
const { hashPassword } = require('../utils/password');

// Idempotent, bulk seed. The previous row-by-row findOrCreate version made
// ~300 sequential queries, which timed out Vercel serverless cold starts
// against a hosted database. This version uses a handful of bulk upserts
// and a fast path when the catalogue is already seeded.
async function seedAll({ logger = console } = {}) {
  const [cropCount, diseaseCount] = await Promise.all([Crop.count(), Disease.count()]);
  const catalogueReady = cropCount >= CROPS.length && diseaseCount >= DISEASES.length;

  if (!catalogueReady) {
    const crops = await Crop.bulkCreate(
      CROPS.map(([name, scientificName, description]) => ({ name, scientificName, description })),
      { updateOnDuplicate: ['scientificName', 'description', 'updatedAt'], returning: true },
    );
    const cropByName = Object.fromEntries(crops.map((c) => [c.name, c]));
    if (crops.some((c) => !c.id)) {
      const all = await Crop.findAll();
      for (const c of all) cropByName[c.name] = c;
    }

    const diseaseRows = DISEASES.map((d) => {
      const [modelLabel, cropName, name, scientificName, severity, description, causes] = d;
      return {
        modelLabel,
        cropId: cropByName[cropName].id,
        name,
        scientificName,
        severity,
        description,
        causes,
        isHealthy: name === 'Healthy',
      };
    });
    const diseases = await Disease.bulkCreate(diseaseRows, {
      updateOnDuplicate: ['cropId', 'name', 'scientificName', 'severity', 'description', 'causes', 'isHealthy', 'updatedAt'],
      returning: true,
    });
    const diseaseByLabel = Object.fromEntries(diseases.map((d) => [d.modelLabel, d]));
    if (diseases.some((d) => !d.id)) {
      const all = await Disease.findAll();
      for (const d of all) diseaseByLabel[d.modelLabel] = d;
    }

    const symptomRows = [];
    const treatmentRows = [];
    for (const d of DISEASES) {
      const disease = diseaseByLabel[d[0]];
      for (const symptom of d[7]) symptomRows.push({ diseaseId: disease.id, symptom, description: null });
      for (const t of treatmentsFor(d)) treatmentRows.push({ diseaseId: disease.id, ...t });
    }

    const [existingSymptoms, existingTreatments] = await Promise.all([
      DiseaseSymptom.findAll({ attributes: ['diseaseId', 'symptom'] }),
      DiseaseTreatment.findAll({ attributes: ['diseaseId', 'treatmentType'] }),
    ]);
    const symptomKeys = new Set(existingSymptoms.map((s) => `${s.diseaseId}|${s.symptom}`));
    const treatmentKeys = new Set(existingTreatments.map((t) => `${t.diseaseId}|${t.treatmentType}`));
    const newSymptoms = symptomRows.filter((s) => !symptomKeys.has(`${s.diseaseId}|${s.symptom}`));
    const newTreatments = treatmentRows.filter((t) => !treatmentKeys.has(`${t.diseaseId}|${t.treatmentType}`));
    if (newSymptoms.length) await DiseaseSymptom.bulkCreate(newSymptoms);
    if (newTreatments.length) await DiseaseTreatment.bulkCreate(newTreatments);
  }

  let admin = null;
  if (env.adminEmail && env.adminPassword) {
    const email = env.adminEmail.toLowerCase();
    const [user, created] = await User.findOrCreate({
      where: { email },
      defaults: { name: env.adminName, email, passwordHash: await hashPassword(env.adminPassword), role: 'admin' },
    });
    if (!created && user.role !== 'admin') await user.update({ role: 'admin' });
    admin = user;
  }
  logger.log(`Seed complete: ${CROPS.length} crops, ${DISEASES.length} diseases${admin ? ', admin ensured' : ''}${catalogueReady ? ' (already seeded, fast path)' : ''}.`);
  return { crops: CROPS.length, diseases: DISEASES.length, admin: Boolean(admin) };
}
module.exports = { seedAll, sequelize };
