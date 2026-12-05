/* Verifica variáveis de ambiente e a conexão com o banco. Uso: npm run check */
const env = require('../src/config/env');
const db = require('../src/db/pool');

(async () => {
  let ok = true;
  for (const k of ['DISCORD_TOKEN', 'DATABASE_URL', 'GUILD_ID']) {
    const v = !!env[k];
    ok = ok && v;
    console.log(`${v ? '✅' : '❌'} ${k}${v ? '' : ' — não definido'}`);
  }
  if (env.GUILD_ID && !/^\d{17,20}$/.test(env.GUILD_ID)) { ok = false; console.log('❌ GUILD_ID inválido (deve ser o ID numérico do servidor)'); }
  if (env.DATABASE_URL) {
    try { await db.query('SELECT 1'); console.log('✅ Conexão com o PostgreSQL'); } catch (e) { ok = false; console.log(`❌ PostgreSQL: ${e.message}`); }
    await db.close();
  }
  console.log(ok ? '\nTudo certo! Rode: npm start' : '\nCorrija os itens acima (veja o README).');
  process.exit(ok ? 0 : 1);
})();
