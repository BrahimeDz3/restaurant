const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { alertes } = require('../stock/calcul');
const { joursPeriode, statsVentes } = require('./calcul');

const querySchema = z.object({ jours: z.coerce.number().int().min(1).max(31).default(7) });

// Tableau de bord du gérant : ventes des N derniers jours et alertes de stock.
module.exports = function statsRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('GERANT'));

  router.get('/', validate(querySchema, 'query'), async (req, res, next) => {
    try {
      const nb = req.query.jours;
      const maintenant = new Date();
      const jours = joursPeriode(maintenant, nb);
      const debut = new Date(`${jours[0]}T00:00:00.000Z`);
      const [ventes, produits] = await Promise.all([
        prisma.vente.findMany({
          where: { createdAt: { gte: debut } },
          include: { lignes: { include: { plat: true } } },
        }),
        prisma.produit.findMany({ where: { actif: true } }),
      ]);
      const enAlerte = produits
        .map((p) => ({ nom: p.nom, stock: p.stock, unite: p.unite, ...alertes(p, maintenant) }))
        .filter((p) => p.rupture || p.peremption);
      res.json({
        periode: { debut: jours[0], fin: jours[jours.length - 1], jours: nb },
        ...statsVentes(ventes, jours),
        alertes: enAlerte,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
};
