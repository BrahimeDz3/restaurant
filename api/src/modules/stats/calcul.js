// Statistiques de ventes, en fonctions pures (tests/unit/stats.calcul.test.js).

const jourDe = (d) => new Date(d).toISOString().slice(0, 10);

/** Liste des jours AAAA-MM-JJ de la période, du plus ancien au plus récent. */
function joursPeriode(fin, nbJours) {
  const out = [];
  for (let i = nbJours - 1; i >= 0; i--)
    out.push(jourDe(new Date(fin.getTime() - i * 24 * 3600 * 1000)));
  return out;
}

/**
 * ventes : [{ createdAt, totalCentimes, lignes: [{ quantite, prixUnitaireCentimes, coutUnitaireCentimes, plat }] }]
 * Renvoie le chiffre d'affaires, le ticket moyen, la marge, le détail par jour et les plats les plus vendus.
 */
function statsVentes(ventes, jours) {
  const caCentimes = ventes.reduce((s, v) => s + v.totalCentimes, 0);
  const coutCentimes = ventes.reduce(
    (s, v) => s + v.lignes.reduce((t, l) => t + l.quantite * l.coutUnitaireCentimes, 0),
    0,
  );
  const parJour = jours.map((jour) => {
    const duJour = ventes.filter((v) => jourDe(v.createdAt) === jour);
    return {
      jour,
      nbVentes: duJour.length,
      caCentimes: duJour.reduce((s, v) => s + v.totalCentimes, 0),
    };
  });
  const plats = new Map();
  for (const v of ventes) {
    for (const l of v.lignes) {
      const nom = l.plat?.nom || `Plat ${l.platId}`;
      const p = plats.get(nom) || { nom, quantite: 0, caCentimes: 0, margeCentimes: 0 };
      p.quantite += l.quantite;
      p.caCentimes += l.quantite * l.prixUnitaireCentimes;
      p.margeCentimes += l.quantite * (l.prixUnitaireCentimes - l.coutUnitaireCentimes);
      plats.set(nom, p);
    }
  }
  const margeCentimes = caCentimes - coutCentimes;
  return {
    nbVentes: ventes.length,
    caCentimes,
    ticketMoyenCentimes: ventes.length ? Math.round(caCentimes / ventes.length) : 0,
    margeCentimes,
    tauxMarge: caCentimes ? Math.round((margeCentimes / caCentimes) * 1000) / 10 : 0,
    parJour,
    topPlats: [...plats.values()].sort((a, b) => b.quantite - a.quantite).slice(0, 5),
  };
}

module.exports = { joursPeriode, statsVentes, jourDe };
