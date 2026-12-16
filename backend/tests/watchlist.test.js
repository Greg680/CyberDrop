// Integration tests for the watchlist and its notes, NVD is mocked with a real saved response
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');
const kev = require('../src/services/kev');
const nvdFixture = require('./fixture-nvd-rv340.json');
const kevSample = require('./fixture-kev-sample.json');
const { setupDatabase, resetDatabase, closeDatabase } = require('./db-helper');
let token;
let otherToken;
const auth = (t = token) => ({ Authorization: `Bearer ${t}` });

async function register(email) {
  const res = await request(app).post('/api/auth/register').send({ name: 'User', email, password: 'Str0ngPass!' });
  return res.body.token;
}

// NVD returns matching CVE from saved response, or nothing
function mockNvdLookup() {
  return jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
    const id = new URL(url).searchParams.get('cveId');
    const vulnerabilities = nvdFixture.vulnerabilities.filter((v) => v.cve.id === id);
    return { ok: true, status: 200, json: async () => ({ vulnerabilities }) };
  });
}

const addItem = (cveId, extra = {}, t = token) =>
  request(app).post('/api/watchlist').set(auth(t)).send({ cveId, ...extra });

beforeAll(async () => {
  await setupDatabase();
  kev.useCatalog(kev.parseKevCatalog(kevSample));
});
beforeEach(async () => {
  await resetDatabase();
  token = await register('greg@example.com');
  otherToken = await register('other@example.com');
  mockNvdLookup();
});
afterEach(() => jest.restoreAllMocks());
afterAll(closeDatabase);

describe('POST /api/watchlist', () => {
  test('adds a CVE with its details from NVD', async () => {
    const res = await addItem('CVE-2020-3357', { affectedDevice: 'Office router' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      cveId: 'CVE-2020-3357',
      severity: 'CRITICAL',
      cvssScore: 9.8,
      status: 'Open',
      affectedDevice: 'Office router',
    });
  });

  test('stores the affected device encrypted, not as plain text', async () => {
    await addItem('CVE-2020-3357', { affectedDevice: 'Office router' });
    const { rows } = await db.query('SELECT affected_device FROM watchlist_items');
    expect(rows[0].affected_device).toMatch(/^v1:/);
    expect(rows[0].affected_device).not.toContain('Office router');
  });

  test('rejects a malformed CVE ID with 400', async () => {
    const res = await addItem('not-a-cve');
    expect(res.status).toBe(400);
  });

  test('returns 404 when NVD has no such CVE', async () => {
    const res = await addItem('CVE-1999-99999');
    expect(res.status).toBe(404);
  });

  test('rejects adding the same CVE twice with 409', async () => {
    await addItem('CVE-2020-3357');
    const res = await addItem('CVE-2020-3357');
    expect(res.status).toBe(409);
  });

});

describe('GET /api/watchlist', () => {
  beforeEach(async () => {
    await addItem('CVE-2020-3357');
    await addItem('CVE-2017-6784', { status: 'Patched' });
  });

  test('lists only the logged-in user\'s items', async () => {
    await addItem('CVE-2021-1413', {}, otherToken);
    const res = await request(app).get('/api/watchlist').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.map((i) => i.cveId).sort()).toEqual(['CVE-2017-6784', 'CVE-2020-3357']);
  });

  test('filters by status', async () => {
    const res = await request(app).get('/api/watchlist?status=Patched').set(auth());
    expect(res.body.map((i) => i.cveId)).toEqual(['CVE-2017-6784']);
  });

  test('summary counts items by severity and status for the dashboard', async () => {
    const res = await request(app).get('/api/watchlist/summary').set(auth());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      total: 2,
      exploited: 0,
      bySeverity: { CRITICAL: 1, MEDIUM: 1 },
      byStatus: { Open: 1, Patched: 1 },
    });
  });
});

describe('GET, PUT and DELETE /api/watchlist/:id', () => {
  let itemId;
  beforeEach(async () => {
    itemId = (await addItem('CVE-2020-3357', { affectedDevice: 'Office router' })).body.id;
  });

  test('gets one item', async () => {
    const res = await request(app).get(`/api/watchlist/${itemId}`).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.affectedDevice).toBe('Office router');
  });

  test('updates the status and affected device', async () => {
    const res = await request(app)
      .put(`/api/watchlist/${itemId}`)
      .set(auth())
      .send({ status: 'In progress', affectedDevice: 'Office and lab routers' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'In progress', affectedDevice: 'Office and lab routers' });
  });

  test('rejects an invalid status with 400', async () => {
    const res = await request(app).put(`/api/watchlist/${itemId}`).set(auth()).send({ status: 'Done-ish' });
    expect(res.status).toBe(400);
  });

  test('another user gets 404 for this item (read, update and delete)', async () => {
    expect((await request(app).get(`/api/watchlist/${itemId}`).set(auth(otherToken))).status).toBe(404);
    expect(
      (await request(app).put(`/api/watchlist/${itemId}`).set(auth(otherToken)).send({ status: 'Patched' })).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/watchlist/${itemId}`).set(auth(otherToken))).status).toBe(404);
  });

  test('deletes the item', async () => {
    const res = await request(app).delete(`/api/watchlist/${itemId}`).set(auth());
    expect(res.status).toBe(204);
    expect((await request(app).get(`/api/watchlist/${itemId}`).set(auth())).status).toBe(404);
  });
});

describe('notes on a watchlist item', () => {
  let itemId;
  const addNote = (content, t = token) =>
    request(app).post(`/api/watchlist/${itemId}/notes`).set(auth(t)).send({ content });

  beforeEach(async () => {
    itemId = (await addItem('CVE-2020-3357')).body.id;
  });

  test('adds a note and returns it', async () => {
    const res = await addNote('Firmware update scheduled for Friday');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ content: 'Firmware update scheduled for Friday', watchlistItemId: itemId });
  });

  test('stores the note encrypted, not as plain text', async () => {
    await addNote('Firmware update scheduled for Friday');
    const { rows } = await db.query('SELECT content FROM notes');
    expect(rows[0].content).toMatch(/^v1:/);
    expect(rows[0].content).not.toContain('Firmware');
  });

  test('lists an item\'s notes, decrypted', async () => {
    await addNote('First');
    await addNote('Second');
    const res = await request(app).get(`/api/watchlist/${itemId}/notes`).set(auth());
    expect(res.status).toBe(200);
    expect(res.body.map((n) => n.content)).toEqual(['First', 'Second']);
  });

  test('rejects an empty note with 400', async () => {
    const res = await addNote('   ');
    expect(res.status).toBe(400);
  });

  test('edits a note', async () => {
    const noteId = (await addNote('Old text')).body.id;
    const res = await request(app).put(`/api/notes/${noteId}`).set(auth()).send({ content: 'New text' });
    expect(res.status).toBe(200);
    expect(res.body.content).toBe('New text');
  });

  test('deletes a note', async () => {
    const noteId = (await addNote('Delete me')).body.id;
    expect((await request(app).delete(`/api/notes/${noteId}`).set(auth())).status).toBe(204);
    const list = await request(app).get(`/api/watchlist/${itemId}/notes`).set(auth());
    expect(list.body).toHaveLength(0);
  });

  test('another user cannot read, add, edit or delete these notes (404)', async () => {
    const noteId = (await addNote('Private')).body.id;
    expect((await request(app).get(`/api/watchlist/${itemId}/notes`).set(auth(otherToken))).status).toBe(404);
    expect((await addNote('Intruder', otherToken)).status).toBe(404);
    expect(
      (await request(app).put(`/api/notes/${noteId}`).set(auth(otherToken)).send({ content: 'Changed' })).status,
    ).toBe(404);
    expect((await request(app).delete(`/api/notes/${noteId}`).set(auth(otherToken))).status).toBe(404);
  });
});
