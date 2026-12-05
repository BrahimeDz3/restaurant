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

async function main() {
  const prisma = new PrismaClient();
  try {
    await seedUsers(prisma);
    await seedFournisseurs(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[seed] échec', err);
  process.exit(1);
});
