// Integration tests for vulnerability search, NVD is mocked with a real saved response, so tests never call the live API.
const request = require('supertest');
const app = require('../src/app');
const kev = require('../src/services/kev');
const nvdFixture = require('./fixture-nvd-rv340.json');
const kevSample = require('./fixture-kev-sample.json');
const { setupDatabase, resetDatabase, closeDatabase } = require('./db-helper');

let token;
const auth = () => ({ Authorization: `Bearer ${token}` });

function mockNvd(body, status = 200) {
  return jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

beforeAll(async () => {
  await setupDatabase();
  kev.useCatalog(kev.parseKevCatalog(kevSample));
});
beforeEach(async () => {
  await resetDatabase();
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Greg', email: 'greg@example.com', password: 'Str0ngPass!' });
  token = res.body.token;
});
afterEach(() => jest.restoreAllMocks());
afterAll(closeDatabase);

describe('GET /api/search', () => {
  test('rejects a search shorter than 2 characters with 400', async () => {
    const res = await request(app).get('/api/search?q=a').set(auth());
    expect(res.status).toBe(400);
  });

  test('returns parsed NVD results', async () => {
    mockNvd(nvdFixture);
    const res = await request(app).get('/api/search?q=cisco rv340').set(auth());
    expect(res.status).toBe(200);
    expect(res.body.results).toHaveLength(5);
    expect(res.body.results[0]).toMatchObject({
      cveId: expect.any(String),
      summary: expect.any(String),
      severity: expect.any(String),
      sourceUrl: expect.stringContaining('nvd.nist.gov'),
      exploited: false,
    });
  });

  test('flags CVEs on the CISA exploited list', async () => {
    const body = {
      vulnerabilities: [
        { cve: { id: 'CVE-2022-20699', descriptions: [{ lang: 'en', value: 'RV340 SSL VPN flaw' }], metrics: {} } },
      ],
    };
    mockNvd(body);
    const res = await request(app).get('/api/search?q=CVE-2022-20699').set(auth());
    expect(res.body.results[0].exploited).toBe(true);
  });

  test('a repeated search is answered from the cache without calling NVD again', async () => {
    const fetchSpy = mockNvd(nvdFixture);
    await request(app).get('/api/search?q=apache httpd').set(auth());
    await request(app).get('/api/search?q=Apache HTTPD').set(auth());
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test('returns 503 with a clear message when NVD is unavailable and nothing is cached', async () => {
    mockNvd({}, 503);
    const res = await request(app).get('/api/search?q=never searched before').set(auth());
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/try again/i);
  });
});
