const db = require('../db/pool');
const { getConfig, setConfig } = require('../services/config');
const { homeView } = require('../ui/adminHome');
const { publicPanel } = require('../ui/ticketViews');
const { fetchChannel } = require('./helpers');
const logger = require('../utils/logger');
const { UserError } = require('../utils/errors');

async function kpis(guildId) {
  const r = await db.query(
    `SELECT (SELECT COALESCE(SUM(amount_cents),0) FROM sales WHERE approved_at >= date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo')::bigint AS revenue_today,
            (SELECT COUNT(*) FROM orders WHERE status IN ('awaiting_payment','payment_reported'))::int AS pending,
            (SELECT COUNT(*) FROM tickets WHERE guild_id=$1 AND status IN ('open','closing'))::int AS open_tickets,
            (SELECT COUNT(*) FROM staff_roles WHERE guild_id=$1 AND level IN ('ADMIN','MANAGER','ATTENDANT','MODERATOR'))::int AS roles`, [guildId]);
  const x = r.rows[0];
  return { revenueToday: Number(x.revenue_today), pending: x.pending, openTickets: x.open_tickets, roleCount: x.roles };
}

async function buildHome(guildId, permanent) {
  const cfg = await getConfig(guildId);
  const k = await kpis(guildId);
  return homeView({ cfg, kpis: k, roleCount: k.roleCount, permanent });
}

async function fetchPanelMessage(guild, channelId, messageId) {
  const ch = await fetchChannel(guild, channelId);
  if (!ch || !messageId) return null;
  return ch.messages.fetch(messageId).catch(() => null);
}

/** Publica o painel administrativo no canal indicado (removendo o anterior, se existir em outro lugar). */
async function publishAdminPanel(guild, channel, actorId) {
  const cfg = await getConfig(guild.id);
  const old = await fetchPanelMessage(guild, cfg.panels.adminChannelId, cfg.panels.adminMessageId);
  const view = await buildHome(guild.id, true);
  if (old && old.channelId === channel.id) { await old.edit(view); return old; }
  const msg = await channel.send(view);
  await msg.pin().catch(() => {});
  if (old) await old.delete().catch(() => {});
  await setConfig(guild.id, 'panels', { adminChannelId: channel.id, adminMessageId: msg.id }, actorId);
  await setConfig(guild.id, 'channels', { admin: channel.id }, actorId);
  return msg;
}

async function refreshAdminPanel(guild) {
  try {
    const cfg = await getConfig(guild.id);
    const msg = await fetchPanelMessage(guild, cfg.panels.adminChannelId, cfg.panels.adminMessageId);
    if (msg) await msg.edit(await buildHome(guild.id, true));
    return !!msg;
  } catch (err) { logger.warn(`Falha ao atualizar painel administrativo: ${err.message}`); return false; }
}

/** Publica (uma única vez) ou atualiza o painel público no canal de atendimento. */
async function publishPublicPanel(guild, actorId) {
  const cfg = await getConfig(guild.id);
  const ch = await fetchChannel(guild, cfg.channels.attendance);
  if (!ch || !ch.isTextBased()) throw new UserError('Configure o **canal de atendimento** em Configurações › Canais antes de publicar o painel.');
  const view = publicPanel();
  const existing = await fetchPanelMessage(guild, cfg.panels.publicChannelId, cfg.panels.publicMessageId);
  if (existing && existing.channelId === ch.id) { await existing.edit(view); return { message: existing, created: false }; }
  if (existing) await existing.delete().catch(() => {});
  const msg = await ch.send(view);
  await msg.pin().catch(() => {});
  await setConfig(guild.id, 'panels', { publicChannelId: ch.id, publicMessageId: msg.id }, actorId);
  return { message: msg, created: true };
}

/** Na inicialização: recupera referências e recria painéis apagados. */
async function recoverPanels(guild) {
  const cfg = await getConfig(guild.id);
  if (cfg.panels.adminChannelId) {
    const msg = await fetchPanelMessage(guild, cfg.panels.adminChannelId, cfg.panels.adminMessageId);
    if (msg) { await msg.edit(await buildHome(guild.id, true)).catch(() => {}); logger.info('Painel administrativo recuperado.'); }
    else {
      const ch = await fetchChannel(guild, cfg.panels.adminChannelId);
      if (ch) { await publishAdminPanel(guild, ch, null); logger.warn('Painel administrativo não encontrado — recriado automaticamente.'); }
    }
  }
  if (cfg.channels.attendance) {
    try {
      const { created } = await publishPublicPanel(guild, null);
      logger.info(created ? 'Painel público recriado.' : 'Painel público recuperado.');
    } catch (e) { logger.warn(`Painel público: ${e.message}`); }
  }
}

module.exports = { buildHome, publishAdminPanel, refreshAdminPanel, publishPublicPanel, recoverPanels, kpis };
