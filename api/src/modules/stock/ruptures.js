const { produitsEnRupture } = require('../../metrics');

/** Met à jour l'indicateur /metrics « produits en rupture ». Ne bloque jamais la requête. */
async function mettreAJourRuptures(prisma) {
  try {
    const produits = await prisma.produit.findMany({
      where: { actif: true },
      select: { stock: true, seuil: true },
    });
    produitsEnRupture.set(produits.filter((p) => p.stock <= p.seuil).length);
  } catch {
    // l'indicateur sera recalculé au prochain mouvement
  }
}

module.exports = { mettreAJourRuptures };
