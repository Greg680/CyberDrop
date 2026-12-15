// Integration tests for registering and logging in
const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/db');
const { setupDatabase, resetDatabase, closeDatabase } = require('../helpers/db');
const validUser = { name: 'Greg', email: 'greg@example.com', password: 'Str0ngPass!' };
beforeAll(setupDatabase);
beforeEach(resetDatabase);
afterAll(closeDatabase);

describe('POST /api/auth/register', () => {
  test('creates an account and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Greg', email: 'greg@example.com' });
    expect(res.body.user).not.toHaveProperty('password_hash');
  });

  test('stores an Argon2id hash, never the plain password', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const { rows } = await db.query('SELECT password_hash FROM users WHERE email = $1', [validUser.email]);
    expect(rows[0].password_hash).toMatch(/^\$argon2id\$/);
    expect(rows[0].password_hash).not.toContain(validUser.password);
  });

  test('rejects an invalid email with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validUser, email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toContain('email');
  });

  test('rejects a weak password with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validUser, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d) => d.field)).toContain('password');
  });

  test('rejects a missing name with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...validUser, name: '' });
    expect(res.status).toBe(400);
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(validUser);
    const res = await request(app).post('/api/auth/register').send({ ...validUser, name: 'Someone else' });
    expect(res.status).toBe(409);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(validUser);
  });

  test('returns a token for the correct password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  test('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: validUser.email, password: 'Wr0ngPass!' });
    expect(res.status).toBe(401);
  });

  test('gives the same 401 message for an unknown email (no account guessing)', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'Wr0ngPass!' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Wr0ngPass!' });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error).toBe(wrongPassword.body.error);
  });

  test('rejects missing fields with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});
