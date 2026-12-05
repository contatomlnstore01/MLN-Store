/* Restaura um backup JSON. Uso: npm run restore -- backups/arquivo.json   (use --force para substituir um banco com dados) */
const fs = require('fs');
const env = require('../src/config/env');
const db = require('../src/db/pool');
const { migrate } = require('../src/db/migrate');
const { TABLES } = require('./backup');

async function main() {
  env.validateEnv(['DATABASE_URL']);
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) throw new Error('Informe o caminho do arquivo de backup.');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  await migrate();
  await db.tx(async (c) => {
    const { rows } = await c.query('SELECT COUNT(*)::int n FROM orders');
    if (rows[0].n > 0 && !process.argv.includes('--force')) throw new Error('O banco já possui pedidos. Use um banco vazio ou --force para substituir tudo.');
    await c.query(`TRUNCATE ${[...TABLES].reverse().join(', ')} RESTART IDENTITY CASCADE`);
    for (const t of TABLES) {
      for (const row of data.tables[t] || []) {
        const cols = Object.keys(row);
        const vals = cols.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]));
        await c.query(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')})`, vals);
      }
      const hasId = (await c.query("SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name='id'", [t])).rowCount;
      const seq = hasId ? (await c.query('SELECT pg_get_serial_sequence($1, $2) AS s', [t, 'id'])).rows[0].s : null;
      if (seq) await c.query(`SELECT setval('${seq}', COALESCE((SELECT MAX(id) FROM ${t}), 0) + 1, false)`);
    }
    await c.query("SELECT setval('ticket_number_seq', COALESCE((SELECT MAX(number) FROM tickets), 0) + 1, false)");
    await c.query("SELECT setval('order_number_seq', GREATEST(1001, COALESCE((SELECT MAX(substring(code from 5)::int) FROM orders), 1000) + 1), false)");
  });
  console.log('Restauração concluída.');
  await db.close();
}

main().catch((e) => { console.error('Falha na restauração:', e.message); process.exit(1); });
