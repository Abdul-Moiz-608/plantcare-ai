const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('ChatSession', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  detectionId: { type: DataTypes.INTEGER, allowNull: true },
  title: { type: DataTypes.STRING, allowNull: true },
}, { tableName: 'chat_sessions', underscored: true, timestamps: true });
