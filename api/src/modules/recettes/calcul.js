// Calculs de coût de revient et de marge d'un plat.
// Fonctions pures (sans base de données) : faciles à tester et à réutiliser
// par le module recettes, la carte et le tableau de bord.
// Tous les montants sont en centimes entiers (100 centimes = 1 DA).

// Chaque unité est rattachée à une famille et à un facteur vers l'unité de base de la famille.
const UNITES = {
  g: { famille: 'masse', facteur: 1 },
  kg: { famille: 'masse', facteur: 1000 },
  ml: { famille: 'volume', facteur: 1 },
  cl: { famille: 'volume', facteur: 10 },
  l: { famille: 'volume', facteur: 1000 },
  piece: { famille: 'piece', facteur: 1 },
};

function verifierNombre(valeur, nom, { strictementPositif = false } = {}) {
  if (typeof valeur !== 'number' || !Number.isFinite(valeur)) {
    throw new TypeError(`${nom} doit être un nombre`);
  }
  if (valeur < 0 || (strictementPositif && valeur === 0)) {
    throw new RangeError(`${nom} doit être ${strictementPositif ? 'supérieur à 0' : 'positif'}`);
  }
}

/** Convertit une quantité d'une unité à une autre de la même famille (ex. 250 g → 0,25 kg). */
function convertir(quantite, de, vers) {
  verifierNombre(quantite, 'La quantité');
  const u1 = UNITES[de];
  const u2 = UNITES[vers];
  if (!u1) throw new RangeError(`Unité inconnue : ${de}`);
  if (!u2) throw new RangeError(`Unité inconnue : ${vers}`);
  if (u1.famille !== u2.famille) {
    throw new RangeError(`Impossible de convertir des ${de} en ${vers}`);
  }
  return (quantite * u1.facteur) / u2.facteur;
}

/**
 * Coût d'un ingrédient, NON arrondi (on arrondit une seule fois sur le total).
 * Exemple : { nom: 'Viande hachée', quantite: 150, unite: 'g', prixCentimes: 180000, unitePrix: 'kg' }
 * = 150 g de viande à 1 800 DA le kg.
 */
function coutIngredient({ nom = 'Ingrédient', quantite, unite, prixCentimes, unitePrix }) {
  if (prixCentimes === undefined || prixCentimes === null) {
    throw new RangeError(`${nom} : prix manquant`);
  }
  verifierNombre(prixCentimes, `${nom} : le prix`);
  return convertir(quantite, unite, unitePrix) * prixCentimes;
}

/** Coût total d'une recette, arrondi au centime. */
function coutRecette(ingredients) {
  if (!Array.isArray(ingredients) || ingredients.length === 0) {
    throw new RangeError('Une recette doit contenir au moins un ingrédient');
  }
  const total = ingredients.reduce((somme, ing) => somme + coutIngredient(ing), 0);
  return Math.round(total);
}

/** Coût d'une portion quand la recette en produit plusieurs (rendement). */
function coutParPortion(ingredients, portions = 1) {
  verifierNombre(portions, 'Le nombre de portions', { strictementPositif: true });
  const total = ingredients.reduce((somme, ing) => somme + coutIngredient(ing), 0);
  return Math.round(total / portions);
}

/**
 * Marge d'un plat.
 * - margeCentimes : prix de vente - coût
 * - tauxMarge : part du prix de vente qui reste au restaurant, en %, 1 décimale
 * - coefficient : prix de vente / coût, 2 décimales (en restauration on vise souvent 3 à 4)
 */
function marge(prixVenteCentimes, coutCentimes) {
  verifierNombre(prixVenteCentimes, 'Le prix de vente', { strictementPositif: true });
  verifierNombre(coutCentimes, 'Le coût');
  const margeCentimes = prixVenteCentimes - coutCentimes;
  return {
    margeCentimes,
    tauxMarge: Math.round((margeCentimes / prixVenteCentimes) * 1000) / 10,
    coefficient:
      coutCentimes === 0 ? null : Math.round((prixVenteCentimes / coutCentimes) * 100) / 100,
  };
}

/** Prix de vente conseillé : coût × coefficient, arrondi aux 10 DA supérieurs. */
function prixConseille(coutCentimes, coefficient = 3.5) {
  verifierNombre(coutCentimes, 'Le coût');
  verifierNombre(coefficient, 'Le coefficient', { strictementPositif: true });
  const DIX_DA = 1000;
  return Math.ceil((coutCentimes * coefficient) / DIX_DA) * DIX_DA;
}

module.exports = {
  UNITES,
  convertir,
  coutIngredient,
  coutRecette,
  coutParPortion,
  marge,
  prixConseille,
};
