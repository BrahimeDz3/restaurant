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
