// npm run cache:refresh
// Downloads the latest CISA KEV list and re-runs every saved NVD search, then saves both
// to backend/cache/. Commit the updated files so each new server starts with them.

require('dotenv').config({ quiet: true });
const kev = require('../src/services/kev');
const nvd = require('../src/services/nvd');

async function main() {
  console.log('Downloading the CISA Known Exploited Vulnerabilities list...');
  const catalog = await kev.refresh();
  console.log(`  ${catalog.vulnerabilities.length} entries (version ${catalog.catalogVersion})`);
  console.log('Re-running saved NVD searches (pausing between calls for the rate limit)...');
  const count = await nvd.refreshAll();
  console.log(`Done: ${count} saved searches refreshed.`);
}

main().catch((err) => {
  console.error('Cache refresh failed:', err.message);
  process.exit(1);
});
