const pino = require('pino');
const config = require('./config');

module.exports = pino({
  level: config.env === 'test' ? 'silent' : config.logLevel,
  base: { service: 'restaurant-api', version: config.version },
  redact: ['req.headers.authorization', '*.password', '*.passwordHash'],
});
