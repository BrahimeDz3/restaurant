const { z } = require('zod');

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

module.exports = { loginSchema };
