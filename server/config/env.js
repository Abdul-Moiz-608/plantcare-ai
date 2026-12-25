require('dotenv').config();
const path = require('path');

function bool(v, dflt = false) {
  if (v === undefined || v === null || v === '') return dflt;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
}
function num(v, dflt) { const n = Number(v); return Number.isFinite(n) && v !== '' && v != null ? n : dflt; }

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  port: num(process.env.PORT, 5000),
  // Neon/Vercel Marketplace may expose the connection string as
  // DATABASE_URL or POSTGRES_URL depending on the integration.
  databaseUrl: process.env.DATABASE_URL || process.env.POSTGRES_URL || null,
  dbHost: process.env.DB_HOST || process.env.PGHOST || 'localhost',
  dbPort: num(process.env.DB_PORT || process.env.PGPORT, 5432),
  dbName: process.env.DB_NAME || process.env.PGDATABASE || 'plant_disease_db',
  dbUser: process.env.DB_USER || process.env.PGUSER || 'postgres',
  dbPassword: process.env.DB_PASSWORD || process.env.PGPASSWORD || '',
  databaseSsl: bool(process.env.DATABASE_SSL) || /sslmode=require/i.test(process.env.DATABASE_URL || process.env.POSTGRES_URL || ''),
  sessionSecret: process.env.SESSION_SECRET || 'plantcare-dev-secret-change-me',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  aiServiceUrl: (process.env.AI_SERVICE_URL || '').replace(/\/+$/, '') || null,
  hfToken: process.env.HF_TOKEN || null,
  hfModelId: process.env.HF_MODEL_ID || process.env.MODEL_ID || 'mesabo/agri-plant-disease-resnet50',
  confidenceThreshold: Math.min(1, Math.max(0, num(process.env.CONFIDENCE_THRESHOLD, 0.6))),
  uploadDir: process.env.UPLOAD_DIR
    ? (path.isAbsolute(process.env.UPLOAD_DIR) ? process.env.UPLOAD_DIR : path.resolve(__dirname, '..', process.env.UPLOAD_DIR))
    : path.resolve(__dirname, '..', 'uploads'),
  maxFileSize: num(process.env.MAX_FILE_SIZE, 5 * 1024 * 1024),
  imageStorage: (process.env.IMAGE_STORAGE || 'auto').toLowerCase(),
  autoMigrate: bool(process.env.AUTO_MIGRATE),
  seedOnStart: bool(process.env.SEED_ON_START),
  llmProvider: (process.env.LLM_PROVIDER || '').toLowerCase() || null,
  groqApiKey: process.env.GROQ_API_KEY || null,
  groqApiKeyFallback: process.env.GROQ_API_KEY_FALLBACK || null,
  groqVisionModel: process.env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct',
  geminiApiKey: process.env.GEMINI_API_KEY || null,
  llmModel: process.env.LLM_MODEL || null,
  adminEmail: process.env.ADMIN_EMAIL || null,
  adminPassword: process.env.ADMIN_PASSWORD || null,
  adminName: process.env.ADMIN_NAME || 'Admin',
  isVercel: process.env.VERCEL === '1',
};

const warnings = [];
if (env.isProduction && !process.env.SESSION_SECRET) warnings.push('SESSION_SECRET is not set; set a long random value in production.');
if (!['auto', 'local', 'db'].includes(env.imageStorage)) warnings.push(`IMAGE_STORAGE="${env.imageStorage}" is not auto|local|db; treating as auto.`);
if (env.llmProvider && !['groq', 'gemini'].includes(env.llmProvider)) warnings.push(`LLM_PROVIDER="${env.llmProvider}" is not groq|gemini; LLM fallback disabled unless a key implies a provider.`);
env.warnings = warnings;
module.exports = env;
