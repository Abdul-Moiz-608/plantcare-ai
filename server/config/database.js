const { Sequelize } = require('sequelize');
const env = require('./env');

const sslOptions = env.databaseSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {};
const common = {
  dialect: 'postgres',
  logging: false,
  pool: { max: env.isVercel ? 2 : 5, min: 0, acquire: 30000, idle: 10000 },
  define: { underscored: true, timestamps: true },
};

const sequelize = env.databaseUrl
  ? new Sequelize(env.databaseUrl, { ...common, dialectOptions: sslOptions })
  : new Sequelize(env.dbName, env.dbUser, env.dbPassword, {
      ...common, host: env.dbHost, port: env.dbPort, dialectOptions: sslOptions,
    });

// Raw pg pool config for connect-pg-simple (created lazily by middleware/session.js).
function pgPoolConfig() {
  const ssl = env.databaseSsl ? { rejectUnauthorized: false } : false;
  if (env.databaseUrl) return { connectionString: env.databaseUrl, ssl, max: env.isVercel ? 2 : 5 };
  return { host: env.dbHost, port: env.dbPort, database: env.dbName, user: env.dbUser, password: env.dbPassword, ssl, max: 5 };
}
module.exports = { sequelize, pgPoolConfig };
