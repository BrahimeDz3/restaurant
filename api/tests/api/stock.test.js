const request = require('supertest');
const { createApp } = require('../../src/app');
const { signToken } = require('../../src/middleware/auth');
const { fakeDb } = require('../fakeDb');

const auth = (role, id = 1) => ({
  Authorization: `Bearer ${signToken({ id, nom: 'Test', role })}`,
});

function nouvelleApp() {
  const prisma = fakeDb({
    fournisseur: [{ nom: 'Boucherie El Baraka' }],
    produit: [
      { nom: 'Viande hachée', unite: 'kg', prixCentimes: 180000, stock: 5, seuil: 2 },
      { nom: 'Pain burger', unite: 'piece', prixCentimes: 4000, stock: 1, seuil: 10 },
    ],
  });
  return { app: createApp({ prisma }), prisma };
}

describe('API /api/produits', () => {
  test('liste avec les alertes de rupture', async () => {
    const { app } = nouvelleApp();
    const res = await request(app).get('/api/produits').set(auth('ACHATS'));
    expect(res.status).toBe(200);
    expect(res.body.find((p) => p.nom === 'Pain burger').alertes.rupture).toBe(true);
  });
  test('/alertes ne renvoie que les produits en alerte', async () => {
    const { app } = nouvelleApp();
    const res = await request(app).get('/api/produits/alertes').set(auth('CHEF'));
    expect(res.body.map((p) => p.nom)).toEqual(['Pain burger']);
  });
  test('le caissier n’a pas accès au stock', async () => {
    const { app } = nouvelleApp();
    expect((await request(app).get('/api/produits').set(auth('CAISSIER'))).status).toBe(403);
  });
  test('création : 201, unité vérifiée, doublon refusé', async () => {
    const { app } = nouvelleApp();
    const ok = await request(app)
      .post('/api/produits')
      .set(auth('ACHATS'))
      .send({ nom: 'Fromage', unite: 'kg', prixCentimes: 120000, seuil: 1 });
    expect(ok.status).toBe(201);
    const unite = await request(app)
      .post('/api/produits')
      .set(auth('ACHATS'))
      .send({ nom: 'Lait', unite: 'tasse', prixCentimes: 100 });
    expect(unite.status).toBe(400);
    const doublon = await request(app)
      .post('/api/produits')
      .set(auth('ACHATS'))
      .send({ nom: 'Fromage', unite: 'kg', prixCentimes: 1 });
    expect(doublon.status).toBe(409);
  });
  test('le chef ne peut pas créer de produit', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/produits')
      .set(auth('CHEF'))
      .send({ nom: 'Sel', unite: 'kg', prixCentimes: 1 });
    expect(res.status).toBe(403);
  });
});

describe('API /api/stock/mouvements', () => {
  test('le chef déclare une perte : le stock baisse et le mouvement est enregistré', async () => {
    const { app, prisma } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('CHEF'))
      .send({ produitId: 1, type: 'PERTE', quantite: 0.5, motif: 'Viande tombée' });
    expect(res.status).toBe(201);
    expect(res.body.quantite).toBe(-0.5);
    expect((await prisma.produit.findUnique({ where: { id: 1 } })).stock).toBe(4.5);
  });
  test('le chef ne peut pas faire un inventaire', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('CHEF'))
      .send({ produitId: 1, type: 'INVENTAIRE', quantite: 3 });
    expect(res.status).toBe(403);
  });
  test('inventaire par le magasinier : écart enregistré', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('ACHATS'))
      .send({ produitId: 1, type: 'INVENTAIRE', quantite: 4 });
    expect(res.status).toBe(201);
    expect(res.body.quantite).toBe(-1);
  });
  test('perte supérieure au stock : 400', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('ACHATS'))
      .send({ produitId: 2, type: 'PERTE', quantite: 3 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch('Stock insuffisant');
  });
  test('les sorties manuelles sont refusées (la caisse les fait)', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('GERANT'))
      .send({ produitId: 1, type: 'SORTIE', quantite: 1 });
    expect(res.status).toBe(400);
  });
  test('produit inconnu : 404', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/stock/mouvements')
      .set(auth('ACHATS'))
      .send({ produitId: 99, type: 'ENTREE', quantite: 1 });
    expect(res.status).toBe(404);
  });
});

describe('API /api/commandes : du brouillon à la réception', () => {
  test('cycle complet : création, validation par le gérant, réception qui ajoute au stock', async () => {
    const { app, prisma } = nouvelleApp();
    const cree = await request(app)
      .post('/api/commandes')
      .set(auth('ACHATS'))
      .send({ fournisseurId: 1, lignes: [{ produitId: 1, quantite: 10, prixCentimes: 175000 }] });
    expect(cree.status).toBe(201);
    expect(cree.body).toMatchObject({ statut: 'BROUILLON', totalCentimes: 1750000 });

    expect(
      (
        await request(app)
          .post('/api/commandes/1/reception')
          .set(auth('ACHATS'))
          .send({ lignes: [{ ligneId: 1, quantiteRecue: 10 }] })
      ).status,
    ).toBe(409);
    expect((await request(app).post('/api/commandes/1/valider').set(auth('ACHATS'))).status).toBe(
      403,
    );
    const valide = await request(app).post('/api/commandes/1/valider').set(auth('GERANT'));
    expect(valide.body.statut).toBe('VALIDE');

    const recu = await request(app)
      .post('/api/commandes/1/reception')
      .set(auth('ACHATS'))
      .send({ lignes: [{ ligneId: 1, quantiteRecue: 9.5 }] });
    expect(recu.status).toBe(200);
    expect(recu.body.statut).toBe('RECU');
    const produit = await prisma.produit.findUnique({ where: { id: 1 } });
    expect(produit.stock).toBe(14.5);
    expect(produit.prixCentimes).toBe(175000);
    const mvts = await prisma.mouvementStock.findMany({ where: { produitId: 1 } });
    expect(mvts).toEqual([expect.objectContaining({ type: 'ENTREE', quantite: 9.5 })]);
  });
  test('un bon sans ligne est refusé', async () => {
    const { app } = nouvelleApp();
    const res = await request(app)
      .post('/api/commandes')
      .set(auth('ACHATS'))
      .send({ fournisseurId: 1, lignes: [] });
    expect(res.status).toBe(400);
  });
  test('valider deux fois : 409', async () => {
    const { app } = nouvelleApp();
    await request(app)
      .post('/api/commandes')
      .set(auth('ACHATS'))
      .send({ fournisseurId: 1, lignes: [{ produitId: 2, quantite: 20, prixCentimes: 4000 }] });
    await request(app).post('/api/commandes/1/valider').set(auth('GERANT'));
    expect((await request(app).post('/api/commandes/1/valider').set(auth('GERANT'))).status).toBe(
      409,
    );
  });
});
