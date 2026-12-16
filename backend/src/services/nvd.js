// NIST National Vulnerability Database (NVD) API 2.0: searching for vulnerabilities.
// Results are cached for 24 hours in backend/cache/nvd-searches.json to stay within NVD's rate limit.

const { createFileCache } = require('./cache');
const kev = require('./kev');

const NVD_URL = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const CVE_ID = /^CVE-\d{4}-\d{4,}$/i;

let cache = null;
function getCache() {
  if (!cache) cache = createFileCache('nvd-searches.json');
  return cache;
}

function isCveId(text) {
  return CVE_ID.test(String(text).trim());
}

// Picks one severity and score. Order: CVSS 3.1, 3.0, then 2.0; NIST's own ("Primary") score first,
// then the vendor's. Since April 2026 NIST no longer scores every CVE, so some have no score at all.
function pickSeverity(metrics) {
  const versions = ['cvssMetricV31', 'cvssMetricV30', 'cvssMetricV2'];
  for (const version of versions) {
    const list = (metrics && metrics[version]) || [];
    const metric = list.find((m) => m.type === 'Primary') || list[0];
    if (metric) {
      return {
        severity: metric.cvssData.baseSeverity || metric.baseSeverity || 'Not yet rated',
        cvssScore: metric.cvssData.baseScore ?? null,
      };
    }
  }
  return { severity: 'Not yet rated', cvssScore: null };
}

// Turns NVD's large response into the few fields CyberDrop shows
function parseNvdResponse(body) {
  return (body.vulnerabilities || []).map(({ cve }) => {
    const english = (cve.descriptions || []).find((d) => d.lang === 'en');
    return {
      cveId: cve.id,
      summary: english ? english.value : '',
      ...pickSeverity(cve.metrics),
      published: cve.published || null,
      sourceUrl: `https://nvd.nist.gov/vuln/detail/${cve.id}`,
    };
  });
}

async function callNvd(params) {
  const url = new URL(NVD_URL);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const headers = process.env.NVD_API_KEY ? { apiKey: process.env.NVD_API_KEY } : {};

  let res;
  try {
    res = await fetch(url.toString(), { headers, signal: AbortSignal.timeout(15000) });
  } catch {
    res = null;
  }
  if (!res || !res.ok) {
    const err = new Error('The vulnerability database is busy or unavailable. Please try again in a minute.');
    err.status = 503;
    throw err;
  }
  return parseNvdResponse(await res.json());
}

// Adds the CISA "actively exploited" flag (always current, even for cached results)
function withKev(results) {
  return results.map((r) => ({ ...r, exploited: kev.isExploited(r.cveId) }));
}

// Search by keyword or CVE ID. Cached results are reused; if NVD fails, older cached results are used.
async function search(query) {
  const text = query.trim();
  const key = `search:${text.toLowerCase()}`;
  const fresh = getCache().get(key);
  if (fresh) return withKev(fresh);

  const params = isCveId(text)
    ? { cveId: text.toUpperCase() }
    : { keywordSearch: text, resultsPerPage: '20' };
  try {
    const results = await callNvd(params);
    getCache().set(key, results);
    return withKev(results);
  } catch (err) {
    const stale = getCache().getStale(key);
    if (stale) return withKev(stale);
    throw err;
  }
}

// One CVE's details (used when adding to the watchlist), or null if NVD doesn't know it
async function getCve(cveId) {
  const id = cveId.toUpperCase();
  const results = await search(id);
  return results.find((r) => r.cveId === id) || null;
}

// Re-runs every saved search (used by npm run cache:refresh), pausing between calls
async function refreshAll({ delayMs = process.env.NVD_API_KEY ? 1000 : 6500, log = console.log } = {}) {
  const keys = getCache().keys().filter((k) => k.startsWith('search:'));
  for (const key of keys) {
    const text = key.slice('search:'.length);
    const params = isCveId(text) ? { cveId: text.toUpperCase() } : { keywordSearch: text, resultsPerPage: '20' };
    try {
      getCache().set(key, await callNvd(params));
      log(`refreshed "${text}"`);
    } catch (err) {
      log(`kept old results for "${text}": ${err.message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return keys.length;
}

module.exports = { search, getCve, refreshAll, parseNvdResponse, pickSeverity, isCveId };
