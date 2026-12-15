//Integration tests for the profile routes and access control
const request = require('supertest');
const app = require('../../src/app');
const { setupDatabase, resetDatabase, closeDatabase } = require('../helpers/db');
const validUser = { name: 'Greg', email: 'greg@example.com', password: 'Str0ngPass!' };
let token;

beforeAll(setupDatabase);
beforeEach(async () => {
  await resetDatabase();
  const res = await request(app).post('/api/auth/register').send(validUser);
  token = res.body.token;
});
afterAll(closeDatabase);

const auth = () => ({ Authorization: `Bearer ${token}` });

describe('access control', () => {
  test('GET /api/users/me without a token returns 401', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/users/me with a fake token returns 401', async () => {
    const res = await request(app).get('/api/users/me').set({ Authorization: 'Bearer not.a.real.token' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/users/me', () => {
  test('returns the logged-in user without the password hash', async () => {
    const res = await request(app).get('/api/users/me').set(auth());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ name: 'Greg', email: 'greg@example.com' });
    expect(res.body).not.toHaveProperty('password_hash');
  });
});

describe('PUT /api/users/me', () => {
  test('updates the name', async () => {
    const res = await request(app).put('/api/users/me').set(auth()).send({ name: 'Grzegorz' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Grzegorz');
  });

  test('rejects an invalid email with 400', async () => {
    const res = await request(app).put('/api/users/me').set(auth()).send({ email: 'nope' });
    expect(res.status).toBe(400);
  });

  test('changes the password only when the current password is correct', async () => {
    const wrong = await request(app)
      .put('/api/users/me')
      .set(auth())
      .send({ currentPassword: 'Wr0ngPass!', newPassword: 'N3wStrongPass!' });
    expect(wrong.status).toBe(401);

    const right = await request(app)
      .put('/api/users/me')
      .set(auth())
      .send({ currentPassword: validUser.password, newPassword: 'N3wStrongPass!' });
    expect(right.status).toBe(200);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'N3wStrongPass!' });
    expect(login.status).toBe(200);
  });
});

describe('DELETE /api/users/me', () => {
  test('deletes the account so it can no longer log in', async () => {
    const res = await request(app).delete('/api/users/me').set(auth());
    expect(res.status).toBe(204);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: validUser.password });
    expect(login.status).toBe(401);
  });
});
