const {
  convertir,
  coutIngredient,
  coutRecette,
  coutParPortion,
  marge,
  prixConseille,
} = require('../../src/modules/recettes/calcul');

// Recette d'exemple : un burger maison.
// Prix en centimes : 180000 = 1 800 DA le kg.
const BURGER = [
  { nom: 'Viande hachée', quantite: 150, unite: 'g', prixCentimes: 180000, unitePrix: 'kg' }, // 270 DA
  { nom: 'Pain burger', quantite: 1, unite: 'piece', prixCentimes: 4000, unitePrix: 'piece' }, // 40 DA
  { nom: 'Fromage', quantite: 20, unite: 'g', prixCentimes: 120000, unitePrix: 'kg' }, // 24 DA
  { nom: 'Sauce', quantite: 15, unite: 'ml', prixCentimes: 60000, unitePrix: 'l' }, // 9 DA
];

describe('convertir', () => {
  test('convertit dans une même famille', () => {
    expect(convertir(250, 'g', 'kg')).toBe(0.25);
    expect(convertir(1.5, 'l', 'ml')).toBe(1500);
    expect(convertir(33, 'cl', 'l')).toBeCloseTo(0.33);
  });
  test('refuse de mélanger masse et volume', () => {
    expect(() => convertir(1, 'kg', 'l')).toThrow('Impossible de convertir');
  });
  test('refuse une unité inconnue ou une quantité négative', () => {
    expect(() => convertir(1, 'tasse', 'l')).toThrow('Unité inconnue');
    expect(() => convertir(-5, 'g', 'kg')).toThrow(RangeError);
  });
});

describe('coutIngredient', () => {
  test('150 g de viande à 1 800 DA/kg = 270 DA', () => {
    expect(coutIngredient(BURGER[0])).toBe(27000);
  });
  test('signale un prix manquant avec le nom de l’ingrédient', () => {
    expect(() =>
      coutIngredient({ nom: 'Safran', quantite: 1, unite: 'g', unitePrix: 'g' }),
    ).toThrow('Safran : prix manquant');
  });
});

describe('coutRecette', () => {
  test('additionne tous les ingrédients', () => {
    expect(coutRecette(BURGER)).toBe(34300); // 270 + 40 + 24 + 9 = 343 DA
  });
  test('arrondit une seule fois, sur le total', () => {
    // 3 ingrédients à 0,4 centime chacun : arrondir chacun donnerait 0, le total exact est 1,2 → 1
    const miettes = Array(3).fill({ quantite: 1, unite: 'g', prixCentimes: 400, unitePrix: 'kg' });
    expect(coutRecette(miettes)).toBe(1);
  });
  test('un ingrédient gratuit ne change rien', () => {
    const avecEau = [
      ...BURGER,
      { nom: 'Eau', quantite: 100, unite: 'ml', prixCentimes: 0, unitePrix: 'l' },
    ];
    expect(coutRecette(avecEau)).toBe(34300);
  });
  test('refuse une recette vide', () => {
    expect(() => coutRecette([])).toThrow('au moins un ingrédient');
  });
});

describe('coutParPortion', () => {
  test('divise par le rendement', () => {
    const sauce = [{ quantite: 1, unite: 'kg', prixCentimes: 100000, unitePrix: 'kg' }]; // 1 000 DA
    expect(coutParPortion(sauce, 8)).toBe(12500); // 125 DA la portion
  });
  test('arrondit au centime : 1 000 DA / 3 = 333,33 DA', () => {
    const plat = [{ quantite: 1, unite: 'kg', prixCentimes: 100000, unitePrix: 'kg' }];
    expect(coutParPortion(plat, 3)).toBe(33333);
  });
  test('refuse 0 portion', () => {
    expect(() => coutParPortion(BURGER, 0)).toThrow('supérieur à 0');
  });
});

describe('marge', () => {
  test('burger vendu 1 200 DA pour 343 DA de coût', () => {
    expect(marge(120000, 34300)).toEqual({
      margeCentimes: 85700,
      tauxMarge: 71.4,
      coefficient: 3.5,
    });
  });
  test('marge négative si le plat est vendu à perte', () => {
    const m = marge(30000, 34300);
    expect(m.margeCentimes).toBe(-4300);
    expect(m.tauxMarge).toBeLessThan(0);
  });
  test('coefficient non calculable si le coût est nul', () => {
    expect(marge(50000, 0).coefficient).toBeNull();
  });
  test('refuse un prix de vente nul', () => {
    expect(() => marge(0, 100)).toThrow(RangeError);
  });
});

describe('prixConseille', () => {
  test('coût × 3,5 arrondi aux 10 DA supérieurs', () => {
    expect(prixConseille(34300)).toBe(121000); // 343 × 3,5 = 1 200,5 DA → 1 210 DA
  });
  test('accepte un autre coefficient', () => {
    expect(prixConseille(34300, 3)).toBe(103000); // 1 029 DA → 1 030 DA
  });
});
