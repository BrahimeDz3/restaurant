// Règles de calcul du stock, en fonctions pures (testées dans tests/unit/stock.calcul.test.js).

const TYPES = ['ENTREE', 'SORTIE', 'PERTE', 'INVENTAIRE'];

/** Arrondi au millième, pour éviter les restes de calcul à virgule (0,30000000004). */
function arrondir(q) {
  return Math.round(q * 1000) / 1000;
}

/**
 * Calcule l'effet d'un mouvement sur le stock.
 * - ENTREE : ajoute la quantité ; SORTIE et PERTE : la retirent (refusé si le stock est insuffisant)
 * - INVENTAIRE : la quantité est le stock compté ; le mouvement enregistre l'écart
 * Renvoie { nouveauStock, delta } où delta est la quantité signée à enregistrer.
 */
function appliquerMouvement(stockActuel, type, quantite) {
  if (!TYPES.includes(type)) throw new RangeError(`Type de mouvement inconnu : ${type}`);
  if (typeof quantite !== 'number' || !Number.isFinite(quantite) || quantite < 0) {
    throw new RangeError('La quantité doit être un nombre positif');
  }
  if (type === 'INVENTAIRE') {
    return { nouveauStock: arrondir(quantite), delta: arrondir(quantite - stockActuel) };
  }
  if (quantite === 0) throw new RangeError('La quantité doit être supérieure à 0');
  const delta = type === 'ENTREE' ? quantite : -quantite;
  const nouveauStock = arrondir(stockActuel + delta);
  if (nouveauStock < 0) {
    throw new RangeError(`Stock insuffisant : ${stockActuel} disponible, ${quantite} demandé`);
  }
  return { nouveauStock, delta: arrondir(delta) };
}

/** Alertes d'un produit : rupture (stock <= seuil) et péremption dans les `jours` prochains jours. */
function alertes(produit, maintenant = new Date(), jours = 3) {
  const rupture = produit.stock <= produit.seuil;
  let peremption = false;
  if (produit.datePeremption) {
    const limite = new Date(maintenant.getTime() + jours * 24 * 3600 * 1000);
    peremption = new Date(produit.datePeremption) <= limite;
  }
  return { rupture, peremption };
}

/** Montant total d'un bon de commande, en centimes. */
function totalCommande(lignes) {
  return Math.round(lignes.reduce((s, l) => s + l.quantite * l.prixCentimes, 0));
}

module.exports = { TYPES, arrondir, appliquerMouvement, alertes, totalCommande };
