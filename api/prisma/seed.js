// Seed idempotent : chaque partie ne crée ses données que si la table est vide.
// Le mot de passe des comptes vient de DEMO_PASSWORD (jamais écrit dans le code).
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const DEMO_USERS = [
  { email: 'admin@demo.dz', nom: 'Admin Démo', role: 'ADMIN' },
  { email: 'gerant@demo.dz', nom: 'Gérant Démo', role: 'GERANT' },
  { email: 'achats@demo.dz', nom: 'Magasinier Démo', role: 'ACHATS' },
  { email: 'chef@demo.dz', nom: 'Chef Démo', role: 'CHEF' },
  { email: 'caisse@demo.dz', nom: 'Caissier Démo', role: 'CAISSIER' },
];

const DEMO_FOURNISSEURS = [
  {
    nom: 'Boucherie El Baraka',
    telephone: '0550 12 34 56',
    email: 'contact@elbaraka.dz',
    adresse: 'Rue des Frères Amrani, Béjaïa',
  },
  { nom: 'Primeurs de la Soummam', telephone: '0661 45 78 90', adresse: 'Marché couvert, Béjaïa' },
  { nom: 'Laiterie Djurdjura', telephone: '034 21 55 10', email: 'ventes@djurdjura.dz' },
];

async function seedUsers(prisma) {
  if ((await prisma.user.count()) > 0) return console.log('[seed] comptes déjà présents');
  const password = process.env.DEMO_PASSWORD;
  if (!password) return console.warn('[seed] DEMO_PASSWORD absent : aucun compte créé');
  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.createMany({ data: DEMO_USERS.map((u) => ({ ...u, passwordHash })) });
  console.log(`[seed] ${DEMO_USERS.length} comptes de démonstration créés`);
}

async function seedFournisseurs(prisma) {
  if ((await prisma.fournisseur.count()) > 0)
    return console.log('[seed] fournisseurs déjà présents');
  await prisma.fournisseur.createMany({ data: DEMO_FOURNISSEURS });
  console.log(`[seed] ${DEMO_FOURNISSEURS.length} fournisseurs de démonstration créés`);
}

const jours = (n) => new Date(Date.now() + n * 24 * 3600 * 1000);

// Prix par unité en centimes (180000 = 1 800 DA le kg).
const DEMO_PRODUITS = [
  {
    nom: 'Viande hachée',
    unite: 'kg',
    prixCentimes: 180000,
    stock: 12,
    seuil: 3,
    fournisseur: 'Boucherie El Baraka',
  },
  {
    nom: 'Poulet',
    unite: 'kg',
    prixCentimes: 90000,
    stock: 2,
    seuil: 3,
    fournisseur: 'Boucherie El Baraka',
  },
  { nom: 'Pain burger', unite: 'piece', prixCentimes: 4000, stock: 60, seuil: 20 },
  {
    nom: 'Fromage',
    unite: 'kg',
    prixCentimes: 120000,
    stock: 4,
    seuil: 1,
    fournisseur: 'Laiterie Djurdjura',
  },
  {
    nom: 'Crème fraîche',
    unite: 'l',
    prixCentimes: 50000,
    stock: 3,
    seuil: 1,
    fournisseur: 'Laiterie Djurdjura',
    datePeremption: jours(2),
  },
  {
    nom: 'Tomates',
    unite: 'kg',
    prixCentimes: 15000,
    stock: 8,
    seuil: 2,
    fournisseur: 'Primeurs de la Soummam',
    datePeremption: jours(3),
  },
  {
    nom: 'Salade',
    unite: 'kg',
    prixCentimes: 20000,
    stock: 3,
    seuil: 1,
    fournisseur: 'Primeurs de la Soummam',
  },
  {
    nom: 'Pommes de terre',
    unite: 'kg',
    prixCentimes: 8000,
    stock: 25,
    seuil: 5,
    fournisseur: 'Primeurs de la Soummam',
  },
  { nom: 'Sauce maison', unite: 'l', prixCentimes: 60000, stock: 3, seuil: 1 },
  { nom: 'Pâtes', unite: 'kg', prixCentimes: 25000, stock: 6, seuil: 2 },
  { nom: 'Boisson 33 cl', unite: 'piece', prixCentimes: 6000, stock: 48, seuil: 12 },
];

async function seedProduits(prisma) {
  if ((await prisma.produit.count()) > 0) return console.log('[seed] produits déjà présents');
  const fournisseurs = await prisma.fournisseur.findMany();
  const idDe = (nom) => fournisseurs.find((f) => f.nom === nom)?.id;
  for (const { fournisseur, ...p } of DEMO_PRODUITS) {
    await prisma.produit.create({ data: { ...p, fournisseurId: idDe(fournisseur) } });
  }
  console.log(`[seed] ${DEMO_PRODUITS.length} produits de démonstration créés`);
}

async function main() {
  const prisma = new PrismaClient();
  try {
    await seedUsers(prisma);
    await seedFournisseurs(prisma);
    await seedProduits(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[seed] échec', err);
  process.exit(1);
});
