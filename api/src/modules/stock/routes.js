const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { HttpError } = require('../../middleware/errors');
const { TYPES, appliquerMouvement } = require('./calcul');
const { mettreAJourRuptures } = require('./ruptures');

const mouvementSchema = z.object({
  produitId: z.coerce.number().int().positive('Produit requis'),
  type: z.enum(TYPES),
  quantite: z.coerce.number().min(0, 'Quantité positive'),
  motif: z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().max(200).optional()),
});

const listeSchema = z.object({ produitId: z.coerce.number().int().positive().optional() });

// Mouvements de stock. Le chef ne peut déclarer que des pertes.
module.exports = function stockRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth);

  router.get(
    '/mouvements',
    requireRole('ACHATS', 'GERANT', 'CHEF'),
    validate(listeSchema, 'query'),
    async (req, res, next) => {
      try {
        res.json(
          await prisma.mouvementStock.findMany({
            where: req.query.produitId ? { produitId: req.query.produitId } : {},
            orderBy: { createdAt: 'desc' },
            take: 100,
            include: { produit: { select: { nom: true, unite: true } } },
          }),
        );
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/mouvements',
    requireRole('ACHATS', 'GERANT', 'CHEF'),
    validate(mouvementSchema),
    async (req, res, next) => {
      try {
        const { produitId, type, quantite, motif } = req.body;
        if (req.user.role === 'CHEF' && type !== 'PERTE') {
          throw new HttpError(403, 'Le chef de cuisine ne peut déclarer que des pertes');
        }
        if (type === 'SORTIE') {
          throw new HttpError(400, 'Les sorties sont faites automatiquement par la caisse');
        }
        const mouvement = await prisma.$transaction(async (tx) => {
          const produit = await tx.produit.findUnique({ where: { id: produitId } });
          if (!produit) throw new HttpError(404, 'Produit introuvable');
          let calcul;
          try {
            calcul = appliquerMouvement(produit.stock, type, quantite);
          } catch (e) {
            throw new HttpError(400, e.message);
          }
          await tx.produit.update({
            where: { id: produitId },
            data: { stock: calcul.nouveauStock },
          });
          return tx.mouvementStock.create({
            data: { produitId, type, quantite: calcul.delta, motif, userId: req.user.sub },
          });
        });
        req.log.info({ produitId, type, delta: mouvement.quantite }, 'mouvement de stock');
        await mettreAJourRuptures(prisma);
        res.status(201).json(mouvement);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
};
