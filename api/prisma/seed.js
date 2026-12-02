// Seed idempotent : crée les comptes de démonstration uniquement si la base est vide.
// Le mot de passe vient de DEMO_PASSWORD (jamais écrit dans le code).
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const DEMO_USERS = [
  { email: 'admin@demo.dz', nom: 'Admin Démo', role: 'ADMIN' },
  { email: 'gerant@demo.dz', nom: 'Gérant Démo', role: 'GERANT' },
  { email: 'achats@demo.dz', nom: 'Magasinier Démo', role: 'ACHATS' },
  { email: 'chef@demo.dz', nom: 'Chef Démo', role: 'CHEF' },
  { email: 'caisse@demo.dz', nom: 'Caissier Démo', role: 'CAISSIER' },
];

async function main() {
  const prisma = new PrismaClient();
  try {
    if ((await prisma.user.count()) > 0) {
      console.log('[seed] données déjà présentes, rien à faire');
      return;
    }
    const password = process.env.DEMO_PASSWORD;
    if (!password) {
      console.warn('[seed] DEMO_PASSWORD absent : aucun compte de démonstration créé');
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.createMany({ data: DEMO_USERS.map((u) => ({ ...u, passwordHash })) });
    console.log(`[seed] ${DEMO_USERS.length} comptes de démonstration créés`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[seed] échec', err);
  process.exit(1);
});
