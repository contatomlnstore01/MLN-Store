const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const { getConfig } = require('../services/config');
const tickets = require('../services/tickets');
const orders = require('../services/orders');
const catalog = require('../services/catalog');
const promos = require('../services/promotions');
const perms = require('../services/permissions');
const { orderView } = require('../ui/ticketViews');
const { embed, row, select, btn } = require('../ui/theme');
const { EPH, show, sendTo, rolesFor, fetchChannel } = require('../discord/helpers');
const { refreshAdminPanel } = require('../discord/panels');
const { UserError } = require('../utils/errors');
const { money, truncate, parseMoney } = require('../utils/format');

/** Garante que o pedido pertence ao ticket deste canal e que o usuário tem acesso. */
async function access(i, orderId, { staffCap = null } = {}) {
  const order = await orders.getOrder(parseInt(orderId, 10));
  if (!order) throw new UserError('Pedido não encontrado.');
  const ticket = await tickets.getTicket(order.ticket_id);
  if (!ticket || ticket.channel_id !== i.channelId) throw new UserError('Este pedido não pertence a este atendimento.');
  if (ticket.status !== 'open') throw new UserError('Este atendimento já foi encerrado.');
  const isStaff = await perms.can(i.guildId, i.member, 'tickets.manage');
  if (staffCap) await perms.assertCan(i.guildId, i.member, staffCap);
  else if (!isStaff && ticket.user_id !== i.user.id) throw new UserError('🚫 Somente o cliente deste ticket e a equipe podem alterar o carrinho.');
  return { order, ticket, isStaff };
}

async function viewFor(i, ticket, order) {
  const fresh = await orders.getOrder(order.id);
  const items = await orders.getItems(order.id);
  const member = await i.guild.members.fetch(ticket.user_id).catch(() => null);
  return orderView(ticket, fresh, items, member ? `${member.displayName} (@${member.user.username})` : `<@${ticket.user_id}>`);
}

/** Atualiza (ou cria) a mensagem fixa do carrinho no canal do ticket. */
async function refreshCartMessage(i, ticket, order) {
  const view = await viewFor(i, ticket, order);
  const ch = await fetchChannel(i.guild, ticket.channel_id);
  if (!ch) return null;
  let msg = ticket.cart_message_id ? await ch.messages.fetch(ticket.cart_message_id).catch(() => null) : null;
  if (msg) await msg.edit(view);
  else {
    msg = await ch.send(view);
    await tickets.updateTicket(ticket.id, { cart_message_id: msg.id });
  }
  return msg;
}

const ok = (i, text) => show(i, { embeds: [embed('success').setDescription(text)], components: [] });

function productModal(orderId, p, optionIndex) {
  const fields = (Array.isArray(p.form_fields) ? p.form_fields : []).slice(0, p.allow_quantity ? 4 : 5);
  if (!fields.length && !p.allow_quantity) return null;
  const m = new ModalBuilder().setCustomId(`cart:form:${orderId}:${p.id}:${optionIndex ?? 'x'}`).setTitle(truncate(p.name, 45));
  if (p.allow_quantity) {
    m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('qty').setLabel(`Quantidade (1 a ${p.max_quantity})`).setStyle(TextInputStyle.Short).setValue('1').setRequired(true).setMaxLength(3)));
  }
  for (const f of fields) {
    m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(`f_${f.id}`.slice(0, 100)).setLabel(truncate(f.label, 45))
      .setStyle(f.style === 'paragraph' ? TextInputStyle.Paragraph : TextInputStyle.Short).setRequired(!!f.required).setMaxLength(f.style === 'paragraph' ? 1000 : 200)));
  }
  return m;
}

async function addAndRefresh(i, ticket, order, fn, msg) {
  await fn();
  await refreshCartMessage(i, ticket, order);
  return ok(i, msg);
}

async function handle(i, parts) {
  const [, action, a, b, c] = parts;

  if (action === 'open') {
    const t = await tickets.getTicket(parseInt(a, 10));
    if (!t || t.channel_id !== i.channelId || t.status !== 'open') throw new UserError('Ticket inválido.');
    const isStaff = await perms.can(i.guildId, i.member, 'tickets.manage');
    if (!isStaff && t.user_id !== i.user.id) throw new UserError('🚫 Somente o cliente deste ticket pode montar o carrinho.');
    const order = await orders.getOrderByTicket(t.id);
    if (!order) throw new UserError('Pedido não encontrado para este ticket.');
    await i.deferReply({ flags: EPH });
    const msg = await refreshCartMessage(i, t, order);
    return i.editReply({ embeds: [embed('accent').setDescription(`🛒 Seu carrinho está aqui: ${msg.url}`)] });
  }

  const { order, ticket } = await access(i, a, { staffCap: ['quote', 'quotesel', 'quoteform'].includes(action) ? 'quote.set' : null });

  switch (action) {
    case 'cat': {
      const cat = i.values[0];
      if (cat === 'packages') {
        const list = await promos.listAvailablePromotions();
        if (!list.length) return show(i, { embeds: [embed('accent').setDescription('🔥 Nenhum pacote promocional disponível no momento.')], components: [] });
        return show(i, {
          embeds: [embed('accent').setTitle('🔥 Pacotes promocionais').setDescription(list.map((p) => `**${p.name}** — ${money(p.price_cents)}\n${truncate(p.description, 150)}\n_Inclui: ${p.items.map((x) => `${x.name}${x.quantity > 1 ? ` × ${x.quantity}` : ''}`).join(', ')}_`).join('\n\n').slice(0, 4000))],
          components: [row(select(`cart:promo:${order.id}`, 'Escolha um pacote', list.map((p) => ({ label: p.name, value: p.id, description: money(p.price_cents) }))))],
        });
      }
      const list = await catalog.listProducts({ category: cat });
      if (!list.length) return show(i, { embeds: [embed('accent').setDescription('Nenhum serviço disponível nesta categoria no momento.')], components: [] });
      return show(i, {
        embeds: [embed('accent').setTitle(`${catalog.CATEGORIES.find((x) => x.id === cat)?.emoji || ''} ${catalog.categoryLabel(cat)}`)
          .setDescription(list.map((p) => `**${p.name}** — ${p.requires_quote ? 'Sob orçamento' : p.options?.length ? `a partir de ${money(Math.min(...p.options.map((o) => o.price_cents)))}` : money(p.price_cents)}\n${truncate(p.description, 200)}`).join('\n\n').slice(0, 4000))],
        components: [row(select(`cart:prod:${order.id}`, 'Escolha o serviço', list.map((p) => ({
          label: p.name, value: p.id, description: p.requires_quote ? 'Sob orçamento' : p.options?.length ? 'Várias opções' : money(p.price_cents) }))))],
      });
    }
    case 'promo': {
      const pid = parseInt(i.values[0], 10);
      return addAndRefresh(i, ticket, order, () => orders.addPromotion(order.id, pid), '✅ Pacote adicionado ao carrinho!');
    }
    case 'prod': case 'opt': {
      const pid = parseInt(action === 'prod' ? i.values[0] : b, 10);
      const p = await catalog.getProduct(pid);
      if (!p || !p.active) throw new UserError('Serviço indisponível.');
      const opts = Array.isArray(p.options) ? p.options : [];
      let optIdx = null;
      if (opts.length) {
        if (action === 'prod') {
          return show(i, { embeds: [embed('accent').setTitle(p.name).setDescription('Selecione a opção desejada:')],
            components: [row(select(`cart:opt:${order.id}:${p.id}`, 'Opção', opts.map((o, idx) => ({ label: o.label, value: idx, description: money(o.price_cents) }))))] });
        }
        optIdx = parseInt(i.values[0], 10);
        if (!opts[optIdx]) throw new UserError('Opção inválida.');
      }
      const modal = productModal(order.id, p, optIdx);
      if (modal) {
        if (order.status !== 'cart') throw new UserError('O pedido está em pagamento. Clique em **Voltar ao carrinho** para alterá-lo.');
        return i.showModal(modal);
      }
      return addAndRefresh(i, ticket, order, () => orders.addProduct(order.id, p.id, { optionIndex: optIdx }), `✅ **${p.name}** adicionado ao carrinho!`);
    }
    case 'form': {
      const p = await catalog.getProduct(parseInt(b, 10));
      if (!p) throw new UserError('Serviço indisponível.');
      const optIdx = c === 'x' ? null : parseInt(c, 10);
      const details = {};
      for (const f of (p.form_fields || [])) {
        try { details[f.label] = i.fields.getTextInputValue(`f_${f.id}`.slice(0, 100)); } catch { /* campo ausente */ }
      }
      const qty = p.allow_quantity ? parseInt(i.fields.getTextInputValue('qty'), 10) : 1;
      return addAndRefresh(i, ticket, order, () => orders.addProduct(order.id, p.id, { optionIndex: optIdx, quantity: qty, details }), `✅ **${p.name}** adicionado ao carrinho!`);
    }
    case 'remove': case 'qty': case 'quote': {
      const items = await orders.getItems(order.id);
      const list = action === 'quote' ? items.filter((x) => x.requires_quote) : items;
      if (!list.length) throw new UserError(action === 'quote' ? 'Não há itens sob orçamento neste pedido.' : 'O carrinho está vazio.');
      const target = { remove: 'rmsel', qty: 'qtysel', quote: 'quotesel' }[action];
      const title = { remove: 'Qual item deseja remover?', qty: 'Alterar a quantidade de qual item?', quote: 'Definir o valor de qual item?' }[action];
      return show(i, { embeds: [embed('accent').setDescription(title)],
        components: [row(select(`cart:${target}:${order.id}`, 'Selecione o item', list.map((x, idx) => ({
          label: `${idx + 1}. ${x.name}`, value: x.id, description: `${x.option_label ? `${x.option_label} • ` : ''}Qtd: ${x.quantity} • ${money(x.unit_price_cents)}` }))))] });
    }
    case 'rmsel':
      return addAndRefresh(i, ticket, order, () => orders.removeItem(order.id, parseInt(i.values[0], 10)), '🗑️ Item removido.');
    case 'qtysel':
      return i.showModal(new ModalBuilder().setCustomId(`cart:qtyform:${order.id}:${parseInt(i.values[0], 10)}`).setTitle('Alterar quantidade').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('qty').setLabel('Nova quantidade').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(3))));
    case 'qtyform':
      return addAndRefresh(i, ticket, order, () => orders.setQuantity(order.id, parseInt(b, 10), i.fields.getTextInputValue('qty')), '🔢 Quantidade atualizada.');
    case 'quotesel':
      return i.showModal(new ModalBuilder().setCustomId(`cart:quoteform:${order.id}:${parseInt(i.values[0], 10)}`).setTitle('Definir orçamento').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('price').setLabel('Valor do item (R$)').setStyle(TextInputStyle.Short).setPlaceholder('Ex.: 2.500,00').setRequired(true).setMaxLength(15))));
    case 'quoteform': {
      const cents = parseMoney(i.fields.getTextInputValue('price'));
      if (cents === null) throw new UserError('Valor inválido. Exemplo: 2.500,00');
      await orders.setQuotePrice(order.id, parseInt(b, 10), cents, i.user.id, i.guildId);
      await refreshCartMessage(i, ticket, order);
      await i.channel.send({ content: `<@${ticket.user_id}>`, embeds: [embed('accent').setDescription(`💼 O orçamento de um item foi definido pela equipe: **${money(cents)}**. Confira o carrinho atualizado.`)] });
      return ok(i, '✅ Orçamento definido.');
    }
    case 'coupon':
      return i.showModal(new ModalBuilder().setCustomId(`cart:couponform:${order.id}`).setTitle('Cupom de desconto').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('code').setLabel('Código do cupom (vazio para remover)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(30))));
    case 'couponform': {
      const code = i.fields.getTextInputValue('code').trim();
      if (!code) return addAndRefresh(i, ticket, order, () => orders.removeCoupon(order.id), 'Cupom removido.');
      return addAndRefresh(i, ticket, order, () => orders.applyCoupon(order.id, code), `🏷️ Cupom \`${code.toUpperCase()}\` aplicado!`);
    }
    case 'clear':
      return show(i, { embeds: [embed('danger').setDescription('Tem certeza que deseja **esvaziar** o carrinho?')],
        components: [row(btn(`cart:clearok:${order.id}`, 'Sim, limpar', 'danger', '🗑️'))] });
    case 'clearok':
      return addAndRefresh(i, ticket, order, () => orders.clearCart(order.id), '🗑️ Carrinho esvaziado.');
    case 'checkout': {
      const cfg = await getConfig(i.guildId);
      await orders.checkout(order.id, cfg.pix_key);
      return i.update(await viewFor(i, ticket, order));
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

async function handlePay(i, parts) {
  const [, action, a] = parts;
  const { order, ticket } = await access(i, a);
  switch (action) {
    case 'copy': {
      const key = order.pix_key || (await getConfig(i.guildId)).pix_key;
      return i.reply({ content: key, embeds: [embed('accent').setTitle('📋 Chave Pix').setDescription(`\`\`\`${key}\`\`\`\nToque e segure (celular) ou selecione (computador) para copiar.\n**Valor:** ${money(order.total_cents)}`)], flags: EPH });
    }
    case 'back': {
      await orders.backToCart(order.id);
      return i.update(await viewFor(i, ticket, order));
    }
    case 'paid': {
      if (ticket.user_id !== i.user.id && !(await perms.can(i.guildId, i.member, 'tickets.manage'))) throw new UserError('Somente o cliente pode informar o pagamento.');
      const { order: o, changed } = await orders.reportPayment(order.id, i.user.id);
      await i.update(await viewFor(i, ticket, o));
      if (!changed) return null;
      await i.channel.send({ embeds: [embed('accent').setTitle('⏳ Pagamento informado').setDescription('Recebemos sua confirmação! Nossa equipe irá **verificar o pagamento** e, após a conferência, o pedido será aprovado.\n\nSe quiser, envie o comprovante aqui no canal (ele será analisado pela equipe, não é aprovação automática).')] });
      const roles = await rolesFor(i.guildId, ['ADMIN', 'MANAGER']);
      await sendTo(i.guild, 'orders', {
        content: roles.length ? roles.map((r) => `<@&${r}>`).join(' ') : undefined, pingRoles: roles,
        embeds: [embed('accent').setTitle(`💳 Pagamento informado — ${o.code}`).addFields(
          { name: 'Cliente', value: `<@${ticket.user_id}>`, inline: true }, { name: 'Valor', value: money(o.total_cents), inline: true },
          { name: 'Ticket', value: `<#${ticket.channel_id}>`, inline: true },
          { name: 'Ação necessária', value: 'Confira o recebimento do Pix e feche o ticket com **pagamento aprovado** ou **não aprovado**.' })],
      });
      refreshAdminPanel(i.guild);
      return null;
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, handlePay, refreshCartMessage };
