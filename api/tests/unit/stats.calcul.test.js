const { joursPeriode, statsVentes } = require('../../src/modules/stats/calcul');

const ligne = (nom, quantite, prix, cout) => ({
  quantite,
  prixUnitaireCentimes: prix,
  coutUnitaireCentimes: cout,
  plat: { nom },
});
const ventes = [
  {
    createdAt: '2026-12-25T12:00:00Z',
    totalCentimes: 270000,
    lignes: [ligne('Burger', 2, 120000, 31000), ligne('Frites', 1, 30000, 2000)],
  },
  {
    createdAt: '2026-12-26T13:00:00Z',
    totalCentimes: 120000,
    lignes: [ligne('Burger', 1, 120000, 31000)],
  },
];

describe('joursPeriode', () => {
  test('les N derniers jours, du plus ancien au plus récent', () => {
    expect(joursPeriode(new Date('2026-12-26T15:00:00Z'), 3)).toEqual([
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
    ]);
  });
});

describe('statsVentes', () => {
  const s = statsVentes(ventes, ['2026-12-24', '2026-12-25', '2026-12-26']);
  test('chiffre d’affaires, nombre de ventes et ticket moyen', () => {
    expect(s).toMatchObject({ nbVentes: 2, caCentimes: 390000, ticketMoyenCentimes: 195000 });
  });
  test('marge = CA - coût des plats vendus', () => {
    expect(s.margeCentimes).toBe(390000 - (2 * 31000 + 2000 + 31000));
    expect(s.tauxMarge).toBe(75.6);
  });
  test('un jour sans vente apparaît à 0', () => {
    expect(s.parJour).toEqual([
      { jour: '2026-12-24', nbVentes: 0, caCentimes: 0 },
      { jour: '2026-12-25', nbVentes: 1, caCentimes: 270000 },
      { jour: '2026-12-26', nbVentes: 1, caCentimes: 120000 },
    ]);
  });
  test('plats les plus vendus, triés par quantité', () => {
    expect(s.topPlats.map((p) => [p.nom, p.quantite])).toEqual([
      ['Burger', 3],
      ['Frites', 1],
    ]);
  });
  test('aucune vente : tout à 0, sans division par zéro', () => {
    expect(statsVentes([], ['2026-12-26'])).toMatchObject({
      nbVentes: 0,
      caCentimes: 0,
      ticketMoyenCentimes: 0,
      tauxMarge: 0,
    });
  });
});
