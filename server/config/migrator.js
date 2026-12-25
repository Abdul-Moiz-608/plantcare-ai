const path = require('path');
const { Umzug, SequelizeStorage } = require('umzug');
const { sequelize } = require('./database');

// Programmatic migrations for AUTO_MIGRATE; recorded in SequelizeMeta,
// the same table sequelize-cli uses, so both paths stay consistent.
function createMigrator() {
  return new Umzug({
    migrations: { glob: path.join(__dirname, '..', 'migrations', '*.js') },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize, tableName: 'SequelizeMeta' }),
    logger: console,
  });
}
module.exports = { createMigrator };
