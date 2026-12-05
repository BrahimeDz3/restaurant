const { HttpError } = require('../../middleware/errors');

// Codes d'erreur Prisma : P2002 = valeur unique déjà utilisée, P2025 = enregistrement introuvable.
function traduireErreur(err) {
  if (err.code === 'P2002') return new HttpError(409, 'Un fournisseur porte déjà ce nom');
  if (err.code === 'P2025') return new HttpError(404, 'Fournisseur introuvable');
  return err;
}

module.exports = function fournisseursService(prisma) {
  return {
    lister({ inclureInactifs = false } = {}) {
      return prisma.fournisseur.findMany({
        where: inclureInactifs ? {} : { actif: true },
        orderBy: { nom: 'asc' },
      });
    },

    async trouver(id) {
      const f = await prisma.fournisseur.findUnique({ where: { id } });
      if (!f) throw new HttpError(404, 'Fournisseur introuvable');
      return f;
    },

    async creer(data) {
      try {
        return await prisma.fournisseur.create({ data });
      } catch (err) {
        throw traduireErreur(err);
      }
    },

    async modifier(id, data) {
      try {
        return await prisma.fournisseur.update({ where: { id }, data });
      } catch (err) {
        throw traduireErreur(err);
      }
    },

    // On ne supprime jamais un fournisseur : il reste lié aux anciens bons de commande.
    async desactiver(id) {
      try {
        return await prisma.fournisseur.update({ where: { id }, data: { actif: false } });
      } catch (err) {
        throw traduireErreur(err);
      }
    },
  };
};
