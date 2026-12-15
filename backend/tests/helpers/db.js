// Test database helpers create tables once, empty before each test.
const fs = require('fs');
const path = require('path');
const db = require('../../src/db');

async function setupDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'schema.sql'), 'utf8');
  await db.query(schema);
}

async function resetDatabase() {
  await db.query('TRUNCATE users RESTART IDENTITY CASCADE');
}

async function closeDatabase() {
  await db.pool.end();
}
module.exports = { setupDatabase, resetDatabase, closeDatabase };
