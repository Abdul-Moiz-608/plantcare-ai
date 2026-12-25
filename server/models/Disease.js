const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('Disease', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  cropId: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  modelLabel: { type: DataTypes.STRING, allowNull: false, unique: true },
  scientificName: { type: DataTypes.STRING, allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  causes: { type: DataTypes.TEXT, allowNull: true },
  severity: { type: DataTypes.ENUM('low', 'moderate', 'high', 'none'), allowNull: false, defaultValue: 'moderate' },
  isHealthy: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, { tableName: 'diseases', underscored: true, timestamps: true });
