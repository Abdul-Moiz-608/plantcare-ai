const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');
const { aiStatus } = require('../services/aiProvider');
const { chatbotStatus } = require('../services/chatbot');
const env = require('../config/env');

// Public; must answer even when the DB is down. No secrets.
exports.health = asyncHandler(async (req, res) => {
  let connected = false;
  try {
    const { sequelize } = require('../config/database');
    await Promise.race([sequelize.authenticate(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))]);
    connected = true;
  } catch (e) { connected = false; }
  const ai = aiStatus();
  let reachable = null;
  if (env.aiServiceUrl) {
    try {
      const r = await Promise.race([fetch(`${env.aiServiceUrl}/health`), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))]);
      reachable = r.ok;
    } catch (e) { reachable = false; }
  }
  return ok(res, {
    status: connected ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    database: { connected, configured: Boolean(env.databaseUrl) },
    ai: { configured: ai.configured, provider: ai.provider, model: ai.model, reachable },
    chatbot: chatbotStatus(),
  });
});
