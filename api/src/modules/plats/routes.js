const express = require('express');
const { z } = require('zod');
const { requireAuth, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const { HttpError } = require('../../middleware/errors');
const { convertir, marge, UNITES } = require('../recettes/calcul');
const { coutPlat, disponible } = require('../caisse/calcul');

const platSchema = z.object({
  nom: z.string({ required_error: 'Nom requis' }).trim().min(2, 'Au moins 2 caractères').max(100),
  categorie: z.string().trim().min(2).max(50),
  prixCentimes: z.coerce.number().int().positive('Prix de vente supérieur à 0'),
  portions: z.coerce.number().int().min(1).default(1),
  actif: z.boolean().default(true),
  ingredients: z
    .array(
      z.object({
        produitId: z.coerce.number().int().positive(),
        quantite: z.coerce.number().positive('Quantité supérieure à 0'),
        unite: z.enum(Object.keys(UNITES)),
      }),
    )
    .default([]),
});
const idParamSchema = z.object({ id: z.coerce.number().int().positive('Identifiant invalide') });
const inclure = { ingredients: { include: { produit: true } } };

/** Ajoute au plat son coût de revient, sa marge et sa disponibilité selon le stock. */
function enrichir(plat) {
  const coutCentimes = coutPlat(plat);
  return {
    ...plat,
    coutCentimes,
    marge: coutCentimes === null ? null : marge(plat.prixCentimes, coutCentimes),
    disponible: plat.actif && disponible(plat),
  };
}

// Fiches recettes et carte. Tout le personnel lit la carte ; le chef et le gérant la modifient.
module.exports = function platsRoutes({ prisma }) {
  const router = express.Router();
  router.use(requireAuth);
  const ecriture = requireRole('CHEF', 'GERANT');

  async function verifierIngredients(ingredients) {
    const ids = [...new Set(ingredients.map((i) => i.produitId))];
    if (ids.length !== ingredients.length)
      throw new HttpError(400, 'Un produit apparaît deux fois');
    const produits = await prisma.produit.findMany({ where: { id: { in: ids } } });
    for (const ing of ingredients) {
      const p = produits.find((x) => x.id === ing.produitId);
      if (!p) throw new HttpError(400, `Produit inconnu : ${ing.produitId}`);
      try {
        convertir(ing.quantite, ing.unite, p.unite);
      } catch {
        throw new HttpError(400, `${p.nom} se compte en ${p.unite}, pas en ${ing.unite}`);
      }
    }
  }

  router.get('/', async (req, res, next) => {
    try {
      const plats = await prisma.plat.findMany({ orderBy: { nom: 'asc' }, include: inclure });
      res.json(plats.map(enrichir));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', ecriture, validate(platSchema), async (req, res, next) => {
    try {
      const { ingredients, ...plat } = req.body;
      await verifierIngredients(ingredients);
      const cree = await prisma.plat.create({
        data: { ...plat, ingredients: { create: ingredients } },
        include: inclure,
      });
      req.log.info({ platId: cree.id }, 'plat créé');
      res.status(201).json(enrichir(cree));
    } catch (err) {
      next(err.code === 'P2002' ? new HttpError(409, 'Un plat porte déjà ce nom') : err);
    }
  });

  router.put(
    '/:id',
    ecriture,
    validate(idParamSchema, 'params'),
    validate(platSchema),
    async (req, res, next) => {
      try {
        const { ingredients, ...plat } = req.body;
        await verifierIngredients(ingredients);
        const maj = await prisma.$transaction(async (tx) => {
          const existe = await tx.plat.findUnique({ where: { id: req.params.id } });
          if (!existe) throw new HttpError(404, 'Plat introuvable');
          await tx.recetteIngredient.deleteMany({ where: { platId: req.params.id } });
          return tx.plat.update({
            where: { id: req.params.id },
            data: { ...plat, ingredients: { create: ingredients } },
            include: inclure,
          });
        });
        res.json(enrichir(maj));
      } catch (err) {
        next(err.code === 'P2002' ? new HttpError(409, 'Un plat porte déjà ce nom') : err);
      }
    },
  );

  return router;
};
