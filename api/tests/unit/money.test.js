const { toCentimes, formatDA, pourcentage } = require('../../src/lib/money');

describe('toCentimes', () => {
  test('convertit des dinars en centimes', () => {
    expect(toCentimes(12.5)).toBe(1250);
  });
  test('corrige les erreurs de virgule flottante', () => {
    expect(toCentimes(0.1 + 0.2)).toBe(30);
    expect(toCentimes(1.005)).toBe(100); // 1.005 vaut 1.00499... en binaire
  });
  test('refuse une valeur non numérique', () => {
    expect(() => toCentimes('12')).toThrow(TypeError);
    expect(() => toCentimes(NaN)).toThrow(TypeError);
  });
});

describe('formatDA', () => {
  test('sépare les milliers et affiche deux décimales', () => {
    expect(formatDA(125050)).toBe('1 250,50 DA');
    expect(formatDA(0)).toBe('0,00 DA');
  });
});

describe('pourcentage', () => {
  test('arrondit au centime le plus proche', () => {
    expect(pourcentage(1000, 10)).toBe(100);
    expect(pourcentage(333, 10)).toBe(33); // 33.3 -> 33
    expect(pourcentage(335, 10)).toBe(34); // 33.5 -> 34
  });
});
