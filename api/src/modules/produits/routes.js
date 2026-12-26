const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { HttpError } = require('../../middleware/errors');
const { produitSchema, idParamSchema } = require('./schemas');
const { alertes } = require('../stock/calcul');
const { mettreAJourRuptures } = require('../stock/ruptures');

function traduire(err) {
  if (err.code === 'P2002') return new HttpError(409, 'Un produit porte déjà ce nom');
  if (err.code === 'P2025') return new HttpError(404, 'Produit introuvable');
  if (err.code === 'P2003') return new HttpError(400, 'Fournisseur inconnu');
  return err;
}

const avecAlertes = (p) => ({ ...p, alertes: alertes(p) });

// Produits : lecture par achats, gérant et chef ; écriture par achats et gérant.
module.exports = function produitsRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth);
  const lecture = requireRole('ACHATS', 'GERANT', 'CHEF');
  const ecriture = requireRole('ACHATS', 'GERANT');

  router.get('/', lecture, async (req, res, next) => {
    try {
      const produits = await prisma.produit.findMany({
        where: { actif: true },
        orderBy: { nom: 'asc' },
        include: { fournisseur: { select: { id: true, nom: true } } },
      });
      res.json(produits.map(avecAlertes));
    } catch (err) {
      next(err);
    }
  });

  router.get('/alertes', lecture, async (req, res, next) => {
    try {
      const produits = await prisma.produit.findMany({
        where: { actif: true },
        orderBy: { nom: 'asc' },
      });
      res.json(produits.map(avecAlertes).filter((p) => p.alertes.rupture || p.alertes.peremption));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', ecriture, validate(produitSchema), async (req, res, next) => {
    try {
      const p = await prisma.produit.create({ data: req.body });
      await mettreAJourRuptures(prisma);
      res.status(201).json(avecAlertes(p));
    } catch (err) {
      next(traduire(err));
    }
  });

  router.put(
    '/:id',
    ecriture,
    validate(idParamSchema, 'params'),
    validate(produitSchema),
    async (req, res, next) => {
      try {
        const p = await prisma.produit.update({ where: { id: req.params.id }, data: req.body });
        await mettreAJourRuptures(prisma);
        res.json(avecAlertes(p));
      } catch (err) {
        next(traduire(err));
      }
    },
  );

  return router;
};
