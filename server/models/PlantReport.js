const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('PlantReport', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  cropId: { type: DataTypes.INTEGER, allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: false },
  imagePath: { type: DataTypes.STRING, allowNull: true },
  imageMimeType: { type: DataTypes.STRING, allowNull: true },
  status: { type: DataTypes.ENUM('open', 'reviewing', 'resolved', 'closed'), allowNull: false, defaultValue: 'open' },
}, { tableName: 'plant_reports', underscored: true, timestamps: true });
