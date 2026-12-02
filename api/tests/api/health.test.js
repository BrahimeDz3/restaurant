const request = require('supertest');
const { createApp } = require('../../src/app');
const { fakePrisma } = require('../helpers');

describe('GET /health', () => {
  test('200 quand la base répond', async () => {
    const res = await request(createApp({ prisma: fakePrisma() })).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(res.body.version).toBeDefined();
  });

  test('503 quand la base est indisponible', async () => {
    const res = await request(createApp({ prisma: fakePrisma({ dbUp: false }) })).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.db).toBe('down');
  });
});

describe('GET /metrics', () => {
  test('expose les indicateurs Prometheus', async () => {
    const res = await request(createApp({ prisma: fakePrisma() })).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.text).toContain('http_request_duration_seconds');
    expect(res.text).toContain('restaurant_ventes_total');
  });
});

describe('routes inconnues', () => {
  test('404 JSON sur /api', async () => {
    const res = await request(createApp({ prisma: fakePrisma() })).get('/api/inexistant');
    expect(res.status).toBe(404);
  });
});
