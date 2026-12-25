// sequelize-cli seeder delegating to the idempotent seed service.
module.exports = {
  async up() { const { seedAll } = require('../services/seedService'); await seedAll(); },
  async down(queryInterface) {
    // Remove only the seeded catalogue rows (cascades to symptoms/treatments).
    const { DISEASES, CROPS } = require('../services/seedData');
    const { Op } = require('sequelize');
    await queryInterface.bulkDelete('diseases', { model_label: { [Op.in]: DISEASES.map((d) => d[0]) } });
    await queryInterface.bulkDelete('crops', { name: { [Op.in]: CROPS.map((c) => c[0]) } });
  },
};
