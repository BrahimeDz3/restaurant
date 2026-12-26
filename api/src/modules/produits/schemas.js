const { z } = require('zod');
const { UNITES } = require('../recettes/calcul');

const optionnel = (schema) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const produitSchema = z.object({
  nom: z.string({ required_error: 'Nom requis' }).trim().min(2, 'Au moins 2 caractères').max(100),
  unite: z.enum(Object.keys(UNITES), {
    errorMap: () => ({ message: `Unité attendue : ${Object.keys(UNITES).join(', ')}` }),
  }),
  prixCentimes: z.coerce.number().int().min(0, 'Prix positif'),
  seuil: z.coerce.number().min(0, 'Seuil positif').default(0),
  datePeremption: optionnel(z.coerce.date()),
  fournisseurId: optionnel(z.coerce.number().int().positive()),
});

const idParamSchema = z.object({ id: z.coerce.number().int().positive('Identifiant invalide') });

module.exports = { produitSchema, idParamSchema };
