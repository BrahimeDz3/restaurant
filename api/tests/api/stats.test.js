const request = require('supertest');
const { createApp } = require('../../src/app');
const { signToken } = require('../../src/middleware/auth');
const { fakeDb } = require('../fakeDb');

const auth = (role) => ({ Authorization: `Bearer ${signToken({ id: 1, nom: 'Test', role })}` });

describe('API /api/stats', () => {
  const prisma = fakeDb({
    produit: [{ nom: 'Poulet', unite: 'kg', stock: 1, seuil: 3 }],
    plat: [{ nom: 'Burger maison', categorie: 'Plats', prixCentimes: 120000 }],
    vente: [
      {
        sousTotalCentimes: 240000,
        totalCentimes: 240000,
        moyenPaiement: 'ESPECES',
        caissierId: 1,
        lignes: {
          create: [
            { platId: 1, quantite: 2, prixUnitaireCentimes: 120000, coutUnitaireCentimes: 31000 },
          ],
        },
      },
    ],
  });
  const app = createApp({ prisma });

  test('réservé au gérant', async () => {
    expect((await request(app).get('/api/stats').set(auth('CAISSIER'))).status).toBe(403);
  });
  test('ventes de la période, plats les plus vendus et alertes de stock', async () => {
    const res = await request(app).get('/api/stats?jours=7').set(auth('GERANT'));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nbVentes: 1, caCentimes: 240000, margeCentimes: 178000 });
    expect(res.body.parJour).toHaveLength(7);
    expect(res.body.topPlats[0]).toMatchObject({ nom: 'Burger maison', quantite: 2 });
    expect(res.body.alertes).toEqual([expect.objectContaining({ nom: 'Poulet', rupture: true })]);
  });
  test('période invalide : 400', async () => {
    expect((await request(app).get('/api/stats?jours=90').set(auth('GERANT'))).status).toBe(400);
  });
});
