// Initial schema. Non-destructive up(); down() drops the tables it created.
// Supports both sequelize-cli up(queryInterface, Sequelize) and umzug up({context}).
function resolve(args) {
  const qi = args[0] && args[0].context ? args[0].context : args[0];
  const Sequelize = args[1] || require('sequelize');
  return { qi, Sequelize };
}
module.exports = {
  async up(...args) {
    const { qi, Sequelize } = resolve(args);
    const id = { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true };
    const ts = { created_at: { type: Sequelize.DATE, allowNull: false }, updated_at: { type: Sequelize.DATE, allowNull: false } };
    const fk = (table, onDelete = 'CASCADE') => ({ type: Sequelize.INTEGER, allowNull: true, references: { model: table, key: 'id' }, onDelete, onUpdate: 'CASCADE' });
    const fkReq = (table, onDelete = 'CASCADE') => ({ ...fk(table, onDelete), allowNull: false });

    await qi.createTable('users', { id, name: { type: Sequelize.STRING, allowNull: false },
      email: { type: Sequelize.STRING, allowNull: false, unique: true },
      password_hash: { type: Sequelize.STRING, allowNull: false },
      role: { type: Sequelize.ENUM('farmer', 'admin'), allowNull: false, defaultValue: 'farmer' }, ...ts });
    await qi.createTable('crops', { id, name: { type: Sequelize.STRING, allowNull: false, unique: true },
      scientific_name: Sequelize.STRING, description: Sequelize.TEXT, image: Sequelize.STRING, ...ts });
    await qi.createTable('diseases', { id, crop_id: fkReq('crops'),
      name: { type: Sequelize.STRING, allowNull: false },
      model_label: { type: Sequelize.STRING, allowNull: false, unique: true },
      scientific_name: Sequelize.STRING, description: Sequelize.TEXT, causes: Sequelize.TEXT,
      severity: { type: Sequelize.ENUM('low', 'moderate', 'high', 'none'), allowNull: false, defaultValue: 'moderate' },
      is_healthy: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false }, ...ts });
    await qi.createTable('disease_symptoms', { id, disease_id: fkReq('diseases'),
      symptom: { type: Sequelize.STRING, allowNull: false }, description: Sequelize.TEXT, ...ts });
    await qi.createTable('disease_treatments', { id, disease_id: fkReq('diseases'),
      treatment_type: { type: Sequelize.STRING, allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      application_instructions: Sequelize.TEXT, safety_warnings: Sequelize.TEXT,
      source_url: Sequelize.STRING,
      verification_status: { type: Sequelize.STRING, allowNull: false, defaultValue: 'general-guidance' }, ...ts });
    await qi.createTable('stored_images', { id, user_id: fk('users', 'SET NULL'),
      data: { type: Sequelize.BLOB, allowNull: false },
      mime_type: { type: Sequelize.STRING, allowNull: false },
      original_name: Sequelize.STRING, size: Sequelize.INTEGER, ...ts });
    await qi.createTable('detection_histories', { id, user_id: fkReq('users'),
      disease_id: fk('diseases', 'SET NULL'), crop_id: fk('crops', 'SET NULL'),
      image_path: Sequelize.STRING, image_mime_type: Sequelize.STRING,
      confidence: { type: Sequelize.FLOAT, allowNull: false },
      status: { type: Sequelize.ENUM('completed', 'uncertain'), allowNull: false, defaultValue: 'completed' },
      is_healthy: Sequelize.BOOLEAN, ai_model: Sequelize.STRING, provider: Sequelize.STRING,
      inference_time_ms: Sequelize.INTEGER, threshold: Sequelize.FLOAT, warning: Sequelize.TEXT, ...ts });
    await qi.createTable('detection_predictions', { id, detection_id: fkReq('detection_histories'),
      disease_id: fk('diseases', 'SET NULL'), rank: { type: Sequelize.INTEGER, allowNull: false },
      label: { type: Sequelize.STRING, allowNull: false }, crop: Sequelize.STRING,
      disease_name: Sequelize.STRING, confidence: { type: Sequelize.FLOAT, allowNull: false }, ...ts });
    await qi.createTable('plant_reports', { id, user_id: fkReq('users'), crop_id: fk('crops', 'SET NULL'),
      description: { type: Sequelize.TEXT, allowNull: false },
      image_path: Sequelize.STRING, image_mime_type: Sequelize.STRING,
      status: { type: Sequelize.ENUM('open', 'reviewing', 'resolved', 'closed'), allowNull: false, defaultValue: 'open' }, ...ts });
    await qi.createTable('chat_sessions', { id, user_id: fkReq('users'),
      detection_id: fk('detection_histories', 'SET NULL'), title: Sequelize.STRING, ...ts });
    await qi.createTable('chat_messages', { id, session_id: fkReq('chat_sessions'),
      role: { type: Sequelize.ENUM('user', 'assistant', 'system'), allowNull: false },
      message: { type: Sequelize.TEXT, allowNull: false },
      source_type: { type: Sequelize.ENUM('database', 'llm', 'none', 'system'), allowNull: false, defaultValue: 'none' }, ...ts });
    await qi.createTable('feedbacks', { id, user_id: fkReq('users'),
      detection_id: fk('detection_histories', 'SET NULL'),
      rating: { type: Sequelize.INTEGER, allowNull: false }, comment: Sequelize.TEXT, ...ts });

    await qi.addIndex('diseases', ['crop_id']);
    await qi.addIndex('disease_symptoms', ['disease_id']);
    await qi.addIndex('disease_treatments', ['disease_id']);
    await qi.addIndex('detection_histories', ['user_id', 'created_at']);
    await qi.addIndex('detection_histories', ['disease_id']);
    await qi.addIndex('detection_predictions', ['detection_id']);
    await qi.addIndex('plant_reports', ['user_id', 'status']);
    await qi.addIndex('chat_sessions', ['user_id']);
    await qi.addIndex('chat_messages', ['session_id', 'created_at']);
    await qi.addIndex('feedbacks', ['user_id']);
    await qi.addIndex('stored_images', ['user_id']);
    // connect-pg-simple v10 does not create its table; create the standard
    // session schema here (IF NOT EXISTS keeps re-runs safe).
    await qi.sequelize.query(`CREATE TABLE IF NOT EXISTS "session" (
      "sid" varchar NOT NULL COLLATE "default",
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL,
      CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
    )`);
    await qi.sequelize.query('CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")');
  },
  async down(...args) {
    const { qi } = resolve(args);
    await qi.dropTable('session');
    for (const t of ['feedbacks', 'chat_messages', 'chat_sessions', 'plant_reports', 'detection_predictions',
      'detection_histories', 'stored_images', 'disease_treatments', 'disease_symptoms', 'diseases', 'crops', 'users']) {
      await qi.dropTable(t);
    }
  },
};
