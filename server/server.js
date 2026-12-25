const env = require('./config/env');
const app = require('./app');
env.warnings.forEach((w) => console.warn(`[config] ${w}`));
app.listen(env.port, () => console.log(`PlantCare AI server listening on port ${env.port} (${env.nodeEnv})`));
