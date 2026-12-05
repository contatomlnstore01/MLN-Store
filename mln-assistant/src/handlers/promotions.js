const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const promos = require('../services/promotions');
const perms = require('../services/permissions');
const { embed, btn, row, select, backRow } = require('../ui/theme');
const { show, logAction } = require('../discord/helpers');
const { UserError } = require('../utils/errors');
const { money, dateOnly, truncate } = require('../utils/format');

const statusIcon = (p) => (p.status === 'active' ? (p.available ? '🟢' : '🟡') : '⚫');

async function promotionsView() {
  const list = await promos.listPromotions();
  const e = embed('accent').setTitle('🔥 Promoções').setDescription(list.length ? list.map((p) =>
    `${statusIcon(p)} **${p.name}** — ${money(p.price_cents)}\n└ ${p.starts_at ? dateOnly(p.starts_at) : 'imediato'} → ${p.ends_at ? dateOnly(p.ends_at) : 'sem fim'} • vendas ${p.sold_count}${p.sales_limit ? `/${p.sales_limit}` : ''}`).join('\n').slice(0, 4000)
    : '_Nenhuma promoção cadastrada._')
    .addFields({ name: 'Legenda', value: '🟢 ativa e disponível no carrinho • 🟡 ativa, fora do período/limite • ⚫ inativa' });
  return {
    embeds: [e],
    components: [
      ...(list.length ? [row(select('promo:pick', 'Gerenciar uma promoção', list.map((p) => ({ label: p.name, value: p.id, description: `${money(p.price_cents)} • ${p.status === 'active' ? 'Ativa' : 'Inativa'}` }))))] : []),
      row(btn('promo:new', 'Criar promoção', 'success', '➕'), btn('coupon:list', 'Cupons', 'secondary', '🏷️')),
      backRow(),
    ],
  };
}

function promoModal(p) {
  const m = new ModalBuilder().setCustomId(p ? `promo:save:${p.id}` : 'promo:save:new').setTitle(p ? 'Editar promoção' : 'Nova promoção');
  const f = (id, label, style, value, req, max, ph) => {
    const t = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(req).setMaxLength(max);
    if (value) t.setValue(String(value)); if (ph) t.setPlaceholder(ph);
    return new ActionRowBuilder().addComponents(t);
  };
  const fmt = (d) => (d ? dateOnly(d) : '');
  const period = p ? `${fmt(p.starts_at)}${p.ends_at ? ` - ${fmt(p.ends_at)}` : ''}${p.sales_limit ? ` | ${p.sales_limit}` : ''}`.trim() : '';
  m.addComponents(
    f('name', 'Nome da promoção', TextInputStyle.Short, p?.name, true, 90),
    f('desc', 'Descrição', TextInputStyle.Paragraph, p?.description, false, 500),
    f('price', 'Preço (R$)', TextInputStyle.Short, p ? (p.price_cents / 100).toFixed(2).replace('.', ',') : '', true, 15, 'Ex.: 1.499,90'),
    f('items', 'Serviços incluídos (um por linha: id x qtd)', TextInputStyle.Paragraph, p ? p.items.map((x) => `${x.slug} x ${x.quantity}`).join('\n') : '', true, 1000, 'landing-page x 1\nbot-discord x 1'),
    f('period', 'Período e limite (opcional)', TextInputStyle.Short, period, false, 60, '01/01/2027 - 31/01/2027 | 50'),
  );
  return m;
}

async function promoView(id) {
  const p = await promos.getPromotion(id);
  if (!p || p.status === 'deleted') throw new UserError('Promoção não encontrada.');
  const r = await promos.promotionResults(id);
  const available = await promos.isAvailable(id);
  return {
    embeds: [embed('accent').setTitle(`🔥 ${p.name}`).setDescription(p.description || '—').addFields(
      { name: 'Preço', value: money(p.price_cents), inline: true },
      { name: 'Status', value: p.status === 'active' ? (available ? '🟢 Ativa no carrinho' : '🟡 Ativa (fora do período/limite)') : '⚫ Inativa', inline: true },
      { name: 'Limite', value: p.sales_limit ? `${p.sold_count}/${p.sales_limit}` : `${p.sold_count} (sem limite)`, inline: true },
      { name: 'Período', value: `${p.starts_at ? dateOnly(p.starts_at) : 'Imediato'} → ${p.ends_at ? dateOnly(p.ends_at) : 'Sem data final'}` },
      { name: 'Serviços incluídos', value: truncate(p.items.map((x) => `• ${x.name} × ${x.quantity}`).join('\n'), 1024) },
      { name: '📈 Resultados', value: `Pedidos aprovados: **${r.orders}**\nReceita: **${money(r.gross_cents)}**\nEm carrinhos/pagamento: ${r.pending}` },
    ).setFooter({ text: 'Alterações não modificam pedidos já realizados • MLN Assistant' })],
    components: [
      row(btn(`promo:edit:${p.id}`, 'Editar', 'primary', '✏️'),
        p.status === 'active' ? btn(`promo:off:${p.id}`, 'Desativar', 'secondary', '⏸️') : btn(`promo:on:${p.id}`, 'Ativar', 'success', '▶️'),
        btn(`promo:del:${p.id}`, 'Excluir', 'danger', '🗑️')),
      row(btn('adm:mod:promotions', 'Voltar às promoções', 'secondary', '↩️')),
    ],
  };
}

async function couponsView() {
  const list = await promos.listCoupons();
  return {
    embeds: [embed('accent').setTitle('🏷️ Cupons de desconto').setDescription(list.length ? list.map((c) =>
      `${c.active ? '🟢' : '⚫'} \`${c.code}\` — ${c.percent_off ? `${c.percent_off}%` : money(c.amount_off_cents)} • usos ${c.used_count}${c.max_uses ? `/${c.max_uses}` : ''}${c.expires_at ? ` • até ${dateOnly(c.expires_at)}` : ''}`).join('\n') : '_Nenhum cupom._')],
    components: [
      ...(list.length ? [row(select('coupon:toggle', 'Ativar/desativar cupom', list.map((c) => ({ label: c.code, value: c.id, description: c.active ? 'Ativo — clique para desativar' : 'Inativo — clique para ativar' }))))] : []),
      row(btn('coupon:new', 'Criar cupom', 'success', '➕'), btn('adm:mod:promotions', 'Voltar às promoções', 'secondary', '↩️')),
    ],
  };
}

async function handle(i, parts) {
  const [ns, action, a] = parts;
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  await perms.assertCan(i.guildId, i.member, 'promotions.manage');
  if (ns === 'coupon') {
    switch (action) {
      case 'list': return show(i, await couponsView());
      case 'toggle': await promos.toggleCoupon(parseInt(i.values[0], 10), i.user.id, i.guildId); return show(i, await couponsView());
      case 'new': {
        const f = (id, label, req, ph) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setRequired(req).setMaxLength(30).setPlaceholder(ph));
        return i.showModal(new ModalBuilder().setCustomId('coupon:save').setTitle('Novo cupom').addComponents(
          f('code', 'Código', true, 'BEMVINDO10'), f('discount', 'Desconto ("10%" ou "50,00")', true, '10%'),
          f('max', 'Limite de usos (opcional)', false, '100'), f('exp', 'Validade (opcional, dd/mm/aaaa)', false, '31/12/2027')));
      }
      case 'save': {
        const c = await promos.createCoupon({ code: i.fields.getTextInputValue('code'), discount: i.fields.getTextInputValue('discount'),
          maxUses: i.fields.getTextInputValue('max'), expires: i.fields.getTextInputValue('exp'), actorId: i.user.id, guildId: i.guildId });
        await logAction(i.guild, '🏷️ Cupom criado', `\`${c.code}\` por <@${i.user.id}>`);
        return show(i, await couponsView());
      }
      default: throw new UserError('Ação desconhecida.');
    }
  }
  switch (action) {
    case 'pick': return show(i, await promoView(parseInt(i.values[0], 10)));
    case 'new': return i.showModal(promoModal(null));
    case 'edit': return i.showModal(promoModal(await promos.getPromotion(parseInt(a, 10))));
    case 'save': {
      const p = await promos.savePromotion({
        id: a === 'new' ? null : parseInt(a, 10), name: i.fields.getTextInputValue('name').trim(), description: i.fields.getTextInputValue('desc').trim(),
        price: i.fields.getTextInputValue('price'), itemsText: i.fields.getTextInputValue('items'), periodText: i.fields.getTextInputValue('period'),
        actorId: i.user.id, guildId: i.guildId,
      });
      await logAction(i.guild, a === 'new' ? '🔥 Promoção criada' : '✏️ Promoção editada', `**${p.name}** — ${money(p.price_cents)} por <@${i.user.id}>`);
      return show(i, await promoView(p.id));
    }
    case 'on': case 'off': {
      const p = await promos.setStatus(parseInt(a, 10), action === 'on' ? 'active' : 'inactive', i.user.id, i.guildId);
      await logAction(i.guild, action === 'on' ? '▶️ Promoção ativada' : '⏸️ Promoção desativada', `**${p.name}** por <@${i.user.id}>`);
      return show(i, await promoView(p.id));
    }
    case 'del':
      return show(i, { embeds: [embed('danger').setDescription('Excluir esta promoção? Pedidos antigos permanecem com o preço contratado.')],
        components: [row(btn(`promo:delok:${a}`, 'Sim, excluir', 'danger', '🗑️'), btn(`promo:pickid:${a}`, 'Cancelar', 'secondary'))] });
    case 'pickid': return show(i, await promoView(parseInt(a, 10)));
    case 'delok': {
      const before = await promos.getPromotion(parseInt(a, 10));
      await promos.setStatus(parseInt(a, 10), 'deleted', i.user.id, i.guildId);
      await logAction(i.guild, '🗑️ Promoção excluída', `**${before?.name}** por <@${i.user.id}>`, 'danger');
      return show(i, await promotionsView());
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, promotionsView };
