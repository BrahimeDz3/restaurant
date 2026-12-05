const { z } = require('zod');

// Une chaîne vide envoyée par un formulaire est traitée comme « non renseignée ».
const optionnel = (schema) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    schema.optional(),
  );

const fournisseurSchema = z.object({
  nom: z
    .string({ required_error: 'Nom requis' })
    .trim()
    .min(2, 'Le nom doit contenir au moins 2 caractères')
    .max(100),
  telephone: optionnel(
    z
      .string()
      .trim()
      .regex(/^\+?[0-9 ]{8,20}$/, 'Téléphone invalide (chiffres, espaces et + uniquement)'),
  ),
  email: optionnel(z.string().trim().toLowerCase().email('E-mail invalide')),
  adresse: optionnel(z.string().trim().max(255)),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Identifiant invalide'),
});

module.exports = { fournisseurSchema, idParamSchema };
