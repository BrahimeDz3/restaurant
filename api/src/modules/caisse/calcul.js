// Calculs de la carte et de la caisse, en fonctions pures (tests/unit/caisse.calcul.test.js).
const { convertir, coutParPortion } = require('../recettes/calcul');
const { arrondir } = require('../stock/calcul');

/** Coût d'une portion d'un plat, en centimes, à partir des prix d'achat actuels. null si incalculable. */
function coutPlat(plat) {
  if (!plat.ingredients || plat.ingredients.length === 0) return 0;
  try {
    const ingredients = plat.ingredients.map((i) => ({
      nom: i.produit.nom,
      quantite: i.quantite,
      unite: i.unite,
      prixCentimes: i.produit.prixCentimes,
      unitePrix: i.produit.unite,
    }));
    return coutParPortion(ingredients, plat.portions || 1);
  } catch {
    return null;
  }
}

/**
 * Quantité de chaque produit nécessaire pour une commande, dans l'unité du produit.
 * lignes : [{ platId, quantite }] ; plats : avec ingredients[].produit. Renvoie Map produitId -> quantité.
 */
function besoinsIngredients(lignes, plats) {
  const besoins = new Map();
  for (const ligne of lignes) {
    const plat = plats.find((p) => p.id === ligne.platId);
    if (!plat) throw new RangeError(`Plat inconnu : ${ligne.platId}`);
    for (const ing of plat.ingredients || []) {
      const parPortion =
        convertir(ing.quantite, ing.unite, ing.produit.unite) / (plat.portions || 1);
      const total = (besoins.get(ing.produitId) || 0) + parPortion * ligne.quantite;
      besoins.set(ing.produitId, arrondir(total));
    }
  }
  return besoins;
}

/** Produits dont le stock ne suffit pas : [{ produit, besoin }]. */
function manques(besoins, produits) {
  const out = [];
  for (const [produitId, besoin] of besoins) {
    const produit = produits.find((p) => p.id === produitId);
    if (!produit || produit.stock < besoin) out.push({ produit, besoin });
  }
  return out;
}

/** Un plat peut-il être servi (n portions) avec le stock actuel ? */
function disponible(plat, n = 1) {
  try {
    const besoins = besoinsIngredients([{ platId: plat.id, quantite: n }], [plat]);
    const produits = (plat.ingredients || []).map((i) => i.produit);
    return manques(besoins, produits).length === 0;
  } catch {
    return false;
  }
}

/** Totaux d'une vente en centimes. La remise ne peut pas dépasser le sous-total. */
function totaux(lignes, remiseCentimes = 0) {
  if (!Number.isInteger(remiseCentimes) || remiseCentimes < 0)
    throw new RangeError('Remise invalide');
  const sousTotal = lignes.reduce((s, l) => s + l.quantite * l.prixUnitaireCentimes, 0);
  if (remiseCentimes > sousTotal) throw new RangeError('La remise dépasse le montant de la vente');
  return { sousTotal, remise: remiseCentimes, total: sousTotal - remiseCentimes };
}

/** Jour AAAA-MM-JJ et ses bornes [début, fin[ en UTC. */
function bornesJour(jour = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) throw new RangeError('Jour attendu au format AAAA-MM-JJ');
  const debut = new Date(`${jour}T00:00:00.000Z`);
  return { jour, debut, fin: new Date(debut.getTime() + 24 * 3600 * 1000) };
}

module.exports = { coutPlat, besoinsIngredients, manques, disponible, totaux, bornesJour };
