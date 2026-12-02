const client = require('prom-client');

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Durée des requêtes HTTP',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.01, 0.05, 0.1, 0.3, 1, 3],
  registers: [register],
});

// Indicateurs métier : à incrémenter par les modules caisse et stock.
const ventesTotal = new client.Counter({
  name: 'restaurant_ventes_total',
  help: 'Nombre de ventes encaissées',
  registers: [register],
});
const produitsEnRupture = new client.Gauge({
  name: 'restaurant_produits_en_rupture',
  help: 'Nombre de produits sous le seuil d’alerte',
  registers: [register],
});

function metricsMiddleware(req, res, next) {
  const end = httpDuration.startTimer();
  res.on('finish', () => {
    const route = req.route ? req.baseUrl + req.route.path : 'non_route';
    end({ method: req.method, route, status: res.statusCode });
  });
  next();
}

module.exports = { register, metricsMiddleware, ventesTotal, produitsEnRupture };
