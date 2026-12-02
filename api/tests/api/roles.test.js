const express = require('express');
const request = require('supertest');
const { signToken, requireAuth, requireRole } = require('../../src/middleware/auth');
const { errorHandler } = require('../../src/middleware/errors');

// Mini-application : une route réservée au gérant (ex. validation d'une remise)
const app = express();
app.post('/remise', requireAuth, requireRole('GERANT'), (req, res) => res.json({ ok: true }));
app.use(errorHandler);

const token = (role) => `Bearer ${signToken({ id: 1, nom: 'Test', role })}`;

describe('contrôle des rôles', () => {
  test('401 sans jeton', async () => {
    expect((await request(app).post('/remise')).status).toBe(401);
  });
  test('401 avec un jeton falsifié', async () => {
    const res = await request(app).post('/remise').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
  test('403 pour un caissier', async () => {
    const res = await request(app).post('/remise').set('Authorization', token('CAISSIER'));
    expect(res.status).toBe(403);
  });
  test('200 pour le gérant', async () => {
    const res = await request(app).post('/remise').set('Authorization', token('GERANT'));
    expect(res.status).toBe(200);
  });
  test("200 pour l'admin", async () => {
    const res = await request(app).post('/remise').set('Authorization', token('ADMIN'));
    expect(res.status).toBe(200);
  });
});
