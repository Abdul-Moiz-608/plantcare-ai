const { sequelize } = require('../config/database');
const User = require('./User')(sequelize);
const Crop = require('./Crop')(sequelize);
const Disease = require('./Disease')(sequelize);
const DiseaseSymptom = require('./DiseaseSymptom')(sequelize);
const DiseaseTreatment = require('./DiseaseTreatment')(sequelize);
const StoredImage = require('./StoredImage')(sequelize);
const DetectionHistory = require('./DetectionHistory')(sequelize);
const DetectionPrediction = require('./DetectionPrediction')(sequelize);
const PlantReport = require('./PlantReport')(sequelize);
const ChatSession = require('./ChatSession')(sequelize);
const ChatMessage = require('./ChatMessage')(sequelize);
const Feedback = require('./Feedback')(sequelize);

Crop.hasMany(Disease, { foreignKey: 'cropId', as: 'diseases', onDelete: 'CASCADE' });
Disease.belongsTo(Crop, { foreignKey: 'cropId', as: 'crop' });
Disease.hasMany(DiseaseSymptom, { foreignKey: 'diseaseId', as: 'symptoms', onDelete: 'CASCADE' });
DiseaseSymptom.belongsTo(Disease, { foreignKey: 'diseaseId', as: 'disease' });
Disease.hasMany(DiseaseTreatment, { foreignKey: 'diseaseId', as: 'treatments', onDelete: 'CASCADE' });
DiseaseTreatment.belongsTo(Disease, { foreignKey: 'diseaseId', as: 'disease' });

User.hasMany(DetectionHistory, { foreignKey: 'userId', as: 'detections', onDelete: 'CASCADE' });
DetectionHistory.belongsTo(User, { foreignKey: 'userId', as: 'user' });
DetectionHistory.belongsTo(Disease, { foreignKey: 'diseaseId', as: 'disease' });
DetectionHistory.belongsTo(Crop, { foreignKey: 'cropId', as: 'crop' });
DetectionHistory.hasMany(DetectionPrediction, { foreignKey: 'detectionId', as: 'predictions', onDelete: 'CASCADE' });
DetectionPrediction.belongsTo(DetectionHistory, { foreignKey: 'detectionId', as: 'detection' });
DetectionPrediction.belongsTo(Disease, { foreignKey: 'diseaseId', as: 'disease' });

User.hasMany(PlantReport, { foreignKey: 'userId', as: 'reports', onDelete: 'CASCADE' });
PlantReport.belongsTo(User, { foreignKey: 'userId', as: 'user' });
PlantReport.belongsTo(Crop, { foreignKey: 'cropId', as: 'crop' });

User.hasMany(ChatSession, { foreignKey: 'userId', as: 'chatSessions', onDelete: 'CASCADE' });
ChatSession.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ChatSession.belongsTo(DetectionHistory, { foreignKey: 'detectionId', as: 'detection' });
ChatSession.hasMany(ChatMessage, { foreignKey: 'sessionId', as: 'messages', onDelete: 'CASCADE' });
ChatMessage.belongsTo(ChatSession, { foreignKey: 'sessionId', as: 'session' });

User.hasMany(Feedback, { foreignKey: 'userId', as: 'feedback', onDelete: 'CASCADE' });
Feedback.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Feedback.belongsTo(DetectionHistory, { foreignKey: 'detectionId', as: 'detection' });
User.hasMany(StoredImage, { foreignKey: 'userId', as: 'storedImages', onDelete: 'SET NULL' });
StoredImage.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = { sequelize, User, Crop, Disease, DiseaseSymptom, DiseaseTreatment, StoredImage,
  DetectionHistory, DetectionPrediction, PlantReport, ChatSession, ChatMessage, Feedback };
