// Image d'un plat. Les images sont des rendus 3D (web/public/plats/) ; pour mettre une vraie
// photo, il suffit de remplacer le fichier .webp par une photo du même nom.
const MOTS = [
  ['burger', 'burger'],
  ['sandwich', 'burger'],
  ['poulet', 'poulet'],
  ['viande', 'poulet'],
  ['brochette', 'poulet'],
  ['pâte', 'pates'],
  ['pate', 'pates'],
  ['spaghetti', 'pates'],
  ['salade', 'salade'],
  ['frite', 'frites'],
  ['boisson', 'boisson'],
  ['jus', 'boisson'],
  ['soda', 'boisson'],
  ['eau', 'boisson'],
];

export function imagePlat(plat) {
  const nom = (plat?.nom || '').toLowerCase();
  const trouve = MOTS.find(([mot]) => nom.includes(mot));
  if (trouve) return `/plats/${trouve[1]}.webp`;
  if (plat?.categorie === 'Boissons') return '/plats/boisson.webp';
  return '/plats/cloche.webp';
}

// Teinte douce associée à chaque image : fond des cartes de plats (style « vitrine »).
const TEINTES = {
  burger: '#ffe9b8',
  poulet: '#ffe1d3',
  pates: '#f6eed6',
  salade: '#dcf1d2',
  frites: '#ffd9d2',
  boisson: '#d5ece5',
  cloche: '#e6f0eb',
};

export function teintePlat(plat) {
  const nom = imagePlat(plat).split('/').pop().replace('.webp', '');
  return TEINTES[nom] || TEINTES.cloche;
}

/** Les ingrédients principaux, pour une ligne de description sous le nom du plat. */
export function descriptionPlat(plat) {
  const noms = (plat?.ingredients || []).map((i) => i.produit?.nom).filter(Boolean);
  return noms.slice(0, 3).join(', ');
}
