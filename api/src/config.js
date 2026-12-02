const crypto = require('crypto');

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  logLevel: process.env.LOG_LEVEL || 'info',
  version: (process.env.GIT_SHA || 'dev').slice(0, 7),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: '8h',
  jwtSecretGenerated: false,
};

// En démo, si aucun secret n'est fourni, on en génère un aléatoire (jamais dans le code).
if (!config.jwtSecret) {
  config.jwtSecret = crypto.randomBytes(32).toString('hex');
  config.jwtSecretGenerated = true;
}

module.exports = config;
