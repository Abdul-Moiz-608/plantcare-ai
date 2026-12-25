const env = require('../config/env');
const { sequelize, Crop, Disease, DiseaseSymptom, DiseaseTreatment, User } = require('../models');
const { CROPS, DISEASES, treatmentsFor } = require('./seedData');
const { hashPassword } = require('../utils/password');

// Idempotent seed: safe to run repeatedly (findOrCreate + field refresh).
async function seedAll({ logger = console } = {}) {
  const cropByName = {};
  for (const [name, scientificName, description] of CROPS) {
    const [crop] = await Crop.findOrCreate({ where: { name }, defaults: { name, scientificName, description } });
    await crop.update({ scientificName, description });
    cropByName[name] = crop;
  }
  for (const d of DISEASES) {
    const [modelLabel, cropName, name, scientificName, severity, description, causes, symptoms] = d;
    const isHealthy = name === 'Healthy';
    const [disease] = await Disease.findOrCreate({
      where: { modelLabel },
      defaults: { modelLabel, cropId: cropByName[cropName].id, name, scientificName, severity, description, causes, isHealthy },
    });
    await disease.update({ cropId: cropByName[cropName].id, name, scientificName, severity, description, causes, isHealthy });
    for (const symptom of symptoms) {
      await DiseaseSymptom.findOrCreate({ where: { diseaseId: disease.id, symptom }, defaults: { diseaseId: disease.id, symptom, description: null } });
    }
    for (const t of treatmentsFor(d)) {
      const [row] = await DiseaseTreatment.findOrCreate({
        where: { diseaseId: disease.id, treatmentType: t.treatmentType },
        defaults: { diseaseId: disease.id, ...t },
      });
      await row.update(t);
    }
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
  logger.log(`Seed complete: ${CROPS.length} crops, ${DISEASES.length} diseases${admin ? ', admin ensured' : ''}.`);
  return { crops: CROPS.length, diseases: DISEASES.length, admin: Boolean(admin) };
}
module.exports = { seedAll, sequelize };
