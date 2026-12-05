const { embed, btn, row, select, linkBtn } = require('./theme');
const { money, truncate, dateTime } = require('../utils/format');
const { CATEGORIES, categoryLabel } = require('../services/catalog');
const { STATUS_LABELS } = require('../services/orders');
const { CATEGORY_INFO } = require('../services/tickets');

function publicPanel() {
  const e = embed('accent')
    .setTitle('📞 Central de Atendimento — MLN Store')
    .setDescription('Escolha abaixo o tipo de atendimento. Um canal **privado** será criado só para você e nossa equipe.\n​')
    .addFields(
      { name: '🛍️ Serviços', value: 'Conheça nossos serviços, escolha o que deseja contratar, monte seu carrinho e solicite um orçamento.' },
      { name: '🧰 Suporte', value: 'Já é cliente? Precisa de ajuda com algum pedido ou serviço contratado?' },
      { name: '💬 Ajuda', value: 'Tem alguma dúvida ou precisa de informações sobre a MLN Store? Estamos aqui para ajudar.' },
    );
  return {
    embeds: [e],
    components: [row(
      btn('pub:open:services', 'Serviços', 'primary', '🛍️'),
      btn('pub:open:support', 'Suporte', 'secondary', '🧰'),
      btn('pub:open:help', 'Ajuda', 'secondary', '💬'),
    )],
  };
}

function ticketWelcome(ticket, cfg, order) {
  const info = CATEGORY_INFO[ticket.category];
  const num = String(ticket.number).padStart(4, '0');
  const staffRow = row(btn(`tk:claim:${ticket.id}`, 'Assumir', 'secondary', '🙋'), btn(`tk:add:${ticket.id}`, 'Adicionar membro', 'secondary', '➕'));
  if (ticket.category === 'services') {
    return {
      content: `<@${ticket.user_id}>`,
      embeds: [embed('accent').setTitle('🛍️ Atendimento Comercial — MLN Store').setDescription(cfg.messages.welcomeServices)
        .addFields({ name: 'Ticket', value: `#${num}`, inline: true }, { name: 'Pedido', value: order ? `\`${order.code}\`` : '—', inline: true }, { name: 'Tipo', value: 'Comercial', inline: true })],
      components: [row(btn(`cart:open:${ticket.id}`, 'Montar carrinho', 'primary', '🛒'), btn(`tk:close:${ticket.id}`, 'Fechar ticket', 'danger', '🔒')), staffRow],
    };
  }
  const isSupport = ticket.category === 'support';
  return {
    content: `<@${ticket.user_id}>`,
    embeds: [embed('accent').setTitle(`${info.emoji} ${isSupport ? 'Suporte' : 'Ajuda'} — MLN Store`)
      .setDescription(isSupport ? cfg.messages.welcomeSupport : cfg.messages.welcomeHelp)
      .addFields({ name: 'Ticket', value: `#${num}`, inline: true }, { name: 'Tipo', value: info.label, inline: true })],
    components: [row(btn(`tk:form:${ticket.id}`, isSupport ? 'Descrever problema' : 'Enviar dúvida', 'primary', '📝'), btn(`tk:close:${ticket.id}`, 'Fechar ticket', 'danger', '🔒')), staffRow],
  };
}

function itemLine(it, i) {
  const qty = it.quantity > 1 ? ` × ${it.quantity}` : '';
  const opt = it.option_label ? ` — _${it.option_label}_` : '';
  const price = it.unit_price_cents === null ? '**Sob orçamento**' : money(it.unit_price_cents * it.quantity);
  const tag = it.promotion_id ? '🔥 ' : '';
  return `\`${i + 1}.\` ${tag}**${truncate(it.name, 60)}**${opt}${qty} — ${price}`;
}

function totalsFields(order, items) {
  const pendingQuote = items.some((i) => i.unit_price_cents === null);
  return [
    { name: 'Subtotal', value: money(order.subtotal_cents), inline: true },
    { name: 'Descontos', value: order.discount_cents ? `- ${money(order.discount_cents)}${order.coupon_code ? ` (\`${order.coupon_code}\`)` : ''}` : '—', inline: true },
    { name: 'Total', value: `**${money(order.total_cents)}**${pendingQuote ? '\n+ itens sob orçamento' : ''}`, inline: true },
  ];
}

function cartView(ticket, order, items) {
  const e = embed('accent').setTitle(`🛒 Carrinho — Pedido ${order.code}`)
    .setDescription(items.length ? items.map(itemLine).join('\n') : '_Seu carrinho está vazio. Selecione uma categoria abaixo para adicionar serviços._')
    .addFields(...totalsFields(order, items), { name: 'Status', value: STATUS_LABELS[order.status] });
  const o = order.id;
  const empty = !items.length;
  return {
    embeds: [e],
    components: [
      row(select(`cart:cat:${o}`, '➕ Adicionar: escolha uma categoria', CATEGORIES.map((c) => ({ label: c.label, value: c.id, emoji: c.emoji })))),
      row(btn(`cart:remove:${o}`, 'Remover item', 'secondary', '➖', empty), btn(`cart:qty:${o}`, 'Quantidade', 'secondary', '🔢', empty),
        btn(`cart:coupon:${o}`, 'Cupom', 'secondary', '🏷️'), btn(`cart:clear:${o}`, 'Limpar', 'danger', '🗑️', empty)),
      row(btn(`cart:checkout:${o}`, 'Conferir e pagar', 'success', '✅', empty), btn(`cart:quote:${o}`, 'Definir orçamento (equipe)', 'secondary', '💼'),
        btn(`tk:close:${ticket.id}`, 'Fechar ticket', 'danger', '🔒')),
    ],
  };
}

function checkoutView(ticket, order, items, customerName) {
  const products = items.filter((i) => i.kind === 'product');
  const services = items.filter((i) => i.kind !== 'product');
  const e = embed('accent').setTitle(`💳 Resumo do pedido ${order.code}`)
    .addFields(
      { name: '👤 Cliente', value: truncate(customerName, 100), inline: true },
      { name: '🧾 Pedido', value: `\`${order.code}\``, inline: true },
      { name: '📦 Itens', value: String(items.reduce((s, i) => s + i.quantity, 0)), inline: true },
    );
  if (products.length) e.addFields({ name: 'Produtos', value: truncate(products.map(itemLine).join('\n'), 1024) });
  if (services.length) e.addFields({ name: 'Serviços e pacotes', value: truncate(services.map(itemLine).join('\n'), 1024) });
  e.addFields(...totalsFields(order, items), { name: '🔑 Chave Pix (e-mail)', value: `\`\`\`${order.pix_key}\`\`\`` },
    { name: 'Como pagar', value: `Pague **${money(order.total_cents)}** via Pix para a chave acima.\nApós o pagamento, clique em **Já paguei**. O pagamento será **verificado manualmente** pela equipe.` });
  const o = order.id;
  const reported = order.status === 'payment_reported';
  if (reported) e.addFields({ name: 'Status', value: `⏳ Pagamento informado em ${dateTime(order.payment_reported_at)}. Aguardando verificação da equipe.` });
  return {
    embeds: [e],
    components: [row(
      btn(`pay:copy:${o}`, 'Copiar chave Pix', 'primary', '📋'),
      btn(`pay:paid:${o}`, reported ? 'Pagamento informado' : 'Já paguei', 'success', '✅', reported),
      btn(`pay:back:${o}`, 'Voltar ao carrinho', 'secondary', '↩️', reported),
    ), row(btn(`tk:close:${ticket.id}`, 'Fechar ticket', 'danger', '🔒'))],
  };
}

function orderView(ticket, order, items, customerName) {
  if (order.status === 'cart') return cartView(ticket, order, items);
  if (['awaiting_payment', 'payment_reported'].includes(order.status)) return checkoutView(ticket, order, items, customerName);
  return { embeds: [embed(order.status === 'approved' ? 'success' : 'danger').setTitle(`Pedido ${order.code}`).setDescription(STATUS_LABELS[order.status])], components: [] };
}

function catalogEmbed(products, promotions) {
  const e = embed('accent').setTitle('📚 Catálogo — MLN Store').setDescription('Para contratar, abra um atendimento de **Serviços** no canal de atendimento.');
  for (const c of CATEGORIES) {
    if (c.id === 'packages') {
      if (promotions.length) e.addFields({ name: `${c.emoji} ${c.label}`, value: truncate(promotions.map((p) => `• **${p.name}** — ${money(p.price_cents)}`).join('\n'), 1024) });
      continue;
    }
    const list = products.filter((p) => p.category === c.id);
    if (list.length) e.addFields({ name: `${c.emoji} ${c.label}`, value: truncate(list.map((p) => `• **${p.name}** — ${p.requires_quote ? 'Sob orçamento' : p.options?.length ? `a partir de ${money(Math.min(...p.options.map((o) => o.price_cents)))}` : money(p.price_cents)}`).join('\n'), 1024) });
  }
  return e;
}

function closeConfirm(ticket, { staff }) {
  if (ticket.category === 'services') {
    return {
      embeds: [embed('accent').setTitle('🔒 Fechar ticket').setDescription('Como deseja encerrar este atendimento?\n\n**Aprovado:** registra o pagamento e contabiliza a venda.\n**Não aprovado:** encerra sem contabilizar receita.')],
      components: [row(
        staff ? btn(`tk:approve:${ticket.id}`, 'Sim, fechar — pagamento aprovado', 'success', '✅') : null,
        btn(`tk:deny:${ticket.id}`, 'Não, fechar — pagamento não aprovado', 'danger', '🔒'),
      )],
    };
  }
  return {
    embeds: [embed('accent').setTitle('🔒 Fechar ticket').setDescription('Confirma o encerramento deste atendimento? O canal será excluído em 5 segundos.')],
    components: [row(btn(`tk:deny:${ticket.id}`, 'Confirmar fechamento', 'danger', '🔒'))],
  };
}

module.exports = { publicPanel, ticketWelcome, cartView, checkoutView, orderView, catalogEmbed, closeConfirm, itemLine, categoryLabel, linkBtn };
