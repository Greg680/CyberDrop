// node db/seed.js
// Creates a demo account with a few watchlist items and notes, for demonstrating the app.
// Runs on every new server; does nothing if the demo account already exists.
// CVE details come from the cached NVD search for "cisco rv340" (backend/cache/nvd-searches.json).

require('dotenv').config({ quiet: true });
const db = require('../src/db');
const { encrypt, hashPassword } = require('../src/lib/secure-store');
const { createFileCache } = require('../src/services/cache');
const kev = require('../src/services/kev');

const DEMO_EMAIL = 'demo@cyberdrop.app';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'CyberDrop2026!';

const DEMO_ITEMS = [
  { cveId: 'CVE-2020-3357', status: 'Open', device: 'Office VPN router (RV340)', note: 'Firmware 1.0.03.18 fixes this. Update scheduled for Friday evening.' },
  { cveId: 'CVE-2020-3451', status: 'In progress', device: 'Lab router (RV345)', note: 'Admin interface restricted to the IT VLAN while waiting for the update.' },
  { cveId: 'CVE-2017-6784', status: 'Patched', device: 'Old reception router', note: 'Replaced with a newer model in March.' },
];

async function main() {
  const existing = await db.query('SELECT id FROM users WHERE email = $1', [DEMO_EMAIL]);
  if (existing.rowCount) {
    console.log('Demo account already exists, nothing to do.');
    return;
  }

  const cached = createFileCache('nvd-searches.json').getStale('search:cisco rv340') || [];
  const { rows } = await db.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
    ['Demo User', DEMO_EMAIL, await hashPassword(DEMO_PASSWORD)],
  );
  const userId = rows[0].id;

  for (const item of DEMO_ITEMS) {
    const cve = cached.find((c) => c.cveId === item.cveId);
    if (!cve) continue;
    const inserted = await db.query(
      `INSERT INTO watchlist_items
         (user_id, cve_id, summary, severity, cvss_score, exploited, source_url, status, affected_device)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [userId, cve.cveId, cve.summary, cve.severity, cve.cvssScore, kev.isExploited(cve.cveId), cve.sourceUrl, item.status, encrypt(item.device)],
    );
    await db.query('INSERT INTO notes (watchlist_item_id, user_id, content) VALUES ($1, $2, $3)', [
      inserted.rows[0].id,
      userId,
      encrypt(item.note),
    ]);
  }
  console.log(`Demo account created: ${DEMO_EMAIL}`);
}

main()
  .catch((err) => {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.pool.end());
