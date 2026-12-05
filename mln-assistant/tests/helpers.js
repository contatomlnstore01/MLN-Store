process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || 'postgres://mln:mln@localhost:5432/mln_test';
process.env.LOG_LEVEL = 'error';
const db = require('../src/db/pool');
const { migrate } = require('../src/db/migrate');
const { clearCache } = require('../src/services/config');

async function resetDb() {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  clearCache();
  await migrate();
}
let n = 0;
const uid = () => String(100000000000000000n + BigInt(++n) + BigInt(Date.now() % 1000000) * 1000n);
module.exports = { db, resetDb, uid };
