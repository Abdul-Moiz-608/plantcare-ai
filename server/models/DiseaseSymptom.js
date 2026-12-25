const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('DiseaseSymptom', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  diseaseId: { type: DataTypes.INTEGER, allowNull: false },
  symptom: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'disease_symptoms', underscored: true, timestamps: true });
