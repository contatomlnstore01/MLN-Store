const crypto = require('crypto');
const db = require('../db/pool');
const { UserError } = require('../utils/errors');

async function createPending(kind, actorId, payload) {
  const id = crypto.randomUUID();
  await db.query('INSERT INTO pending_actions (id, kind, actor_id, payload) VALUES ($1,$2,$3,$4)', [id, kind, actorId, JSON.stringify(payload)]);
  db.query("DELETE FROM pending_actions WHERE created_at < now() - interval '1 day'").catch(() => {});
  return id;
}

/** Consome uma ação pendente de forma atômica (protege contra clique duplo). */
async function consumePending(id, kind, actorId) {
  const { rows } = await db.query(
    `UPDATE pending_actions SET consumed=true WHERE id=$1 AND kind=$2 AND actor_id=$3 AND consumed=false
       AND created_at > now() - interval '15 minutes' RETURNING payload`, [id, kind, actorId]);
  if (!rows[0]) throw new UserError('Esta confirmação expirou ou já foi utilizada. Inicie a ação novamente.');
  return rows[0].payload;
}

async function peekPending(id, kind, actorId) {
  const { rows } = await db.query('SELECT payload FROM pending_actions WHERE id=$1 AND kind=$2 AND actor_id=$3 AND consumed=false', [id, kind, actorId]);
  if (!rows[0]) throw new UserError('Esta ação expirou ou já foi utilizada.');
  return rows[0].payload;
}

async function cancelPending(id, actorId) {
  await db.query('UPDATE pending_actions SET consumed=true WHERE id=$1 AND actor_id=$2', [id, actorId]);
}

module.exports = { createPending, consumePending, peekPending, cancelPending };
