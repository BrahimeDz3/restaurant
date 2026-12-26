const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { HttpError } = require('../../middleware/errors');
const { arrondir, totalCommande } = require('../stock/calcul');
const { mettreAJourRuptures } = require('../stock/ruptures');

const commandeSchema = z.object({
  fournisseurId: z.coerce.number().int().positive('Fournisseur requis'),
  lignes: z
    .array(
      z.object({
        produitId: z.coerce.number().int().positive(),
        quantite: z.coerce.number().positive('Quantité supérieure à 0'),
        prixCentimes: z.coerce.number().int().min(0),
      }),
    )
    .min(1, 'Au moins une ligne'),
});

const receptionSchema = z.object({
  lignes: z
    .array(
      z.object({
        ligneId: z.coerce.number().int().positive(),
        quantiteRecue: z.coerce.number().min(0),
      }),
    )
    .min(1),
});

const idParamSchema = z.object({ id: z.coerce.number().int().positive('Identifiant invalide') });
const inclure = {
  lignes: { include: { produit: { select: { nom: true, unite: true } } } },
  fournisseur: { select: { nom: true } },
};
const avecTotal = (b) => ({ ...b, totalCentimes: totalCommande(b.lignes || []) });

// Bons de commande : BROUILLON (achats) -> VALIDE (gérant) -> RECU (achats, le stock augmente).
module.exports = function commandesRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth);
  const achats = requireRole('ACHATS', 'GERANT');

  async function charger(id) {
    const bon = await prisma.bonCommande.findUnique({ where: { id }, include: inclure });
    if (!bon) throw new HttpError(404, 'Bon de commande introuvable');
    return bon;
  }

  router.get('/', achats, async (req, res, next) => {
    try {
      const bons = await prisma.bonCommande.findMany({
        orderBy: { createdAt: 'desc' },
        include: inclure,
      });
      res.json(bons.map(avecTotal));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', achats, validate(commandeSchema), async (req, res, next) => {
    try {
      const bon = await prisma.bonCommande.create({
        data: {
          fournisseurId: req.body.fournisseurId,
          creeParId: req.user.sub,
          lignes: { create: req.body.lignes },
        },
        include: inclure,
      });
      req.log.info({ bonId: bon.id }, 'bon de commande créé');
      res.status(201).json(avecTotal(bon));
    } catch (err) {
      next(err.code === 'P2003' ? new HttpError(400, 'Fournisseur ou produit inconnu') : err);
    }
  });

  router.post(
    '/:id/valider',
    requireRole('GERANT'),
    validate(idParamSchema, 'params'),
    async (req, res, next) => {
      try {
        const bon = await charger(req.params.id);
        if (bon.statut !== 'BROUILLON')
          throw new HttpError(409, `Bon déjà ${bon.statut.toLowerCase()}`);
        const maj = await prisma.bonCommande.update({
          where: { id: bon.id },
          data: { statut: 'VALIDE', valideParId: req.user.sub },
          include: inclure,
        });
        res.json(avecTotal(maj));
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/reception',
    achats,
    validate(idParamSchema, 'params'),
    validate(receptionSchema),
    async (req, res, next) => {
      try {
        const bon = await charger(req.params.id);
        if (bon.statut !== 'VALIDE') {
          throw new HttpError(409, 'Seul un bon validé par le gérant peut être réceptionné');
        }
        const recues = new Map(req.body.lignes.map((l) => [l.ligneId, l.quantiteRecue]));
        await prisma.$transaction(async (tx) => {
          for (const ligne of bon.lignes) {
            const q = recues.has(ligne.id) ? recues.get(ligne.id) : ligne.quantite;
            await tx.ligneCommande.update({ where: { id: ligne.id }, data: { quantiteRecue: q } });
            if (q > 0) {
              const produit = await tx.produit.findUnique({ where: { id: ligne.produitId } });
              await tx.produit.update({
                where: { id: ligne.produitId },
                data: { stock: arrondir(produit.stock + q), prixCentimes: ligne.prixCentimes },
              });
              await tx.mouvementStock.create({
                data: {
                  produitId: ligne.produitId,
                  type: 'ENTREE',
                  quantite: q,
                  motif: `Réception du bon n°${bon.id}`,
                  userId: req.user.sub,
                },
              });
            }
          }
          await tx.bonCommande.update({
            where: { id: bon.id },
            data: { statut: 'RECU', recuLe: new Date() },
          });
        });
        req.log.info({ bonId: bon.id }, 'bon de commande réceptionné');
        await mettreAJourRuptures(prisma);
        res.json(avecTotal(await charger(bon.id)));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
};
