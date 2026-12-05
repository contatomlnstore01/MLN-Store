const { MessageFlags, ChannelType, PermissionFlagsBits } = require('discord.js');
const { getConfig } = require('../services/config');
const perms = require('../services/permissions');
const logger = require('../utils/logger');
const { embed } = require('../ui/theme');

const EPH = MessageFlags.Ephemeral;

function isEphemeralMessage(i) { return !!i.message?.flags?.has?.(EPH); }

/** Atualiza a mensagem efêmera de origem; se não houver, responde em mensagem efêmera nova. */
async function show(i, payload) {
  const p = { embeds: [], components: [], files: [], attachments: [], ...payload };
  if ((i.isMessageComponent() || (i.isModalSubmit() && i.isFromMessage())) && isEphemeralMessage(i)) {
    if (i.deferred || i.replied) return i.editReply(p);
    return i.update(p);
  }
  delete p.attachments;
  if (i.deferred || i.replied) return i.followUp({ ...p, flags: EPH });
  return i.reply({ ...p, flags: EPH });
}

async function notice(i, text, kind = 'accent') {
  const payload = { embeds: [embed(kind).setDescription(text)], flags: EPH };
  if (i.deferred || i.replied) return i.followUp(payload);
  return i.reply(payload);
}

async function fetchChannel(guild, id) {
  if (!id) return null;
  return guild.channels.cache.get(id) || guild.channels.fetch(id).catch(() => null);
}

/** Envia um log para um canal configurado (logs | sales | orders). Nunca lança erro. */
async function sendTo(guild, key, payload) {
  try {
    const cfg = await getConfig(guild.id);
    const ch = await fetchChannel(guild, cfg.channels[key]);
    if (!ch || !ch.isTextBased()) return null;
    const { pingRoles, ...rest } = payload;
    return await ch.send({ allowedMentions: { parse: [], roles: pingRoles || [] }, ...rest });
  } catch (err) {
    logger.warn(`Não foi possível enviar mensagem ao canal "${key}": ${err.message}`);
    return null;
  }
}

async function logAction(guild, title, description, kind = 'accent') {
  return sendTo(guild, 'logs', { embeds: [embed(kind).setTitle(title).setDescription(String(description).slice(0, 4000))] });
}

async function rolesFor(guildId, levels) {
  const out = new Set();
  for (const l of levels) for (const r of await perms.rolesForLevel(guildId, l)) out.add(r);
  return [...out];
}

function isPrivateChannel(channel) {
  const everyone = channel.guild.roles.everyone;
  return !channel.permissionsFor(everyone)?.has(PermissionFlagsBits.ViewChannel);
}

module.exports = { EPH, show, notice, fetchChannel, sendTo, logAction, rolesFor, isPrivateChannel, isEphemeralMessage, ChannelType };
