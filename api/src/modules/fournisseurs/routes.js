const express = require('express');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { fournisseurSchema, idParamSchema } = require('./schemas');
const fournisseursService = require('./service');

// Gestion des fournisseurs : le magasinier (ACHATS) et le gérant ; l'admin a toujours accès.
module.exports = function fournisseursRoutes({ prisma }) {
  const router = express.Router();
  const service = fournisseursService(prisma);
  const lecture = requireRole('ACHATS', 'GERANT');

  router.use(requireAuth);

  router.get('/', lecture, async (req, res, next) => {
    try {
      res.json(await service.lister({ inclureInactifs: req.query.inactifs === 'true' }));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', lecture, validate(idParamSchema, 'params'), async (req, res, next) => {
    try {
      res.json(await service.trouver(req.params.id));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', lecture, validate(fournisseurSchema), async (req, res, next) => {
    try {
      const f = await service.creer(req.body);
      req.log.info({ fournisseurId: f.id, par: req.user.sub }, 'fournisseur créé');
      res.status(201).json(f);
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/:id',
    lecture,
    validate(idParamSchema, 'params'),
    validate(fournisseurSchema),
    async (req, res, next) => {
      try {
        res.json(await service.modifier(req.params.id, req.body));
      } catch (err) {
        next(err);
      }
    },
  );

  // Désactivation réservée au gérant
  router.delete(
    '/:id',
    requireRole('GERANT'),
    validate(idParamSchema, 'params'),
    async (req, res, next) => {
      try {
        const f = await service.desactiver(req.params.id);
        req.log.info({ fournisseurId: f.id, par: req.user.sub }, 'fournisseur désactivé');
        res.json(f);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
};
