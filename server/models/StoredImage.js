const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('StoredImage', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: true },
  data: { type: DataTypes.BLOB, allowNull: false },
  mimeType: { type: DataTypes.STRING, allowNull: false },
  originalName: { type: DataTypes.STRING, allowNull: true },
  size: { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: 'stored_images', underscored: true, timestamps: true });
