const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { HttpError } = require('../../middleware/errors');
const { ventesTotal } = require('../../metrics');
const { arrondir } = require('../stock/calcul');
const { mettreAJourRuptures } = require('../stock/ruptures');
const { coutPlat, besoinsIngredients, manques, totaux, bornesJour } = require('./calcul');
const { ecrireTicket } = require('./ticket');

const venteSchema = z.object({
  lignes: z
    .array(
      z.object({
        platId: z.coerce.number().int().positive(),
        quantite: z.coerce.number().int().positive('Quantité entière supérieure à 0'),
      }),
    )
    .min(1, 'La commande est vide'),
  moyenPaiement: z.enum(['ESPECES', 'CARTE'], {
    errorMap: () => ({ message: 'Moyen de paiement : ESPECES ou CARTE' }),
  }),
  remiseCentimes: z.coerce.number().int().min(0).default(0),
});
const clotureSchema = z.object({ totalCompteCentimes: z.coerce.number().int().min(0) });
const jourSchema = z.object({ jour: z.string().optional() });
const idParamSchema = z.object({ id: z.coerce.number().int().positive('Identifiant invalide') });
const inclureLignes = { lignes: { include: { plat: true } } };

// Caisse : encaisser (le stock baisse tout seul), ticket PDF, clôture du jour.
// Le journal est en lecture seule : aucune route ne modifie ni ne supprime une vente.
module.exports = function caisseRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth);
  const caisse = requireRole('CAISSIER', 'GERANT');

  router.post('/ventes', caisse, validate(venteSchema), async (req, res, next) => {
    try {
      const { lignes, moyenPaiement, remiseCentimes } = req.body;
      if (remiseCentimes > 0 && !['GERANT', 'ADMIN'].includes(req.user.role)) {
        throw new HttpError(403, 'Une remise doit être accordée par le gérant');
      }
      const { jour } = bornesJour();
      const vente = await prisma.$transaction(async (tx) => {
        if (await tx.cloture.findUnique({ where: { jour } })) {
          throw new HttpError(409, 'La caisse du jour est déjà clôturée');
        }
        const plats = await tx.plat.findMany({
          where: { id: { in: lignes.map((l) => l.platId) } },
          include: { ingredients: { include: { produit: true } } },
        });
        for (const l of lignes) {
          const plat = plats.find((p) => p.id === l.platId);
          if (!plat || !plat.actif) throw new HttpError(400, `Plat indisponible : ${l.platId}`);
        }
        const besoins = besoinsIngredients(lignes, plats);
        const produits = await tx.produit.findMany({ where: { id: { in: [...besoins.keys()] } } });
        const manquants = manques(besoins, produits);
        if (manquants.length > 0) {
          throw new HttpError(
            409,
            `Stock insuffisant : ${manquants.map((m) => m.produit?.nom).join(', ')}`,
          );
        }
        const detail = lignes.map((l) => {
          const plat = plats.find((p) => p.id === l.platId);
          return {
            platId: l.platId,
            quantite: l.quantite,
            prixUnitaireCentimes: plat.prixCentimes,
            coutUnitaireCentimes: coutPlat(plat) || 0,
          };
        });
        let t;
        try {
          t = totaux(detail, remiseCentimes);
        } catch (e) {
          throw new HttpError(400, e.message);
        }
        const creee = await tx.vente.create({
          data: {
            sousTotalCentimes: t.sousTotal,
            remiseCentimes: t.remise,
            totalCentimes: t.total,
            moyenPaiement,
            caissierId: req.user.sub,
            lignes: { create: detail },
          },
        });
        for (const [produitId, besoin] of besoins) {
          const p = produits.find((x) => x.id === produitId);
          await tx.produit.update({
            where: { id: produitId },
            data: { stock: arrondir(p.stock - besoin) },
          });
          await tx.mouvementStock.create({
            data: {
              produitId,
              type: 'SORTIE',
              quantite: -besoin,
              motif: `Vente n°${creee.id}`,
              userId: req.user.sub,
            },
          });
        }
        return tx.vente.findUnique({ where: { id: creee.id }, include: inclureLignes });
      });
      ventesTotal.inc();
      req.log.info({ venteId: vente.id, totalCentimes: vente.totalCentimes }, 'vente encaissée');
      await mettreAJourRuptures(prisma);
      res.status(201).json(vente);
    } catch (err) {
      next(err);
    }
  });

  router.get('/ventes', caisse, validate(jourSchema, 'query'), async (req, res, next) => {
    try {
      const { debut, fin } = bornesJour(req.query.jour || undefined);
      res.json(
        await prisma.vente.findMany({
          where: { createdAt: { gte: debut, lt: fin } },
          orderBy: { createdAt: 'desc' },
          include: inclureLignes,
        }),
      );
    } catch (err) {
      next(err instanceof RangeError ? new HttpError(400, err.message) : err);
    }
  });

  router.get(
    '/ventes/:id/ticket',
    caisse,
    validate(idParamSchema, 'params'),
    async (req, res, next) => {
      try {
        const vente = await prisma.vente.findUnique({
          where: { id: req.params.id },
          include: inclureLignes,
        });
        if (!vente) throw new HttpError(404, 'Vente introuvable');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="ticket-${vente.id}.pdf"`);
        ecrireTicket(vente, res);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/clotures', caisse, async (req, res, next) => {
    try {
      res.json(await prisma.cloture.findMany({ orderBy: { jour: 'desc' } }));
    } catch (err) {
      next(err);
    }
  });

  router.post('/clotures', caisse, validate(clotureSchema), async (req, res, next) => {
    try {
      const { jour, debut, fin } = bornesJour();
      const cloture = await prisma.$transaction(async (tx) => {
        if (await tx.cloture.findUnique({ where: { jour } })) {
          throw new HttpError(409, 'La caisse du jour est déjà clôturée');
        }
        const ventes = await tx.vente.findMany({
          where: { createdAt: { gte: debut, lt: fin }, clotureId: null },
        });
        const attendu = ventes.reduce((s, v) => s + v.totalCentimes, 0);
        const c = await tx.cloture.create({
          data: {
            jour,
            nbVentes: ventes.length,
            totalAttenduCentimes: attendu,
            totalCompteCentimes: req.body.totalCompteCentimes,
            ecartCentimes: req.body.totalCompteCentimes - attendu,
            userId: req.user.sub,
          },
        });
        await tx.vente.updateMany({
          where: { id: { in: ventes.map((v) => v.id) } },
          data: { clotureId: c.id },
        });
        return c;
      });
      req.log.info({ jour, ecartCentimes: cloture.ecartCentimes }, 'caisse clôturée');
      res.status(201).json(cloture);
    } catch (err) {
      next(err);
    }
  });

  return router;
};
