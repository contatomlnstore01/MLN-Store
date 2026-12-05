const { MessageFlags } = require('discord.js');
const crypto = require('crypto');
const env = require('../config/env');
const logger = require('../utils/logger');
const { embed } = require('../ui/theme');
const { upsertUser } = require('../services/audit');

const ROUTES = {
  adm: () => require('./admin').handle, tix: () => require('./admin').handle,
  sales: () => require('./sales').handle, catalog: () => require('./sales').handle,
  promo: () => require('./promotions').handle, coupon: () => require('./promotions').handle,
  mod: () => require('./moderation').handle, ann: () => require('./announcements').handle,
  cfg: () => require('./settings').handle,
  tk: () => require('./tickets').handle, pub: () => require('./tickets').handlePublic,
  cart: () => require('./cart').handle, pay: () => require('./cart').handlePay,
};

async function replyError(i, text, kind = 'danger') {
  const payload = { embeds: [embed(kind).setDescription(text)], flags: MessageFlags.Ephemeral };
  try {
    if (i.deferred || i.replied) await i.followUp(payload);
    else await i.reply(payload);
  } catch (e) { logger.debug(`Não foi possível responder ao erro: ${e.message}`); }
}

async function route(i) {
  if (!i.inGuild() || (env.GUILD_ID && i.guildId !== env.GUILD_ID)) {
    if (i.isRepliable()) await replyError(i, 'Este bot opera apenas no servidor oficial da MLN Store.');
    return;
  }
  try {
    upsertUser(i.user).catch(() => {});
    if (i.isChatInputCommand()) {
      if (i.commandName === 'painel') return await require('../commands/painel').execute(i);
      return;
    }
    if (!(i.isMessageComponent() || i.isModalSubmit())) return;
    const parts = i.customId.split(':');
    const handler = ROUTES[parts[0]];
    if (!handler) return await replyError(i, 'Esta interação não é mais válida.');
    if (i.isAnySelectMenu() && i.values?.[0] === '__none__') return await i.deferUpdate();
    await handler()(i, parts);
  } catch (err) {
    if (err.userFacing) return replyError(i, err.message);
    const code = crypto.randomBytes(3).toString('hex').toUpperCase();
    logger.error(`Erro na interação ${i.customId || i.commandName} (código ${code}) por ${i.user?.id}`, err);
    return replyError(i, `❌ Ocorreu um erro inesperado. Nenhuma operação parcial foi registrada. Código: \`${code}\``);
  }
}

module.exports = { route };
