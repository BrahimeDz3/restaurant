const config = require('./config');
const logger = require('./logger');
const prisma = require('./lib/prisma');
const { createApp } = require('./app');

if (config.jwtSecretGenerated) {
  if (config.env === 'production' && process.env.REQUIRE_JWT_SECRET === 'true') {
    logger.fatal('JWT_SECRET est obligatoire en production');
    process.exit(1);
  }
  logger.warn(
    'JWT_SECRET absent : secret aléatoire généré (les sessions ne survivront pas au redémarrage)',
  );
}

const app = createApp({ prisma });
const server = app.listen(config.port, () => {
  logger.info({ port: config.port, version: config.version }, 'API démarrée');
});

// Arrêt propre : laisse finir les requêtes en cours (utile pendant un déploiement)
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    logger.info({ signal }, 'arrêt en cours');
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}
