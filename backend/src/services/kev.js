// CISA Known Exploited Vulnerabilities (KEV): the "actively exploited" flag.
// The list is saved in backend/cache/kev.json and refreshed with: npm run cache:refresh

const fs = require('fs');
const path = require('path');
const { cacheDir } = require('./cache');

const KEV_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';

let byId = null; // Map of CVE ID -> { dateAdded, knownRansomwareCampaignUse }

// Keeps only the fields CyberDrop uses, so the saved file stays small
function parseKevCatalog(raw) {
  return {
    catalogVersion: raw.catalogVersion,
    dateReleased: raw.dateReleased,
    vulnerabilities: (raw.vulnerabilities || []).map((v) => ({
      cveID: v.cveID,
      dateAdded: v.dateAdded,
      knownRansomwareCampaignUse: v.knownRansomwareCampaignUse || 'Unknown',
    })),
  };
}

function useCatalog(catalog) {
  byId = new Map(catalog.vulnerabilities.map((v) => [v.cveID.toUpperCase(), v]));
}

function kevFile() {
  return path.join(cacheDir(), 'kev.json');
}

// Loads the saved list the first time it is needed
function ensureLoaded() {
  if (byId) return;
  try {
    useCatalog(JSON.parse(fs.readFileSync(kevFile(), 'utf8')));
  } catch {
    byId = new Map(); // no saved list: nothing is flagged until a refresh
  }
}

function isExploited(cveId) {
  ensureLoaded();
  return byId.has(String(cveId).toUpperCase());
}

// Downloads the latest list from CISA and saves it
async function refresh() {
  const res = await fetch(KEV_URL, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`CISA KEV download failed (HTTP ${res.status})`);
  const catalog = parseKevCatalog(await res.json());
  fs.mkdirSync(path.dirname(kevFile()), { recursive: true });
  fs.writeFileSync(kevFile(), JSON.stringify(catalog));
  useCatalog(catalog);
  return catalog;
}

module.exports = { parseKevCatalog, useCatalog, isExploited, refresh };
