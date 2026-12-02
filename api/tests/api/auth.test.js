const request = require('supertest');
const { createApp } = require('../../src/app');
const { fakePrisma, demoUser } = require('../helpers');

describe('POST /api/auth/login', () => {
  let app;
  beforeAll(async () => {
    const users = [await demoUser(), await demoUser({ id: 2, email: 'off@demo.dz', actif: false })];
    app = createApp({ prisma: fakePrisma({ users }) });
  });

  test('renvoie un jeton avec de bons identifiants', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'GERANT@demo.dz', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ role: 'GERANT' });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('401 avec un mauvais mot de passe', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'gerant@demo.dz', password: 'faux' });
    expect(res.status).toBe(401);
  });

  test('401 pour un compte désactivé', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'off@demo.dz', password: 'secret123' });
    expect(res.status).toBe(401);
  });

  test('400 si l’e-mail est invalide', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'pas-un-mail', password: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].champ).toBe('email');
  });

  test('/me exige un jeton puis renvoie le profil', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'gerant@demo.dz', password: 'secret123' });
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.role).toBe('GERANT');
  });
});
