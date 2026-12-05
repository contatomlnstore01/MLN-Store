const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, AttachmentBuilder } = require('discord.js');
const sales = require('../services/sales');
const charts = require('../services/charts');
const catalog = require('../services/catalog');
const perms = require('../services/permissions');
const { embed, btn, row, select, backRow } = require('../ui/theme');
const { show } = require('../discord/helpers');
const { UserError } = require('../utils/errors');
const { money, truncate, dateTime, dateOnly, parseDateBR, parseMoney } = require('../utils/format');

function periodFromToken(tok) {
  const m = String(tok).match(/^c(\d+)_(\d+)$/);
  if (m) return { ...sales.resolvePeriod('custom', { from: new Date(+m[1] * 1000), to: new Date(+m[2] * 1000) }), token: tok, label: `${dateOnly(new Date(+m[1] * 1000))} a ${dateOnly(new Date(+m[2] * 1000))}` };
  const p = sales.resolvePeriod(sales.PERIODS[tok] && tok !== 'custom' ? tok : 'today');
  return { ...p, token: p.key };
}

const rank = (list) => list.length ? list.map((x, n) => `\`${n + 1}.\` ${truncate(x.name, 40)} — ${x.qty} un. • ${money(x.gross)}`).join('\n') : '_Sem dados no período._';

async function salesView(i, tok) {
  const period = periodFromToken(tok);
  const [s, topProducts, topServices, topPromos] = await Promise.all([
    sales.summary(period), sales.topItems(period, { kind: 'products' }), sales.topItems(period, { kind: 'services' }), sales.topItems(period, { kind: 'promotions' }),
  ]);
  const e = embed('accent').setTitle(`💰 Vendas — ${period.label}`).addFields(
    { name: 'Faturamento pago', value: `**${money(s.revenue)}**`, inline: true },
    { name: 'Ticket médio', value: money(s.avgTicket), inline: true },
    { name: 'Clientes atendidos', value: String(s.customers), inline: true },
    { name: 'Pedidos', value: String(s.totalOrders), inline: true },
    { name: '✅ Aprovados', value: String(s.approved), inline: true },
    { name: '⏳ Pendentes', value: String(s.pending), inline: true },
    { name: '❌ Cancelados', value: String(s.cancelled), inline: true },
    { name: '🛒 Carrinhos abertos', value: String(s.carts), inline: true },
    { name: '​', value: '​', inline: true },
    { name: '🏆 Serviços mais vendidos', value: rank(topServices) },
    { name: '📦 Produtos mais vendidos', value: rank(topProducts) },
    { name: '🔥 Promoções mais utilizadas', value: rank(topPromos) },
  ).setDescription('_Faturamento considera somente pagamentos aprovados. Pedidos pendentes não entram no faturamento._');
  const t = period.token;
  return {
    embeds: [e],
    components: [
      row(select('sales:period', '📅 Período', Object.entries(sales.PERIODS).map(([k, l]) => ({ label: l, value: k, default: k === period.key && !t.startsWith('c') })))),
      row(select(`sales:chart:${t}`, '📊 Ver gráfico', [
        { label: 'Evolução do faturamento', value: 'revenue', emoji: '📈' }, { label: 'Vendas por dia', value: 'day', emoji: '📅' },
        { label: 'Vendas por semana', value: 'week', emoji: '🗓️' }, { label: 'Vendas por mês', value: 'month', emoji: '📆' },
        { label: 'Distribuição por produto/serviço', value: 'product', emoji: '🍩' }, { label: 'Distribuição por categoria de serviço', value: 'category', emoji: '🧩' }])),
      row(btn('sales:hist:0', 'Histórico de vendas', 'secondary', '📜'), btn('sales:pending', 'Pedidos pendentes', 'secondary', '⏳'),
        btn('catalog:list', 'Catálogo', 'secondary', '📚'), btn(`sales:view:${t}`, 'Atualizar', 'secondary', '🔄')),
      backRow(),
    ],
  };
}

async function chartView(period, type) {
  let png, title;
  if (type === 'revenue') { title = `Evolução do faturamento — ${period.label}`; png = await charts.lineRevenue(await sales.series(period, 'day'), title, 'day'); }
  else if (['day', 'week', 'month'].includes(type)) {
    title = `Vendas por ${{ day: 'dia', week: 'semana', month: 'mês' }[type]} — ${period.label}`;
    png = await charts.barCount(await sales.series(period, type), title, type);
  } else if (type === 'product') {
    title = `Distribuição por produto/serviço — ${period.label}`;
    png = await charts.doughnut((await sales.topItems(period, { limit: 8 })).map((x) => ({ label: x.name, value: x.gross / 100 })), title);
  } else if (type === 'category') {
    title = `Distribuição por categoria — ${period.label}`;
    png = await charts.doughnut((await sales.byCategory(period)).map((x) => ({ ...x, value: x.value / 100 })), title);
  } else throw new UserError('Gráfico inválido.');
  const file = new AttachmentBuilder(png, { name: 'grafico.png' });
  return {
    embeds: [embed('accent').setTitle(`📊 ${title}`).setImage('attachment://grafico.png')],
    files: [file],
    components: [row(btn(`sales:view:${period.token}`, 'Voltar às vendas', 'secondary', '↩️'))],
  };
}

async function historyView(page) {
  const size = 8;
  const { rows, total } = await sales.history({ limit: size, offset: page * size });
  const pages = Math.max(1, Math.ceil(total / size));
  const e = embed('accent').setTitle(`📜 Histórico de vendas (${total})`).setDescription(rows.length ? rows.map((s) =>
    `**${s.code}** • ${money(s.amount_cents)} • ${dateTime(s.approved_at)}\nCliente: <@${s.user_id}> • Aprovado por <@${s.approved_by}>\n_${truncate(s.items_snapshot.map((x) => `${x.name}${x.quantity > 1 ? ` × ${x.quantity}` : ''}`).join(', '), 180)}_`).join('\n\n') : '_Nenhuma venda aprovada ainda._')
    .setFooter({ text: `Página ${page + 1} de ${pages} • MLN Assistant` });
  return {
    embeds: [e],
    components: [row(btn(`sales:hist:${page - 1}`, 'Anterior', 'secondary', '◀️', page <= 0), btn(`sales:hist:${page + 1}`, 'Próxima', 'secondary', '▶️', page + 1 >= pages),
      btn('sales:view:today', 'Voltar às vendas', 'secondary', '↩️'))],
  };
}

async function pendingView() {
  const list = await sales.pendingOrders();
  return {
    embeds: [embed('accent').setTitle('⏳ Pedidos pendentes').setDescription(list.length ? list.map((o) =>
      `**${o.code}** • ${money(o.total_cents)} • ${o.status === 'payment_reported' ? '💳 pagamento informado' : 'aguardando pagamento'}\n<@${o.user_id}> • <#${o.channel_id}>`).join('\n\n') : '_Nenhum pedido pendente._')],
    components: [row(btn('sales:view:today', 'Voltar às vendas', 'secondary', '↩️'))],
  };
}

/* ---------------- Catálogo ---------------- */
async function catalogView() {
  const list = await catalog.listProducts({ includeInactive: true });
  const e = embed('accent').setTitle('📚 Catálogo de serviços').setDescription(list.map((p) =>
    `${p.active ? '🟢' : '⚫'} **${p.name}** (\`${p.slug}\`) — ${p.requires_quote ? 'Sob orçamento' : p.options?.length ? p.options.map((o) => `${o.label}: ${money(o.price_cents)}`).join(' | ') : money(p.price_cents)}\n└ ${catalog.categoryLabel(p.category)}`).join('\n').slice(0, 4000) || '_Vazio_');
  return {
    embeds: [e],
    components: [
      row(select('catalog:pick', 'Editar um serviço', list.map((p) => ({ label: p.name, value: p.id, description: `${p.active ? 'Ativo' : 'Inativo'} • ${catalog.categoryLabel(p.category)}` })))),
      row(select('catalog:newcat', '➕ Novo serviço: escolha a categoria', catalog.CATEGORIES.filter((c) => c.id !== 'packages').map((c) => ({ label: c.label, value: c.id, emoji: c.emoji })))),
      row(btn('sales:view:today', 'Voltar às vendas', 'secondary', '↩️')),
    ],
  };
}

function productModal(p, category) {
  const opts = (p?.options || []).map((o) => `${o.label} = ${(o.price_cents / 100).toFixed(2).replace('.', ',')}`).join('\n');
  const m = new ModalBuilder().setCustomId(p ? `catalog:save:${p.id}:${p.category}` : `catalog:save:new:${category}`).setTitle(p ? 'Editar serviço' : 'Novo serviço');
  const f = (id, label, style, value, req, max, ph) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max);
    if (value) t.setValue(String(value)); if (ph) t.setPlaceholder(ph);
    return new ActionRowBuilder().addComponents(t);
  };
  m.addComponents(
    f('name', 'Nome', TextInputStyle.Short, p?.name, true, 90),
    f('desc', 'Descrição', TextInputStyle.Paragraph, p?.description, false, 500),
    f('price', 'Preço (R$) — vazio = sob orçamento', TextInputStyle.Short, p && p.price_cents !== null ? (p.price_cents / 100).toFixed(2).replace('.', ',') : '', false, 15, 'Ex.: 799,90'),
    f('qty', 'Quantidade máxima (1 = sem quantidade)', TextInputStyle.Short, p ? p.max_quantity : '1', true, 3),
    f('options', 'Opções (uma por linha: Nome = valor)', TextInputStyle.Paragraph, opts, false, 1000, 'Básico = 599,90\nAvançado = 1299,90'),
  );
  return m;
}

function parseOptions(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.map((l) => {
    const [label, val] = l.split('=').map((x) => x && x.trim());
    const cents = parseMoney(val);
    if (!label || cents === null) throw new UserError(`Opção inválida: "${l}". Use "Nome = valor".`);
    return { label: label.slice(0, 80), price_cents: cents };
  }).slice(0, 25);
}

async function productView(id) {
  const p = await catalog.getProduct(id);
  if (!p) throw new UserError('Serviço não encontrado.');
  return {
    embeds: [embed('accent').setTitle(`${p.active ? '🟢' : '⚫'} ${p.name}`).setDescription(p.description || '—').addFields(
      { name: 'Categoria', value: catalog.categoryLabel(p.category), inline: true },
      { name: 'Preço', value: p.requires_quote ? 'Sob orçamento' : money(p.price_cents), inline: true },
      { name: 'Qtd. máx.', value: String(p.max_quantity), inline: true },
      { name: 'Identificador (para promoções)', value: `\`${p.slug}\`` },
      ...(p.options?.length ? [{ name: 'Opções', value: p.options.map((o) => `• ${o.label}: ${money(o.price_cents)}`).join('\n') }] : []))],
    components: [row(btn(`catalog:edit:${p.id}`, 'Editar', 'primary', '✏️'), btn(`catalog:toggle:${p.id}`, p.active ? 'Desativar' : 'Ativar', p.active ? 'danger' : 'success', p.active ? '⏸️' : '▶️'),
      btn('catalog:list', 'Voltar ao catálogo', 'secondary', '↩️'))],
  };
}

async function handle(i, parts) {
  const [ns, action, a, b] = parts;
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  if (ns === 'catalog') {
    await perms.assertCan(i.guildId, i.member, 'catalog.manage');
    switch (action) {
      case 'list': return show(i, await catalogView());
      case 'pick': return show(i, await productView(parseInt(i.values[0], 10)));
      case 'newcat': return i.showModal(productModal(null, i.values[0]));
      case 'edit': return i.showModal(productModal(await catalog.getProduct(parseInt(a, 10))));
      case 'toggle': {
        const p = await catalog.getProduct(parseInt(a, 10));
        await catalog.setProductActive(p.id, !p.active, i.user.id, i.guildId);
        return show(i, await productView(p.id));
      }
      case 'save': {
        const priceRaw = i.fields.getTextInputValue('price').trim();
        const options = parseOptions(i.fields.getTextInputValue('options'));
        const priceCents = priceRaw ? parseMoney(priceRaw) : (options[0]?.price_cents ?? null);
        if (priceRaw && priceCents === null) throw new UserError('Preço inválido. Exemplo: 799,90');
        const maxQ = parseInt(i.fields.getTextInputValue('qty'), 10);
        if (!(maxQ >= 1 && maxQ <= 100)) throw new UserError('Quantidade máxima deve estar entre 1 e 100.');
        const p = await catalog.upsertProduct({
          id: a === 'new' ? null : parseInt(a, 10), name: i.fields.getTextInputValue('name').trim(), description: i.fields.getTextInputValue('desc').trim(),
          category: b, priceCents, requiresQuote: priceCents === null, allowQuantity: maxQ > 1, maxQuantity: maxQ, actorId: i.user.id, guildId: i.guildId,
        });
        await require('../db/pool').query('UPDATE products SET options=$2 WHERE id=$1', [p.id, JSON.stringify(options)]);
        return show(i, await productView(p.id));
      }
      default: throw new UserError('Ação desconhecida.');
    }
  }
  await perms.assertCan(i.guildId, i.member, 'sales.view');
  switch (action) {
    case 'view': return show(i, await salesView(i, a));
    case 'period': {
      if (i.values[0] === 'custom') {
        return i.showModal(new ModalBuilder().setCustomId('sales:customform').setTitle('Período personalizado').addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('from').setLabel('Data inicial (dd/mm/aaaa)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(10)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('to').setLabel('Data final (dd/mm/aaaa)').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(10))));
      }
      return show(i, await salesView(i, i.values[0]));
    }
    case 'customform': {
      const from = parseDateBR(i.fields.getTextInputValue('from'));
      const to = parseDateBR(i.fields.getTextInputValue('to'), true);
      if (!from || !to || to <= from) throw new UserError('Período inválido. Use dd/mm/aaaa e a data final após a inicial.');
      return show(i, await salesView(i, `c${Math.floor(from / 1000)}_${Math.floor(to / 1000)}`));
    }
    case 'chart': {
      await i.deferUpdate();
      return i.editReply({ ...(await chartView(periodFromToken(a), i.values[0])), attachments: [] });
    }
    case 'hist': return show(i, await historyView(Math.max(0, parseInt(a, 10) || 0)));
    case 'pending': return show(i, await pendingView());
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, salesView, periodFromToken, parseOptions };
