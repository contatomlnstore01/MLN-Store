const { Pool } = require('pg');
const env = require('../config/env');
const logger = require('../utils/logger');

let pool;
function getPool() {
  if (!pool) {
    const ssl = env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined;
    pool = new Pool({ connectionString: env.DATABASE_URL, ssl, max: 10, idleTimeoutMillis: 30000 });
    pool.on('error', (err) => logger.error('Erro inesperado no pool do PostgreSQL', err));
  }
  return pool;
}

const query = (text, params) => getPool().query(text, params);

/** Executa fn dentro de uma transação (BEGIN/COMMIT/ROLLBACK). */
async function tx(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function close() { if (pool) { await pool.end(); pool = undefined; } }

module.exports = { getPool, query, tx, close };
