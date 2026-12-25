const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('DiseaseTreatment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  diseaseId: { type: DataTypes.INTEGER, allowNull: false },
  treatmentType: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  applicationInstructions: { type: DataTypes.TEXT, allowNull: true },
  safetyWarnings: { type: DataTypes.TEXT, allowNull: true },
  sourceUrl: { type: DataTypes.STRING, allowNull: true },
  verificationStatus: { type: DataTypes.STRING, allowNull: false, defaultValue: 'general-guidance' },
}, { tableName: 'disease_treatments', underscored: true, timestamps: true });
