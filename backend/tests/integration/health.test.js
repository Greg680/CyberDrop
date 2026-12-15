// Integration tests for the app skeleton. Written before app.js (TDD).
const request = require('supertest');
const app = require('../../src/app');

describe('GET /api/health', () => {
  test('returns 200 and status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('unknown API routes', () => {
  test('return 404 with a JSON error', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});
