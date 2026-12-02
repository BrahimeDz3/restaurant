// Tous les montants sont stockés en centimes entiers (jamais en float).

/** Convertit un montant en dinars (ex. 12.5) en centimes (1250), arrondi au centime. */
function toCentimes(dinars) {
  if (typeof dinars !== 'number' || !Number.isFinite(dinars)) {
    throw new TypeError('montant invalide');
  }
  return Math.round(dinars * 100);
}

/** Formate des centimes pour l'affichage : 125050 -> "1 250,50 DA". */
function formatDA(centimes) {
  const dinars = (centimes / 100).toFixed(2);
  const [entier, dec] = dinars.split('.');
  return `${entier.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${dec} DA`;
}

/** Applique un pourcentage à un montant en centimes, arrondi au centime le plus proche. */
function pourcentage(centimes, taux) {
  return Math.round((centimes * taux) / 100);
}

module.exports = { toCentimes, formatDA, pourcentage };
