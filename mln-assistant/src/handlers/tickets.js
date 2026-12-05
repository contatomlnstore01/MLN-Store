const { ChannelType, PermissionFlagsBits, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, UserSelectMenuBuilder } = require('discord.js');
const env = require('../config/env');
const { getConfig } = require('../services/config');
const tickets = require('../services/tickets');
const orders = require('../services/orders');
const perms = require('../services/permissions');
const catalog = require('../services/catalog');
const promos = require('../services/promotions');
const { ticketWelcome, closeConfirm, catalogEmbed, orderView } = require('../ui/ticketViews');
const { embed, row } = require('../ui/theme');
const { EPH, notice, show, fetchChannel, sendTo, logAction, rolesFor } = require('../discord/helpers');
const { refreshAdminPanel } = require('../discord/panels');
const { UserError } = require('../utils/errors');
const { money, truncate } = require('../utils/format');
const logger = require('../utils/logger');

const STAFF_FOR_TICKETS = ['ADMIN', 'MANAGER', 'ATTENDANT'];

async function openTicket(i, category) {
  await i.deferReply({ flags: EPH });
  const guild = i.guild;
  const cfg = await getConfig(guild.id);
  const limit = Math.max(1, parseInt(cfg.ticket_limits[category], 10) || 1);
  let reserved;
  try {
    reserved = await tickets.reserveTicket({ guildId: guild.id, user: i.user, category, limit });
  } catch (err) {
    if (err.existing?.channel_id && !(await fetchChannel(guild, err.existing.channel_id))) {
      // canal apagado manualmente: encerra o registro órfão e tenta novamente
      await tickets.updateTicket(err.existing.id, { status: 'closed', close_result: 'closed', close_reason: 'Canal removido manualmente', closed_at: new Date(), channel_deleted: true });
      reserved = await tickets.reserveTicket({ guildId: guild.id, user: i.user, category, limit });
    } else throw err;
  }
  const info = tickets.CATEGORY_INFO[category];
  const staffRoles = await rolesFor(guild.id, STAFF_FOR_TICKETS);
  const allow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks];
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: i.user.id, allow },
    { id: guild.members.me.id, allow: [...allow, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
    ...staffRoles.map((r) => ({ id: r, allow: [...allow, PermissionFlagsBits.ManageMessages] })),
  ];
  const parent = cfg.channels.ticketCategory ? await fetchChannel(guild, cfg.channels.ticketCategory) : null;
  let channel;
  try {
    channel = await guild.channels.create({
      name: `${info.emoji}・${info.prefix}-${String(reserved.number).padStart(4, '0')}`,
      type: ChannelType.GuildText,
      parent: parent?.type === ChannelType.GuildCategory ? parent.id : undefined,
      topic: `Ticket #${reserved.number} • ${info.label} • Cliente: ${i.user.tag} (${i.user.id})`,
      permissionOverwrites: overwrites,
    });
  } catch (err) {
    await tickets.cancelReservation(reserved.id);
    logger.error('Falha ao criar canal do ticket', err);
    throw new UserError('Não foi possível criar o canal do atendimento. Verifique se o bot tem a permissão **Gerenciar canais**.');
  }
  const { ticket, order } = await tickets.activateTicket(reserved.id, channel.id);
  await channel.send({ ...ticketWelcome(ticket, cfg, order), allowedMentions: { users: [i.user.id] } });
  await i.editReply({ embeds: [embed('success').setDescription(`✅ Seu atendimento foi criado: ${channel}`)] });
  await logAction(guild, `🎫 Ticket aberto #${ticket.number}`, `**Tipo:** ${info.label}\n**Cliente:** <@${i.user.id}> (\`${i.user.id}\`)\n**Canal:** ${channel}`);
  refreshAdminPanel(guild);
}

async function loadTicketFor(i, ticketId, { staffOnly = false, capability = 'tickets.manage' } = {}) {
  const t = await tickets.getTicket(parseInt(ticketId, 10));
  if (!t || t.channel_id !== i.channelId) throw new UserError('Ticket não encontrado neste canal.');
  if (t.status !== 'open') throw new UserError('Este ticket já está encerrado.');
  const isStaff = await perms.can(i.guildId, i.member, capability);
  if (staffOnly && !isStaff) throw new UserError('🚫 Ação disponível apenas para a equipe autorizada.');
  if (!isStaff && t.user_id !== i.user.id) throw new UserError('🚫 Você não tem acesso a este ticket.');
  return { ticket: t, isStaff };
}

function supportModal(ticket) {
  const m = new ModalBuilder().setCustomId(`tk:formsubmit:${ticket.id}`);
  if (ticket.category === 'support') {
    m.setTitle('Descreva o problema').addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('order').setLabel('Número do pedido (se houver)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(30).setPlaceholder('Ex.: MLN-1001')),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('desc').setLabel('Descrição do problema').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000)),
    );
  } else {
    m.setTitle('Envie sua dúvida').addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('subject').setLabel('Assunto').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('desc').setLabel('Descreva sua dúvida').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(2000)),
    );
  }
  return m;
}

async function deleteLater(guild, ticket) {
  setTimeout(async () => {
    try {
      const ch = await fetchChannel(guild, ticket.channel_id);
      if (ch) await ch.delete(`Ticket #${ticket.number} encerrado`);
      await tickets.markChannelDeleted(ticket.id);
    } catch (err) { logger.error(`Falha ao excluir canal do ticket ${ticket.id}`, err); }
  }, env.CLOSE_DELAY_MS);
}

async function doClose(i, ticketId, approved, reason) {
  const { ticket, isStaff } = await loadTicketFor(i, ticketId);
  if (approved) await perms.assertCan(i.guildId, i.member, 'payment.approve');
  if (!isStaff) {
    const order = await orders.getOrderByTicket(ticket.id);
    if (order?.status === 'payment_reported') throw new UserError('Seu pagamento está em verificação. A equipe encerrará o atendimento após a conferência.');
  }
  const res = await tickets.finalizeTicket(ticket.id, { approved, actorId: i.user.id, reason });
  const t = res.ticket;
  const ch = i.channel;
  const desc = approved
    ? `✅ **Pagamento aprovado** por <@${i.user.id}>.\nPedido \`${res.order.code}\` — **${money(res.order.total_cents)}**.\n\nObrigado por comprar com a MLN Store! Este canal será excluído em 5 segundos.`
    : `🔒 Atendimento encerrado por <@${i.user.id}>${reason ? `\n**Motivo:** ${truncate(reason, 500)}` : ''}.\nEste canal será excluído em 5 segundos.`;
  await ch.send({ embeds: [embed(approved ? 'success' : 'danger').setDescription(desc)] }).catch(() => {});
  if (approved) {
    const cfg = await getConfig(i.guildId);
    const items = await orders.getItems(res.order.id);
    await sendTo(i.guild, 'sales', { embeds: [embed('success').setTitle(`💰 Venda aprovada — ${res.order.code}`)
      .addFields({ name: 'Cliente', value: `<@${t.user_id}>`, inline: true }, { name: 'Valor', value: money(res.order.total_cents), inline: true },
        { name: 'Aprovado por', value: `<@${i.user.id}>`, inline: true },
        { name: 'Itens', value: truncate(items.map((x) => `• ${x.name}${x.quantity > 1 ? ` × ${x.quantity}` : ''} — ${money(x.unit_price_cents * x.quantity)}`).join('\n'), 1024) })] });
    const customerRoles = await rolesFor(i.guildId, ['CUSTOMER']);
    if (customerRoles.length) {
      const m = await i.guild.members.fetch(t.user_id).catch(() => null);
      if (m) await m.roles.add(customerRoles, `Compra aprovada ${res.order.code}`).catch((e) => logger.warn(`Cargo de cliente: ${e.message}`));
    }
    void cfg;
  }
  await logAction(i.guild, `🔒 Ticket #${t.number} encerrado`,
    `**Resultado:** ${{ approved: '✅ Pagamento aprovado', not_approved: '❌ Pagamento não aprovado', closed: 'Encerrado' }[t.close_result]}\n**Responsável:** <@${i.user.id}>\n**Cliente:** <@${t.user_id}>${res.order ? `\n**Pedido:** \`${res.order.code}\` (${money(res.order.total_cents)})` : ''}${reason ? `\n**Motivo:** ${truncate(reason, 500)}` : ''}`,
    approved ? 'success' : 'danger');
  deleteLater(i.guild, t);
  refreshAdminPanel(i.guild);
}

async function handle(i, parts) {
  const [, action, a, b] = parts;
  switch (action) {
    case 'form': {
      const { ticket } = await loadTicketFor(i, a);
      return i.showModal(supportModal(ticket));
    }
    case 'formsubmit': {
      const { ticket } = await loadTicketFor(i, a);
      const desc = i.fields.getTextInputValue('desc');
      const fields = ticket.category === 'support'
        ? { related_order: i.fields.getTextInputValue('order') || null, description: desc, subject: 'Suporte' }
        : { subject: i.fields.getTextInputValue('subject'), description: desc };
      await tickets.updateTicket(ticket.id, fields);
      let orderInfo = '';
      if (fields.related_order) {
        const o = await orders.getOrderByCode(fields.related_order);
        orderInfo = o && o.user_id === ticket.user_id ? `\n**Pedido:** \`${o.code}\` — ${orders.STATUS_LABELS[o.status]}` : `\n**Pedido informado:** \`${truncate(fields.related_order, 30)}\` (não localizado para este cliente)`;
      }
      const roles = await rolesFor(i.guildId, STAFF_FOR_TICKETS);
      await i.reply({
        content: roles.length ? roles.map((r) => `<@&${r}>`).join(' ') : undefined,
        allowedMentions: { roles },
        embeds: [embed('accent').setTitle(ticket.category === 'support' ? '🧰 Solicitação de suporte' : `💬 ${truncate(fields.subject, 200)}`)
          .setDescription(`${truncate(desc, 3500)}${orderInfo}\n\n_Você pode enviar imagens e documentos neste canal. A equipe foi notificada._`)],
      });
      return;
    }
    case 'claim': {
      const { ticket } = await loadTicketFor(i, a, { staffOnly: true });
      await tickets.claim(ticket.id, i.user.id);
      return i.reply({ embeds: [embed('accent').setDescription(`🙋 <@${i.user.id}> assumiu este atendimento.`)] });
    }
    case 'add': {
      await loadTicketFor(i, a, { staffOnly: true });
      return show(i, { embeds: [embed('accent').setDescription('Selecione o membro que terá acesso a este ticket.')],
        components: [row(new UserSelectMenuBuilder().setCustomId(`tk:addsel:${a}`).setPlaceholder('Selecionar membro').setMinValues(1).setMaxValues(1))] });
    }
    case 'addsel': {
      const { ticket } = await loadTicketFor(i, a, { staffOnly: true });
      const userId = i.values[0];
      await i.channel.permissionOverwrites.edit(userId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true });
      await tickets.addMember(ticket.id, userId, i.user.id);
      await i.update({ embeds: [embed('success').setDescription(`✅ <@${userId}> foi adicionado ao ticket.`)], components: [] });
      return i.channel.send({ embeds: [embed('accent').setDescription(`➕ <@${userId}> foi adicionado por <@${i.user.id}>.`)] });
    }
    case 'close': {
      const { ticket, isStaff } = await loadTicketFor(i, a);
      const canApprove = await perms.can(i.guildId, i.member, 'payment.approve');
      return show(i, closeConfirm(ticket, { staff: isStaff && canApprove }));
    }
    case 'approve': {
      await i.deferUpdate();
      await doClose(i, a, true, null);
      return i.editReply({ embeds: [embed('success').setDescription('✅ Pagamento aprovado e venda registrada. O canal será excluído em 5 segundos.')], components: [] });
    }
    case 'deny': {
      await loadTicketFor(i, a);
      return i.showModal(new ModalBuilder().setCustomId(`tk:denysubmit:${a}`).setTitle('Fechar atendimento').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('Motivo (opcional)').setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(500))));
    }
    case 'denysubmit': {
      await i.deferUpdate();
      await doClose(i, a, false, i.fields.getTextInputValue('reason') || null);
      return i.editReply({ embeds: [embed('danger').setDescription('🔒 Atendimento encerrado. O canal será excluído em 5 segundos.')], components: [] });
    }
    default: throw new UserError('Ação desconhecida.');
  }
  void b;
}

async function handlePublic(i, parts) {
  const [, action, a] = parts;
  if (action === 'open') {
    if (!tickets.CATEGORY_INFO[a]) throw new UserError('Opção inválida.');
    return openTicket(i, a);
  }
  if (action === 'catalog') {
    const [products, promotions] = await Promise.all([catalog.listProducts(), promos.listAvailablePromotions()]);
    return i.reply({ embeds: [catalogEmbed(products, promotions)], flags: EPH });
  }
  throw new UserError('Ação desconhecida.');
}

/** Ao iniciar: exclui canais de tickets que foram encerrados mas não apagados (ex.: queda do bot). */
async function recoverClosures(client) {
  for (const t of await tickets.pendingChannelDeletions()) {
    const guild = client.guilds.cache.get(t.guild_id);
    if (!guild) continue;
    const ch = await fetchChannel(guild, t.channel_id);
    if (ch) await ch.delete('Recuperação: ticket encerrado antes da reinicialização').catch((e) => logger.warn(e.message));
    await tickets.markChannelDeleted(t.id);
  }
}

module.exports = { handle, handlePublic, recoverClosures, openTicket, loadTicketFor, orderView, notice };
