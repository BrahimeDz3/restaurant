const { HttpError } = require('./errors');

/** Valide req[source] avec un schéma zod et remplace la valeur par la version nettoyée. */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        champ: i.path.join('.'),
        message: i.message,
      }));
      return next(new HttpError(400, 'Données invalides', details));
    }
    req[source] = result.data;
    next();
  };
}

module.exports = { validate };
