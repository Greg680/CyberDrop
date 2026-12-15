// PostgreSQL connection pool, Tests use TEST_DATABASE_URL
const { Pool } = require('pg');
const connectionString = process.env.NODE_ENV === 'test' ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;
const pool = new Pool({ connectionString });

// All queries use placeholders, so user input is never pasted into SQL
function query(text, params) {
  return pool.query(text, params);
}
module.exports = { query, pool };
