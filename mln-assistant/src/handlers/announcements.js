const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, RoleSelectMenuBuilder, ChannelSelectMenuBuilder, ChannelType } = require('discord.js');
const ann = require('../services/announcements');
const perms = require('../services/permissions');
const { getConfig } = require('../services/config');
const { embed, btn, row, select, backRow, linkBtn } = require('../ui/theme');
const { show, fetchChannel, rolesFor, logAction } = require('../discord/helpers');
const { UserError } = require('../utils/errors');
const { dateTime, truncate } = require('../utils/format');

async function announcementsView(i) {
  const recent = await ann.recent(i.guildId, 8);
  return {
    embeds: [embed('accent').setTitle('📢 Avisos').setDescription('Crie comunicados com prévia e confirmação antes do envio.')
      .addFields({ name: 'Últimos avisos enviados', value: recent.length ? recent.map((a) => `${ann.TYPES[a.type]?.emoji} **${truncate(a.title, 60)}** • <#${a.channel_id}> • ${dateTime(a.sent_at)} • <@${a.author_id}>`).join('\n').slice(0, 1024) : '_Nenhum aviso enviado._' })],
    components: [row(select('ann:type', '➕ Novo aviso: escolha o tipo', Object.entries(ann.TYPES).map(([k, v]) => ({ label: v.label, value: k, emoji: v.emoji })))), backRow()],
  };
}

function buildMessage(a, cfg, guild) {
  const t = ann.TYPES[a.type];
  const e = embed('accent').setColor(parseInt(a.color.replace('#', ''), 16)).setTitle(`${t.emoji} ${a.title}`).setDescription(a.description).setAuthor({ name: `MLN Store • ${t.label}` });
  if (a.image_url) e.setImage(a.image_url);
  const buttons = [];
  if (a.button_catalog) buttons.push(btn('pub:catalog', 'Ver catálogo', 'primary', '📚'));
  if (a.button_ticket && cfg.channels.attendance) buttons.push(linkBtn(`https://discord.com/channels/${guild.id}/${cfg.channels.attendance}`, 'Abrir atendimento', '📞'));
  return { embeds: [e], components: buttons.length ? [row(...buttons)] : [] };
}

async function mentionFor(a, guildId) {
  switch (a.audience) {
    case 'everyone': return { content: '@everyone', allowedMentions: { parse: ['everyone'] } };
    case 'customers': case 'partners': case 'staff': {
      const levels = { customers: ['CUSTOMER'], partners: ['PARTNER'], staff: ['ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR'] }[a.audience];
      const roles = await rolesFor(guildId, levels);
      if (!roles.length) throw new UserError(`Nenhum cargo configurado para o público "${ann.AUDIENCES[a.audience]}". Configure em Configurações › Cargos.`);
      return { content: roles.map((r) => `<@&${r}>`).join(' '), allowedMentions: { roles } };
    }
    case 'role': return { content: `<@&${a.audience_role_id}>`, allowedMentions: { roles: [a.audience_role_id] } };
    default: return { allowedMentions: { parse: [] } };
  }
}

async function previewView(i, id) {
  const a = await ann.get(id);
  if (!a || a.author_id !== i.user.id || a.status !== 'draft') throw new UserError('Rascunho não encontrado ou já enviado.');
  const cfg = await getConfig(i.guildId);
  const msg = buildMessage(a, cfg, i.guild);
  const info = embed('primary').setTitle('👀 Prévia do aviso').setDescription(
    `**Canal:** ${a.channel_id ? `<#${a.channel_id}>` : '⚠️ selecione abaixo'}\n**Público/menção:** ${ann.AUDIENCES[a.audience]}${a.audience === 'role' ? (a.audience_role_id ? ` <@&${a.audience_role_id}>` : ' ⚠️ selecione o cargo') : ''}\n**Botões:** ${[a.button_catalog && 'Ver catálogo', a.button_ticket && 'Abrir atendimento'].filter(Boolean).join(', ') || 'nenhum'}\n\nA mensagem abaixo é exatamente o que será publicado.`);
  const comps = [
    row(new ChannelSelectMenuBuilder().setCustomId(`ann:ch:${a.id}`).setPlaceholder('📍 Canal de destino').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setMinValues(1).setMaxValues(1)),
    row(select(`ann:aud:${a.id}`, '👥 Público / menção', Object.entries(ann.AUDIENCES).map(([k, v]) => ({ label: v, value: k, default: k === a.audience })))),
  ];
  if (a.audience === 'role') comps.push(row(new RoleSelectMenuBuilder().setCustomId(`ann:role:${a.id}`).setPlaceholder('Cargo a mencionar').setMinValues(1).setMaxValues(1)));
  comps.push(row(btn(`ann:tcat:${a.id}`, a.button_catalog ? 'Remover botão catálogo' : 'Botão catálogo', 'secondary', '📚'),
    btn(`ann:ttk:${a.id}`, a.button_ticket ? 'Remover botão atendimento' : 'Botão atendimento', 'secondary', '📞')));
  comps.push(row(btn(`ann:send:${a.id}`, 'Enviar aviso', 'success', '📨'), btn(`ann:cancel:${a.id}`, 'Cancelar', 'danger', '✖️')));
  return { embeds: [info, ...msg.embeds], components: comps };
}

async function handle(i, parts) {
  const [, action, a] = parts;
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  await perms.assertCan(i.guildId, i.member, 'announcements.send');
  const id = parseInt(a, 10);
  switch (action) {
    case 'type': {
      const type = i.values[0];
      const f = (cid, label, style, req, max, ph) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(cid).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max).setPlaceholder(ph));
      return i.showModal(new ModalBuilder().setCustomId(`ann:form:${type}`).setTitle(`Novo aviso — ${ann.TYPES[type].label}`).addComponents(
        f('title', 'Título', TextInputStyle.Short, true, 200, 'Título do comunicado'),
        f('desc', 'Descrição', TextInputStyle.Paragraph, true, 4000, 'Texto do aviso'),
        f('image', 'URL da imagem (opcional)', TextInputStyle.Short, false, 500, 'https://...'),
        f('color', 'Cor do embed (opcional, hex)', TextInputStyle.Short, false, 7, ann.TYPES[type].color)));
    }
    case 'form': {
      const d = await ann.createDraft({ guildId: i.guildId, authorId: i.user.id, type: a, title: i.fields.getTextInputValue('title').trim(),
        description: i.fields.getTextInputValue('desc').trim(), imageUrl: i.fields.getTextInputValue('image').trim() || null, color: i.fields.getTextInputValue('color').trim() || null });
      return show(i, await previewView(i, d.id));
    }
    case 'ch': {
      const ch = await fetchChannel(i.guild, i.values[0]);
      const me = i.guild.members.me;
      if (!ch || !ch.permissionsFor(me).has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) throw new UserError('O bot não tem permissão para enviar mensagens nesse canal.');
      await ann.updateDraft(id, i.user.id, { channel_id: ch.id });
      return show(i, await previewView(i, id));
    }
    case 'aud': {
      const aud = i.values[0];
      if (aud === 'everyone') await perms.assertCan(i.guildId, i.member, 'announcements.everyone');
      await ann.updateDraft(id, i.user.id, { audience: aud, audience_role_id: null });
      return show(i, await previewView(i, id));
    }
    case 'role': {
      const role = i.guild.roles.cache.get(i.values[0]);
      if (!role) throw new UserError('Cargo inválido.');
      if (role.id === i.guild.roles.everyone.id) await perms.assertCan(i.guildId, i.member, 'announcements.everyone');
      await ann.updateDraft(id, i.user.id, { audience_role_id: role.id });
      return show(i, await previewView(i, id));
    }
    case 'tcat': case 'ttk': {
      const cur = await ann.get(id);
      const key = action === 'tcat' ? 'button_catalog' : 'button_ticket';
      await ann.updateDraft(id, i.user.id, { [key]: !cur[key] });
      return show(i, await previewView(i, id));
    }
    case 'cancel':
      await ann.cancel(id, i.user.id);
      return show(i, await announcementsView(i));
    case 'send': {
      await i.deferUpdate();
      const draft = await ann.get(id);
      if (draft?.audience === 'everyone' || draft?.audience_role_id === i.guild.roles.everyone.id) await perms.assertCan(i.guildId, i.member, 'announcements.everyone');
      const mention = await mentionFor(draft, i.guildId);
      const reserved = await ann.reserveSend(id, i.user.id);
      const cfg = await getConfig(i.guildId);
      try {
        const ch = await fetchChannel(i.guild, reserved.channel_id);
        if (!ch) throw new Error('Canal não encontrado');
        const msg = await ch.send({ ...buildMessage(reserved, cfg, i.guild), ...mention });
        await ann.markSent(id, msg.id, i.user.id);
        await logAction(i.guild, '📢 Aviso enviado', `**${truncate(reserved.title, 200)}**\nCanal: ${ch} • Público: ${ann.AUDIENCES[reserved.audience]} • Por <@${i.user.id}>\n${msg.url}`);
        return i.editReply({ embeds: [embed('success').setDescription(`✅ Aviso enviado: ${msg.url}`)], components: [row(btn('adm:mod:announcements', 'Voltar aos avisos', 'secondary', '↩️'))] });
      } catch (err) {
        await ann.markFailed(id);
        throw new UserError(`Falha ao enviar o aviso: ${err.message}`);
      }
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, announcementsView, buildMessage };
