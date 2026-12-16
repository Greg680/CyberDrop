// A small cache kept in memory and saved to a JSON file in backend/cache/,
// so cached NVD results survive the server stopping and starting.

const fs = require('fs');
const path = require('path');

const DAY_MS = 24 * 60 * 60 * 1000;

function cacheDir() {
  return process.env.CACHE_DIR || path.join(__dirname, '..', '..', 'cache');
}

function createFileCache(fileName, { maxAgeMs = DAY_MS } = {}) {
  const file = path.join(cacheDir(), fileName);
  let entries = {};

  try {
    entries = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    entries = {}; // no file yet, or unreadable: start empty
  }

  function save() {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(entries));
  }

  return {
    // Fresh value, or null if missing or older than maxAgeMs
    get(key) {
      const entry = entries[key];
      if (!entry || Date.now() - entry.fetchedAt > maxAgeMs) return null;
      return entry.value;
    },
    // Any stored value regardless of age: used when the live API is down
    getStale(key) {
      return entries[key] ? entries[key].value : null;
    },
    set(key, value, fetchedAt = Date.now()) {
      entries[key] = { fetchedAt, value };
      save();
    },
    keys() {
      return Object.keys(entries);
    },
  };
}

module.exports = { createFileCache, cacheDir };
