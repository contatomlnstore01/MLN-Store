const db = require('../db/pool');
const logger = require('../utils/logger');

async function audit({ guildId = null, actorId = null, action, entity = null, entityId = null, before = null, after = null }, client = db) {
  try {
    await client.query(
      `INSERT INTO audit_logs (guild_id, actor_id, action, entity, entity_id, before, after)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [guildId, actorId, action, entity, entityId == null ? null : String(entityId),
        before == null ? null : JSON.stringify(before), after == null ? null : JSON.stringify(after)],
    );
  } catch (err) {
    if (client !== db) throw err; // dentro de transação: deixa a transação falhar
    logger.error(`Falha ao registrar auditoria (${action})`, err);
  }
}

async function upsertUser(user, client = db) {
  if (!user) return;
  const id = user.id || user;
  const name = user.username || user.tag || null;
  await client.query(
    `INSERT INTO users (discord_id, username) VALUES ($1,$2)
     ON CONFLICT (discord_id) DO UPDATE SET username = COALESCE(EXCLUDED.username, users.username), last_seen_at = now()`,
    [String(id), name],
  );
}

module.exports = { audit, upsertUser };
