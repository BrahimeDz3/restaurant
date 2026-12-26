const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const pinoHttp = require('pino-http');
const crypto = require('crypto');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');
const config = require('./config');
const logger = require('./logger');
const { register, metricsMiddleware } = require('./metrics');
const { notFound, errorHandler } = require('./middleware/errors');
const authRoutes = require('./modules/auth/routes');
const fournisseursRoutes = require('./modules/fournisseurs/routes');
const produitsRoutes = require('./modules/produits/routes');
const stockRoutes = require('./modules/stock/routes');
const commandesRoutes = require('./modules/commandes/routes');
const platsRoutes = require('./modules/plats/routes');
const caisseRoutes = require('./modules/caisse/routes');
const statsRoutes = require('./modules/stats/routes');

/**
 * Fabrique de l'application. Les dépendances (prisma) sont injectées
 * pour pouvoir tester l'API sans vraie base de données.
 */
function createApp({ prisma }) {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '1mb' }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
      autoLogging: { ignore: (req) => ['/health', '/metrics'].includes(req.url) },
    }),
  );
  app.use(metricsMiddleware);

  // --- Exploitation ---
  app.get('/health', async (req, res) => {
    let db = 'up';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      db = 'down';
    }
    const status = db === 'up' ? 'ok' : 'degraded';
    res.status(db === 'up' ? 200 : 503).json({ status, db, version: config.version });
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  const openapi = yaml.load(fs.readFileSync(path.join(__dirname, 'docs/openapi.yaml'), 'utf8'));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

  // --- API métier (un module par dossier) ---
  app.use('/api/auth', authRoutes({ prisma }));
  app.use('/api/fournisseurs', fournisseursRoutes({ prisma }));
  app.use('/api/produits', produitsRoutes({ prisma }));
  app.use('/api/stock', stockRoutes({ prisma }));
  app.use('/api/commandes', commandesRoutes({ prisma }));
  app.use('/api/plats', platsRoutes({ prisma }));
  app.use('/api/caisse', caisseRoutes({ prisma }));
  app.use('/api/stats', statsRoutes({ prisma }));

  app.use('/api', notFound);

  // --- Interface React compilée (copiée dans api/public par le Dockerfile) ---
  const publicDir = path.join(__dirname, '..', 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir));
    app.get('*', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
