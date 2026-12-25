const { DataTypes } = require('sequelize');
module.exports = (sequelize) => sequelize.define('ChatMessage', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  sessionId: { type: DataTypes.INTEGER, allowNull: false },
  role: { type: DataTypes.ENUM('user', 'assistant', 'system'), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  sourceType: { type: DataTypes.ENUM('database', 'llm', 'none', 'system'), allowNull: false, defaultValue: 'none' },
}, { tableName: 'chat_messages', underscored: true, timestamps: true });
