const {
  appliquerMouvement,
  alertes,
  totalCommande,
  arrondir,
} = require('../../src/modules/stock/calcul');

describe('appliquerMouvement', () => {
  test('une entrée ajoute au stock', () => {
    expect(appliquerMouvement(2, 'ENTREE', 3.5)).toEqual({ nouveauStock: 5.5, delta: 3.5 });
  });
  test('une perte retire du stock, avec un delta négatif', () => {
    expect(appliquerMouvement(5, 'PERTE', 1.2)).toEqual({ nouveauStock: 3.8, delta: -1.2 });
  });
  test('refuse une perte plus grande que le stock', () => {
    expect(() => appliquerMouvement(1, 'PERTE', 2)).toThrow('Stock insuffisant');
  });
  test("l'inventaire remplace le stock et enregistre l'écart", () => {
    expect(appliquerMouvement(10, 'INVENTAIRE', 8.5)).toEqual({ nouveauStock: 8.5, delta: -1.5 });
    expect(appliquerMouvement(10, 'INVENTAIRE', 0)).toEqual({ nouveauStock: 0, delta: -10 });
  });
  test('corrige les restes de calcul à virgule', () => {
    expect(appliquerMouvement(0.1, 'ENTREE', 0.2).nouveauStock).toBe(0.3);
  });
  test('refuse un type inconnu, une quantité négative ou nulle', () => {
    expect(() => appliquerMouvement(1, 'VOL', 1)).toThrow('Type de mouvement inconnu');
    expect(() => appliquerMouvement(1, 'ENTREE', -1)).toThrow(RangeError);
    expect(() => appliquerMouvement(1, 'ENTREE', 0)).toThrow('supérieure à 0');
  });
});

describe('alertes', () => {
  const maintenant = new Date('2026-12-26T10:00:00Z');
  test('rupture quand le stock atteint le seuil', () => {
    expect(alertes({ stock: 2, seuil: 2 }, maintenant).rupture).toBe(true);
    expect(alertes({ stock: 3, seuil: 2 }, maintenant).rupture).toBe(false);
  });
  test('péremption dans les 3 prochains jours', () => {
    expect(
      alertes({ stock: 5, seuil: 0, datePeremption: '2026-12-28' }, maintenant).peremption,
    ).toBe(true);
    expect(
      alertes({ stock: 5, seuil: 0, datePeremption: '2027-01-15' }, maintenant).peremption,
    ).toBe(false);
    expect(alertes({ stock: 5, seuil: 0, datePeremption: null }, maintenant).peremption).toBe(
      false,
    );
  });
});

describe('totalCommande', () => {
  test('somme quantité × prix, arrondie au centime', () => {
    expect(
      totalCommande([
        { quantite: 10, prixCentimes: 180000 },
        { quantite: 2.5, prixCentimes: 33 },
      ]),
    ).toBe(1800083);
  });
  test('arrondir garde 3 décimales', () => {
    expect(arrondir(1.23456)).toBe(1.235);
  });
});
