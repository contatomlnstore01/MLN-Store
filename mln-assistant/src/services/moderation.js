const { PermissionFlagsBits } = require('discord.js');
const db = require('../db/pool');
const { audit } = require('./audit');
const { UserError } = require('../utils/errors');
const { isSnowflake, humanDuration } = require('../utils/format');
const logger = require('../utils/logger');

const MAX_TIMEOUT_MS = 28 * 86_400_000;
const MAX_TEMPBAN_MS = 365 * 86_400_000;
const MIN_MS = 60_000;

const ACTIONS = {
  timeout:   { label: 'Castigo', emoji: '⏳', perm: PermissionFlagsBits.ModerateMembers, needsDuration: true, needsMember: true },
  mute:      { label: 'Mute', emoji: '🔇', perm: PermissionFlagsBits.ModerateMembers, needsDuration: true, needsMember: true },
  ban:       { label: 'Ban permanente', emoji: '🔨', perm: PermissionFlagsBits.BanMembers },
  tempban:   { label: 'Ban temporário', emoji: '⏱️', perm: PermissionFlagsBits.BanMembers, needsDuration: true },
  kick:      { label: 'Expulsar (kick)', emoji: '👢', perm: PermissionFlagsBits.KickMembers, needsMember: true },
  untimeout: { label: 'Remover castigo/mute', emoji: '🔊', perm: PermissionFlagsBits.ModerateMembers, needsMember: true },
  unban:     { label: 'Remover ban', emoji: '♻️', perm: PermissionFlagsBits.BanMembers },
};

/** Validações puras (testáveis) de duração. */
function validateDuration(action, ms) {
  const a = ACTIONS[action];
  if (!a) throw new UserError('Ação de moderação inválida.');
  if (!a.needsDuration) return null;
  if (!ms || ms < MIN_MS) throw new UserError('Duração inválida. Mínimo de 1 minuto. Exemplos: `30m`, `2h`, `7d`.');
  if ((action === 'timeout' || action === 'mute') && ms > MAX_TIMEOUT_MS) throw new UserError('O castigo/mute nativo do Discord tem limite máximo de **28 dias**.');
  if (action === 'tempban' && ms > MAX_TEMPBAN_MS) throw new UserError('Ban temporário máximo: 365 dias. Use ban permanente para períodos maiores.');
  return ms;
}

/**
 * Valida alvo, permissões nativas e hierarquia. Retorna { user, member }.
 * Lança UserError com mensagem amigável quando a ação não é permitida.
 */
async function validateTarget({ guild, executor, targetId, action }) {
  const a = ACTIONS[action];
  if (!a) throw new UserError('Ação inválida.');
  targetId = String(targetId || '').trim();
  if (!isSnowflake(targetId)) throw new UserError('ID do Discord inválido. Ele deve ter de 17 a 20 dígitos.');
  const me = guild.members.me;
  if (targetId === me.id) throw new UserError('Não é possível aplicar punições ao próprio bot.');
  if (targetId === executor.id) throw new UserError('Você não pode aplicar uma punição a si mesmo.');
  if (targetId === guild.ownerId) throw new UserError('Não é possível punir o proprietário do servidor.');

  const isOwner = executor.id === guild.ownerId;
  if (!isOwner && !executor.permissions.has(a.perm)) throw new UserError('Você não possui a permissão nativa do Discord necessária para esta ação.');
  if (!me.permissions.has(a.perm)) throw new UserError('O bot não possui a permissão necessária no Discord para esta ação.');

  const user = await guild.client.users.fetch(targetId).catch(() => null);
  if (!user) throw new UserError('Nenhum usuário do Discord encontrado com este ID.');
  const member = await guild.members.fetch(targetId).catch(() => null);

  if (a.needsMember && !member) throw new UserError('Este usuário não está no servidor. Para usuários fora do servidor utilize o ban por ID.');
  if (action === 'unban') {
    const ban = await guild.bans.fetch(targetId).catch(() => null);
    if (!ban) throw new UserError('Este usuário não está banido.');
  }
  if (member && !['unban'].includes(action)) {
    if (!isOwner && executor.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
      throw new UserError('Este usuário possui cargo igual ou superior ao seu. Ação bloqueada pela hierarquia.');
    }
    if (me.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
      throw new UserError('O cargo do bot está abaixo do cargo deste usuário. Ajuste a hierarquia de cargos.');
    }
    if (action === 'kick' && !member.kickable) throw new UserError('O bot não consegue expulsar este membro.');
    if ((action === 'ban' || action === 'tempban') && !member.bannable) throw new UserError('O bot não consegue banir este membro.');
    if (['timeout', 'mute', 'untimeout'].includes(action) && !member.moderatable) throw new UserError('O bot não consegue aplicar castigo a este membro (administradores não podem receber timeout).');
  }
  return { user, member };
}

async function notifyUser(user, guild, action, reason, durationMs) {
  try {
    await user.send({ embeds: [{
      color: 0xEF4444, title: `${ACTIONS[action].emoji} ${ACTIONS[action].label} — ${guild.name}`,
      description: `**Motivo:** ${reason || 'Não informado'}${ACTIONS[action].needsDuration ? `\n**Duração:** ${humanDuration(durationMs)}` : ''}`,
      footer: { text: 'MLN Assistant • MLN Store' }, timestamp: new Date().toISOString(),
    }] });
    return true;
  } catch { return false; }
}

async function apply({ guild, executor, targetId, action, durationMs, reason }) {
  validateDuration(action, durationMs);
  const { user, member } = await validateTarget({ guild, executor, targetId, action });
  reason = String(reason || '').slice(0, 450) || 'Não informado';
  const auditReason = `${reason} | por ${executor.user?.tag || executor.id}`.slice(0, 500);
  const notifiable = !['unban', 'untimeout'].includes(action);
  let dmSent = false;
  // Banimento/expulsão: notificar ANTES, pois depois o bot pode não conseguir enviar DM.
  if (notifiable && ['ban', 'tempban', 'kick'].includes(action) && member) dmSent = await notifyUser(user, guild, action, reason, durationMs);

  let result = 'sucesso';
  try {
    switch (action) {
      case 'timeout': case 'mute': await member.timeout(durationMs, auditReason); break;
      case 'untimeout': await member.timeout(null, auditReason); break;
      case 'kick': await member.kick(auditReason); break;
      case 'ban': case 'tempban': await guild.bans.create(targetId, { reason: auditReason, deleteMessageSeconds: 0 }); break;
      case 'unban': await guild.bans.remove(targetId, auditReason); break;
      default: throw new UserError('Ação inválida.');
    }
  } catch (err) {
    if (err.userFacing) throw err;
    result = `falha: ${err.message}`.slice(0, 300);
    logger.warn(`Falha ao aplicar ${action} em ${targetId}: ${err.message}`);
  }
  if (result === 'sucesso' && notifiable && ['timeout', 'mute'].includes(action)) dmSent = await notifyUser(user, guild, action, reason, durationMs);

  const expiresAt = ACTIONS[action].needsDuration ? new Date(Date.now() + durationMs) : null;
  const log = await db.tx(async (c) => {
    if (result === 'sucesso' && action === 'unban') await c.query("UPDATE moderation_logs SET active=false WHERE target_id=$1 AND guild_id=$2 AND action='tempban' AND active", [targetId, guild.id]);
    if (result === 'sucesso' && action === 'untimeout') await c.query("UPDATE moderation_logs SET active=false WHERE target_id=$1 AND guild_id=$2 AND action IN ('timeout','mute') AND active", [targetId, guild.id]);
    if (result === 'sucesso' && action === 'ban') await c.query("UPDATE moderation_logs SET active=false WHERE target_id=$1 AND guild_id=$2 AND action='tempban' AND active", [targetId, guild.id]);
    const { rows } = await c.query(
      `INSERT INTO moderation_logs (guild_id, target_id, target_tag, moderator_id, action, reason, duration_ms, expires_at, result, active, dm_sent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [guild.id, targetId, user.tag || user.username, executor.id, action, reason, durationMs || null, expiresAt, result,
        result === 'sucesso' && ['tempban', 'timeout', 'mute'].includes(action), dmSent]);
    await audit({ guildId: guild.id, actorId: executor.id, action: `moderation.${action}`, entity: 'moderation_logs', entityId: rows[0].id, after: { targetId, result } }, c);
    return rows[0];
  });
  return { log, user };
}

async function historyFor(guildId, targetId, limit = 15) {
  const { rows } = await db.query('SELECT * FROM moderation_logs WHERE guild_id=$1 AND target_id=$2 ORDER BY created_at DESC LIMIT $3', [guildId, targetId, limit]);
  return rows;
}
async function recent(guildId, limit = 10) {
  const { rows } = await db.query('SELECT * FROM moderation_logs WHERE guild_id=$1 ORDER BY created_at DESC LIMIT $2', [guildId, limit]);
  return rows;
}

/** Job: remove bans temporários vencidos e desativa castigos expirados. */
async function processExpirations(client) {
  await db.query("UPDATE moderation_logs SET active=false WHERE active AND action IN ('timeout','mute') AND expires_at <= now()");
  const { rows } = await db.query("SELECT * FROM moderation_logs WHERE active AND action='tempban' AND expires_at <= now() LIMIT 25");
  for (const r of rows) {
    const guild = client.guilds.cache.get(r.guild_id);
    if (!guild) continue;
    let result = 'sucesso';
    try { await guild.bans.remove(r.target_id, 'Ban temporário expirado'); } catch (e) {
      result = e.code === 10026 ? 'sucesso (ban já removido)' : `falha: ${e.message}`;
    }
    if (result.startsWith('falha')) { logger.warn(`Não foi possível remover tempban ${r.id}: ${result}`); continue; }
    await db.tx(async (c) => {
      const upd = await c.query('UPDATE moderation_logs SET active=false WHERE id=$1 AND active RETURNING id', [r.id]);
      if (!upd.rowCount) return;
      await c.query(
        `INSERT INTO moderation_logs (guild_id, target_id, target_tag, moderator_id, action, reason, result) VALUES ($1,$2,$3,$4,'unban',$5,$6)`,
        [r.guild_id, r.target_id, r.target_tag, client.user.id, `Expiração automática do ban #${r.id}`, result]);
    });
  }
  return rows.length;
}

module.exports = { ACTIONS, MAX_TIMEOUT_MS, validateDuration, validateTarget, apply, historyFor, recent, processExpirations };
