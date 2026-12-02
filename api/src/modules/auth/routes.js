const express = require('express');
const bcrypt = require('bcryptjs');
const { validate } = require('../../middleware/validate');
const { signToken, requireAuth } = require('../../middleware/auth');
const { HttpError } = require('../../middleware/errors');
const { loginSchema } = require('./schemas');

module.exports = function authRoutes({ prisma }) {
  const router = express.Router();

  router.post('/login', validate(loginSchema), async (req, res, next) => {
    try {
      const user = await prisma.user.findUnique({ where: { email: req.body.email } });
      const ok = user && user.actif && (await bcrypt.compare(req.body.password, user.passwordHash));
      if (!ok) throw new HttpError(401, 'E-mail ou mot de passe incorrect');
      req.log.info({ userId: user.id, role: user.role }, 'connexion réussie');
      res.json({
        token: signToken(user),
        user: { id: user.id, nom: user.nom, email: user.email, role: user.role },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({ id: req.user.sub, nom: req.user.nom, role: req.user.role });
  });

  return router;
};
