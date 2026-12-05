const crypto = require('crypto');
const db = require('../db/pool');
const { audit } = require('./audit');
const { UserError } = require('../utils/errors');

const TYPES = {
  general: { label: 'Aviso geral', emoji: '📢', color: '#FFD400' },
  promotion: { label: 'Promoção', emoji: '🔥', color: '#F97316' },
  offer: { label: 'Oferta especial', emoji: '💎', color: '#A855F7' },
  news: { label: 'Novidade', emoji: '✨', color: '#3B82F6' },
  maintenance: { label: 'Manutenção', emoji: '🛠️', color: '#EF4444' },
  update: { label: 'Atualização', emoji: '🔄', color: '#22C55E' },
};
const AUDIENCES = {
  none: 'Sem menção', everyone: '@everyone (todos)', customers: 'Clientes', partners: 'Parceiros', staff: 'Equipe', role: 'Cargo específico',
};
const COOLDOWN_MS = 60_000;

function validColor(c) { return /^#?[0-9a-f]{6}$/i.test(String(c || '').trim()); }
function validUrl(u) { try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol); } catch { return false; } }

async function createDraft({ guildId, authorId, type, title, description, imageUrl, color }) {
  if (!TYPES[type]) throw new UserError('Tipo de aviso inválido.');
  if (!title || title.length > 200) throw new UserError('Título inválido.');
  if (!description) throw new UserError('Descrição obrigatória.');
  if (imageUrl && !validUrl(imageUrl)) throw new UserError('URL da imagem inválida (use http/https).');
  if (color && !validColor(color)) throw new UserError('Cor inválida. Use formato hexadecimal, ex.: #FFD400');
  const hex = color ? `#${color.replace('#', '').toUpperCase()}` : TYPES[type].color;
  const { rows } = await db.query(
    `INSERT INTO announcements (guild_id, author_id, type, title, description, image_url, color) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [guildId, authorId, type, title, description, imageUrl || null, hex]);
  return rows[0];
}

async function get(id) {
  const { rows } = await db.query('SELECT * FROM announcements WHERE id=$1', [id]);
  return rows[0] || null;
}

async function updateDraft(id, authorId, fields) {
  const allowed = ['audience', 'audience_role_id', 'channel_id', 'button_catalog', 'button_ticket'];
  const keys = Object.keys(fields).filter((k) => allowed.includes(k));
  if (fields.audience && !AUDIENCES[fields.audience]) throw new UserError('Público inválido.');
  const sets = keys.map((k, i) => `${k}=$${i + 3}`).join(', ');
  const { rows } = await db.query(
    `UPDATE announcements SET ${sets} WHERE id=$1 AND author_id=$2 AND status='draft' RETURNING *`, [id, authorId, ...keys.map((k) => fields[k])]);
  if (!rows[0]) throw new UserError('Rascunho não encontrado ou já enviado.');
  return rows[0];
}

function hashOf(a) {
  return crypto.createHash('sha256').update([a.title, a.description, a.image_url, a.channel_id, a.audience, a.audience_role_id].join('|')).digest('hex');
}

/**
 * Reserva o envio (draft → sending) com proteção contra duplicidade e spam.
 * Retorna o aviso em status "sending"; depois chame markSent/markFailed.
 */
async function reserveSend(id, authorId) {
  return db.tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM announcements WHERE id=$1 FOR UPDATE', [id]);
    const a = rows[0];
    if (!a || a.author_id !== authorId) throw new UserError('Aviso não encontrado.');
    if (a.status !== 'draft') throw new UserError('Este aviso já foi enviado ou cancelado.');
    if (!a.channel_id) throw new UserError('Selecione o canal de destino antes de enviar.');
    if (a.audience === 'role' && !a.audience_role_id) throw new UserError('Selecione o cargo que será mencionado.');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`announce:${a.guild_id}`]);
    const recent = await c.query(
      "SELECT sent_at FROM announcements WHERE guild_id=$1 AND status IN ('sent','sending') AND sent_at > now() - ($2 || ' milliseconds')::interval ORDER BY sent_at DESC LIMIT 1",
      [a.guild_id, String(COOLDOWN_MS)]);
    if (recent.rowCount) throw new UserError('Aguarde 1 minuto entre envios de avisos (proteção contra spam).');
    const hash = hashOf(a);
    const dup = await c.query(
      "SELECT id FROM announcements WHERE content_hash=$1 AND status='sent' AND sent_at > now() - interval '24 hours'", [hash]);
    if (dup.rowCount) throw new UserError(`Um aviso idêntico (#${dup.rows[0].id}) já foi enviado nas últimas 24 horas.`);
    const { rows: u } = await c.query("UPDATE announcements SET status='sending', content_hash=$2, sent_at=now() WHERE id=$1 RETURNING *", [id, hash]);
    return u[0];
  });
}

async function markSent(id, messageId, actorId) {
  const { rows } = await db.query("UPDATE announcements SET status='sent', message_id=$2 WHERE id=$1 RETURNING *", [id, messageId]);
  await audit({ guildId: rows[0].guild_id, actorId, action: 'announcement.sent', entity: 'announcements', entityId: id, after: { channel: rows[0].channel_id, audience: rows[0].audience } });
  return rows[0];
}
async function markFailed(id) { await db.query("UPDATE announcements SET status='failed' WHERE id=$1", [id]); }
async function cancel(id, authorId) { await db.query("UPDATE announcements SET status='cancelled' WHERE id=$1 AND author_id=$2 AND status='draft'", [id, authorId]); }

async function recent(guildId, limit = 10) {
  const { rows } = await db.query("SELECT * FROM announcements WHERE guild_id=$1 AND status='sent' ORDER BY sent_at DESC LIMIT $2", [guildId, limit]);
  return rows;
}

module.exports = { TYPES, AUDIENCES, createDraft, get, updateDraft, reserveSend, markSent, markFailed, cancel, recent, hashOf, validColor };
