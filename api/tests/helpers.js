const bcrypt = require('bcryptjs');

/** Faux client Prisma : les tests d'API tournent sans base de données. */
function fakePrisma({ dbUp = true, users = [] } = {}) {
  return {
    $queryRaw: jest.fn(async () => {
      if (!dbUp) throw new Error('db down');
      return [{ '?column?': 1 }];
    }),
    user: {
      findUnique: jest.fn(async ({ where }) => users.find((u) => u.email === where.email) || null),
    },
  };
}

async function demoUser(overrides = {}) {
  return {
    id: 1,
    email: 'gerant@demo.dz',
    nom: 'Gérant Démo',
    role: 'GERANT',
    actif: true,
    passwordHash: await bcrypt.hash('secret123', 4),
    ...overrides,
  };
}

module.exports = { fakePrisma, demoUser };
