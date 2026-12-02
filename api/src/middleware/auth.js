const jwt = require('jsonwebtoken');
const config = require('../config');
const { HttpError } = require('./errors');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, nom: user.nom }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Authentification requise'));
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    next();
  } catch {
    next(new HttpError(401, 'Jeton invalide ou expiré'));
  }
}

/** Autorise seulement les rôles listés (ADMIN est toujours autorisé). */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'Authentification requise'));
    if (req.user.role !== 'ADMIN' && !roles.includes(req.user.role)) {
      return next(new HttpError(403, 'Accès refusé pour ce rôle'));
    }
    next();
  };
}

module.exports = { signToken, requireAuth, requireRole };
