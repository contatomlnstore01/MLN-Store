/* Backup lógico (JSON) de todas as tabelas. Uso: npm run backup  → backups/mln-backup-AAAA-MM-DD-HH-MM.json */
const fs = require('fs');
const path = require('path');
const env = require('../src/config/env');
const db = require('../src/db/pool');

const TABLES = ['users', 'server_config', 'staff_roles', 'products', 'promotions', 'coupons', 'tickets', 'ticket_messages', 'orders', 'order_items',
  'payments', 'sales', 'moderation_logs', 'announcements', 'audit_logs'];

async function main() {
  env.validateEnv(['DATABASE_URL']);
  const out = { created_at: new Date().toISOString(), version: 1, tables: {} };
  for (const t of TABLES) out.tables[t] = (await db.query(`SELECT * FROM ${t} ORDER BY 1`)).rows;
  const dir = path.join(__dirname, '..', 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const file = path.join(dir, `mln-backup-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(out));
  console.log(`Backup salvo em ${file} (${Object.entries(out.tables).map(([k, v]) => `${k}: ${v.length}`).join(', ')})`);
  await db.close();
}

if (require.main === module) main().catch((e) => { console.error('Falha no backup:', e.message); process.exit(1); });
module.exports = { TABLES };
