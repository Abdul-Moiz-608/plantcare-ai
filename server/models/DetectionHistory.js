const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('DetectionHistory', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  diseaseId: { type: DataTypes.INTEGER, allowNull: true },
  cropId: { type: DataTypes.INTEGER, allowNull: true },
  imagePath: { type: DataTypes.STRING, allowNull: true },
  imageMimeType: { type: DataTypes.STRING, allowNull: true },
  confidence: { type: DataTypes.FLOAT, allowNull: false },
  status: { type: DataTypes.ENUM('completed', 'uncertain'), allowNull: false, defaultValue: 'completed' },
  isHealthy: { type: DataTypes.BOOLEAN, allowNull: true },
  aiModel: { type: DataTypes.STRING, allowNull: true },
  provider: { type: DataTypes.STRING, allowNull: true },
  inferenceTimeMs: { type: DataTypes.INTEGER, allowNull: true },
  threshold: { type: DataTypes.FLOAT, allowNull: true },
  warning: { type: DataTypes.TEXT, allowNull: true },
}, { tableName: 'detection_histories', underscored: true, timestamps: true });
