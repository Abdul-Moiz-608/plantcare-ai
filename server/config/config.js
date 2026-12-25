// sequelize-cli config (reads the same env as the app).
require('dotenv').config();
const ssl = process.env.DATABASE_SSL === 'true' || /sslmode=require/i.test(process.env.DATABASE_URL || '');
const base = {
  dialect: 'postgres',
  logging: false,
  define: { underscored: true },
  dialectOptions: ssl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
};
const fromParts = {
  ...base,
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'plant_disease_db',
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
};
const cfg = process.env.DATABASE_URL ? { ...base, use_env_variable: 'DATABASE_URL' } : fromParts;
module.exports = { development: cfg, test: cfg, production: cfg };
