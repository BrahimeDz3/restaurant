const request = require('supertest');
const { createApp } = require('../../src/app');
const { signToken } = require('../../src/middleware/auth');
const { fakeDb } = require('../fakeDb');

const auth = (role) => ({ Authorization: `Bearer ${signToken({ id: 1, nom: 'Test', role })}` });

function nouvelleApp() {
  const prisma = fakeDb({
    produit: [
      { nom: 'Viande hachée', unite: 'kg', prixCentimes: 180000, stock: 1, seuil: 0.2 },
      { nom: 'Pain burger', unite: 'piece', prixCentimes: 4000, stock: 3, seuil: 1 },
    ],
    plat: [
      {
        nom: 'Burger maison',
        categorie: 'Plats',
        prixCentimes: 120000,
        ingredients: {
          create: [
            { produitId: 1, quantite: 150, unite: 'g' },
            { produitId: 2, quantite: 1, unite: 'piece' },
          ],
        },
      },
    ],
  });
  return { app: createApp({ prisma }), prisma };
}

describe('API /api/plats', () => {
  test('la carte affiche le coût, la marge et la disponibilité', async () => {
    const { app } = nouvelleApp();
    const res = await request(app).get('/api/plats').set(auth('CAISSIER'));
    expect(res.status).toBe(200);
    expect(res.body[0]).toMatchObject({
      nom: 'Burger maison',
      coutCentimes: 31000,
      disponible: true,
    });
    expect(res.body[0].marge.margeCentimes).toBe(89000);
  });
  test('le chef crée un plat ; le caissier ne peut pas', async () => {
    const { app } = nouvelleApp();
    const plat = {
      nom: 'Frites',
      categorie: 'Accompagnements',
      prixCentimes: 30000,
      ingredients: [],
    };
    expect((await request(app).post('/api/plats').set(auth('CAISSIER')).send(plat)).status).toBe(
      403,
    );
    expect((await request(app).post('/api/plats').set(auth('CHEF')).send(plat)).status).toBe(201);
  });
  test('refuse une unité incompatible avec le produit', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/plats')
      .set(auth('CHEF'))
      .send({
        nom: 'Steak',
        categorie: 'Plats',
        prixCentimes: 150000,
        ingredients: [{ produitId: 1, quantite: 1, unite: 'l' }],
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch('se compte en kg');
  });
  test('modifier la recette remplace les ingrédients', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .put('/api/plats/1')
      .set(auth('GERANT'))
      .send({
        nom: 'Burger maison',
        categorie: 'Plats',
        prixCentimes: 130000,
        ingredients: [{ produitId: 1, quantite: 200, unite: 'g' }],
      });
    expect(res.status).toBe(200);
    expect(res.body.ingredients).toHaveLength(1);
    expect(res.body.coutCentimes).toBe(36000);
  });
});

describe('API /api/caisse/ventes', () => {
  test('encaisser : le total est calculé par le serveur et le stock baisse', async () => {
    const { app, prisma } = nouvelleApp();
    const res = await request(app)
      .post('/api/caisse/ventes')
      .set(auth('CAISSIER'))
      .send({ lignes: [{ platId: 1, quantite: 2 }], moyenPaiement: 'ESPECES' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ totalCentimes: 240000, remiseCentimes: 0 });
    expect((await prisma.produit.findUnique({ where: { id: 1 } })).stock).toBe(0.7);
    expect((await prisma.produit.findUnique({ where: { id: 2 } })).stock).toBe(1);
    const sorties = await prisma.mouvementStock.findMany({ where: { type: 'SORTIE' } });
    expect(sorties).toHaveLength(2);
  });
  test('stock insuffisant : 409 et rien n’est retiré', async () => {
    const { app, prisma } = nouvelleApp();
    const res = await request(app)
      .post('/api/caisse/ventes')
      .set(auth('CAISSIER'))
      .send({ lignes: [{ platId: 1, quantite: 4 }], moyenPaiement: 'CARTE' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch('Pain burger');
    expect((await prisma.produit.findUnique({ where: { id: 2 } })).stock).toBe(3);
  });
  test('une remise par le caissier est refusée (403), acceptée pour le gérant', async () => {
    const { app } = nouvelleApp();
    const vente = {
      lignes: [{ platId: 1, quantite: 1 }],
      moyenPaiement: 'ESPECES',
      remiseCentimes: 10000,
    };
    expect(
      (await request(app).post('/api/caisse/ventes').set(auth('CAISSIER')).send(vente)).status,
    ).toBe(403);
    const ok = await request(app).post('/api/caisse/ventes').set(auth('GERANT')).send(vente);
    expect(ok.body.totalCentimes).toBe(110000);
  });
  test('moyen de paiement invalide ou commande vide : 400', async () => {
    const { app } = nouvelleApp();
    expect(
      (
        await request(app)
          .post('/api/caisse/ventes')
          .set(auth('CAISSIER'))
          .send({ lignes: [{ platId: 1, quantite: 1 }], moyenPaiement: 'CHEQUE' })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post('/api/caisse/ventes')
          .set(auth('CAISSIER'))
          .send({ lignes: [], moyenPaiement: 'CARTE' })
      ).status,
    ).toBe(400);
  });
  test('le chef n’a pas accès à la caisse', async () => {
    const { app } = nouvelleApp();
    expect((await request(app).get('/api/caisse/ventes').set(auth('CHEF'))).status).toBe(403);
  });
  test('ticket PDF', async () => {
    const { app } = nouvelleApp();
    await request(app)
      .post('/api/caisse/ventes')
      .set(auth('CAISSIER'))
      .send({ lignes: [{ platId: 1, quantite: 1 }], moyenPaiement: 'CARTE' });
    const res = await request(app)
      .get('/api/caisse/ventes/1/ticket')
      .set(auth('CAISSIER'))
      .buffer(true)
      .parse((r, cb) => {
        const parts = [];
        r.on('data', (c) => parts.push(c));
        r.on('end', () => cb(null, Buffer.concat(parts)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.body.subarray(0, 4).toString()).toBe('%PDF');
  });
  test('ticket d’une vente inconnue : 404', async () => {
    const { app } = nouvelleApp();
    expect(
      (await request(app).get('/api/caisse/ventes/9/ticket').set(auth('CAISSIER'))).status,
    ).toBe(404);
  });
});

describe('API /api/caisse/clotures', () => {
  test('clôture : écart calculé, puis plus de vente possible ce jour-là', async () => {
    const { app } = nouvelleApp();
    await request(app)
      .post('/api/caisse/ventes')
      .set(auth('CAISSIER'))
      .send({ lignes: [{ platId: 1, quantite: 1 }], moyenPaiement: 'ESPECES' });
    const c = await request(app)
      .post('/api/caisse/clotures')
      .set(auth('CAISSIER'))
      .send({ totalCompteCentimes: 119000 });
    expect(c.status).toBe(201);
    expect(c.body).toMatchObject({
      nbVentes: 1,
      totalAttenduCentimes: 120000,
      ecartCentimes: -1000,
    });
    expect(
      (
        await request(app)
          .post('/api/caisse/clotures')
          .set(auth('CAISSIER'))
          .send({ totalCompteCentimes: 0 })
      ).status,
    ).toBe(409);
    const apres = await request(app)
      .post('/api/caisse/ventes')
      .set(auth('CAISSIER'))
      .send({ lignes: [{ platId: 1, quantite: 1 }], moyenPaiement: 'ESPECES' });
    expect(apres.status).toBe(409);
  });
});
