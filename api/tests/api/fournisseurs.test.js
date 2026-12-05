const request = require('supertest');
const { createApp } = require('../../src/app');
const { signToken } = require('../../src/middleware/auth');

/** Faux client Prisma en mémoire, qui reproduit les erreurs P2002 / P2025 de Prisma. */
function fakePrisma() {
  let rows = [];
  let nextId = 1;
  const erreur = (code) => Object.assign(new Error(code), { code });
  return {
    $queryRaw: async () => [1],
    fournisseur: {
      findMany: async ({ where }) =>
        rows
          .filter((r) => where.actif === undefined || r.actif === where.actif)
          .sort((a, b) => a.nom.localeCompare(b.nom)),
      findUnique: async ({ where }) => rows.find((r) => r.id === where.id) || null,
      create: async ({ data }) => {
        if (rows.some((r) => r.nom === data.nom)) throw erreur('P2002');
        const row = { id: nextId++, actif: true, ...data };
        rows.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const row = rows.find((r) => r.id === where.id);
        if (!row) throw erreur('P2025');
        if (data.nom && rows.some((r) => r.nom === data.nom && r.id !== where.id)) {
          throw erreur('P2002');
        }
        Object.assign(row, data);
        return row;
      },
    },
  };
}

const auth = (role) => ({ Authorization: `Bearer ${signToken({ id: 1, nom: 'Test', role })}` });

describe('API /api/fournisseurs', () => {
  let app;
  beforeEach(() => {
    app = createApp({ prisma: fakePrisma() });
  });

  const creer = (body, role = 'ACHATS') =>
    request(app).post('/api/fournisseurs').set(auth(role)).send(body);

  describe('contrôle des accès', () => {
    test('401 sans jeton', async () => {
      expect((await request(app).get('/api/fournisseurs')).status).toBe(401);
    });
    test('403 pour le caissier et le chef', async () => {
      for (const role of ['CAISSIER', 'CHEF']) {
        const res = await request(app).get('/api/fournisseurs').set(auth(role));
        expect(res.status).toBe(403);
      }
    });
    test('200 pour achats, gérant et admin', async () => {
      for (const role of ['ACHATS', 'GERANT', 'ADMIN']) {
        const res = await request(app).get('/api/fournisseurs').set(auth(role));
        expect(res.status).toBe(200);
      }
    });
  });

  describe('création', () => {
    test('201 et données nettoyées', async () => {
      const res = await creer({
        nom: '  Primeurs Soummam ',
        email: 'CONTACT@Primeurs.dz',
        telephone: '',
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: 1,
        nom: 'Primeurs Soummam',
        email: 'contact@primeurs.dz',
      });
      expect(res.body.telephone).toBeUndefined();
    });

    test('400 si le nom est trop court', async () => {
      const res = await creer({ nom: 'A' });
      expect(res.status).toBe(400);
      expect(res.body.details[0].champ).toBe('nom');
    });

    test('400 si le téléphone ou l’e-mail est invalide', async () => {
      expect((await creer({ nom: 'Test', telephone: 'abc' })).status).toBe(400);
      expect((await creer({ nom: 'Test', email: 'pas-un-mail' })).status).toBe(400);
    });

    test('409 si le nom existe déjà', async () => {
      await creer({ nom: 'Laiterie' });
      const res = await creer({ nom: 'Laiterie' });
      expect(res.status).toBe(409);
    });
  });

  describe('lecture et modification', () => {
    test('liste triée par nom', async () => {
      await creer({ nom: 'Zeta' });
      await creer({ nom: 'Alpha' });
      const res = await request(app).get('/api/fournisseurs').set(auth('ACHATS'));
      expect(res.body.map((f) => f.nom)).toEqual(['Alpha', 'Zeta']);
    });

    test('GET /:id renvoie 404 si inconnu et 400 si id invalide', async () => {
      expect((await request(app).get('/api/fournisseurs/99').set(auth('ACHATS'))).status).toBe(404);
      expect((await request(app).get('/api/fournisseurs/abc').set(auth('ACHATS'))).status).toBe(
        400,
      );
    });

    test('PUT modifie un fournisseur', async () => {
      await creer({ nom: 'Ancien nom' });
      const res = await request(app)
        .put('/api/fournisseurs/1')
        .set(auth('ACHATS'))
        .send({ nom: 'Nouveau nom', telephone: '0550 00 00 00' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ nom: 'Nouveau nom', telephone: '0550 00 00 00' });
    });

    test('PUT renvoie 404 si le fournisseur est inconnu', async () => {
      const res = await request(app)
        .put('/api/fournisseurs/42')
        .set(auth('ACHATS'))
        .send({ nom: 'X1' });
      expect(res.status).toBe(404);
    });
  });

  describe('désactivation', () => {
    test('réservée au gérant (403 pour achats)', async () => {
      await creer({ nom: 'Fournisseur' });
      const res = await request(app).delete('/api/fournisseurs/1').set(auth('ACHATS'));
      expect(res.status).toBe(403);
    });

    test('le gérant désactive : le fournisseur disparaît de la liste mais reste consultable', async () => {
      await creer({ nom: 'Fournisseur' });
      const del = await request(app).delete('/api/fournisseurs/1').set(auth('GERANT'));
      expect(del.status).toBe(200);
      expect(del.body.actif).toBe(false);

      const actifs = await request(app).get('/api/fournisseurs').set(auth('GERANT'));
      expect(actifs.body).toHaveLength(0);
      const tous = await request(app).get('/api/fournisseurs?inactifs=true').set(auth('GERANT'));
      expect(tous.body).toHaveLength(1);
    });
  });
});
