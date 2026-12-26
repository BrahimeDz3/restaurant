const {
  coutPlat,
  besoinsIngredients,
  manques,
  disponible,
  totaux,
  bornesJour,
} = require('../../src/modules/caisse/calcul');

const viande = { id: 1, nom: 'Viande hachée', unite: 'kg', prixCentimes: 180000, stock: 1 };
const pain = { id: 2, nom: 'Pain burger', unite: 'piece', prixCentimes: 4000, stock: 3 };
const burger = {
  id: 10,
  portions: 1,
  prixCentimes: 120000,
  actif: true,
  ingredients: [
    { produitId: 1, quantite: 150, unite: 'g', produit: viande },
    { produitId: 2, quantite: 1, unite: 'piece', produit: pain },
  ],
};

describe('coutPlat', () => {
  test('coût d’une portion à partir des prix d’achat', () => {
    expect(coutPlat(burger)).toBe(31000); // 270 DA de viande + 40 DA de pain
  });
  test('un plat sans ingrédient coûte 0', () => {
    expect(coutPlat({ ingredients: [] })).toBe(0);
  });
  test('null si les unités sont incompatibles', () => {
    expect(
      coutPlat({ portions: 1, ingredients: [{ quantite: 1, unite: 'l', produit: viande }] }),
    ).toBeNull();
  });
});

describe('besoinsIngredients et manques', () => {
  test('additionne les besoins de toutes les lignes, dans l’unité du produit', () => {
    const b = besoinsIngredients([{ platId: 10, quantite: 2 }], [burger]);
    expect(b.get(1)).toBe(0.3); // 2 × 150 g = 0,3 kg
    expect(b.get(2)).toBe(2);
  });
  test('tient compte du rendement (portions)', () => {
    const sauce = {
      id: 11,
      portions: 4,
      ingredients: [{ produitId: 1, quantite: 1, unite: 'kg', produit: viande }],
    };
    expect(besoinsIngredients([{ platId: 11, quantite: 2 }], [sauce]).get(1)).toBe(0.5);
  });
  test('liste les produits en quantité insuffisante', () => {
    const b = besoinsIngredients([{ platId: 10, quantite: 4 }], [burger]);
    expect(manques(b, [viande, pain]).map((m) => m.produit.nom)).toEqual(['Pain burger']);
  });
  test('plat inconnu : erreur', () => {
    expect(() => besoinsIngredients([{ platId: 99, quantite: 1 }], [burger])).toThrow(
      'Plat inconnu',
    );
  });
  test('disponible selon le stock', () => {
    expect(disponible(burger)).toBe(true);
    expect(disponible(burger, 4)).toBe(false);
  });
});

describe('totaux', () => {
  const lignes = [
    { quantite: 2, prixUnitaireCentimes: 120000 },
    { quantite: 1, prixUnitaireCentimes: 30000 },
  ];
  test('sous-total, remise et total en centimes', () => {
    expect(totaux(lignes, 20000)).toEqual({ sousTotal: 270000, remise: 20000, total: 250000 });
  });
  test('refuse une remise plus grande que la vente', () => {
    expect(() => totaux(lignes, 300000)).toThrow('dépasse');
  });
  test('refuse une remise négative ou décimale', () => {
    expect(() => totaux(lignes, -1)).toThrow('Remise invalide');
    expect(() => totaux(lignes, 1.5)).toThrow('Remise invalide');
  });
});

describe('bornesJour', () => {
  test('début et fin du jour en UTC', () => {
    const { debut, fin } = bornesJour('2026-12-26');
    expect(debut.toISOString()).toBe('2026-12-26T00:00:00.000Z');
    expect(fin.toISOString()).toBe('2026-12-27T00:00:00.000Z');
  });
  test('refuse un format invalide', () => {
    expect(() => bornesJour('26/12/2026')).toThrow('AAAA-MM-JJ');
  });
});
