const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('DetectionPrediction', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  detectionId: { type: DataTypes.INTEGER, allowNull: false },
  diseaseId: { type: DataTypes.INTEGER, allowNull: true },
  rank: { type: DataTypes.INTEGER, allowNull: false },
  label: { type: DataTypes.STRING, allowNull: false },
  crop: { type: DataTypes.STRING, allowNull: true },
  diseaseName: { type: DataTypes.STRING, allowNull: true },
  confidence: { type: DataTypes.FLOAT, allowNull: false },
}, { tableName: 'detection_predictions', underscored: true, timestamps: true });
