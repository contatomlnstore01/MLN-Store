const { embed, btn, row, select } = require('./theme');
const { money } = require('../utils/format');

const MODULES = [
  { value: 'sales', label: 'Vendas', emoji: '💰', description: 'Faturamento, pedidos, gráficos, histórico e catálogo' },
  { value: 'tickets', label: 'Tickets', emoji: '🎫', description: 'Atendimentos abertos, limites e painel público' },
  { value: 'promotions', label: 'Promoções', emoji: '🔥', description: 'Ofertas, pacotes e cupons' },
  { value: 'moderation', label: 'Moderação', emoji: '🛡️', description: 'Castigo, mute, ban, kick e histórico' },
  { value: 'announcements', label: 'Avisos', emoji: '📢', description: 'Comunicados com prévia e confirmação' },
  { value: 'settings', label: 'Configurações', emoji: '⚙️', description: 'Canais, cargos, permissões, Pix e visual' },
];

function setupChecklist(cfg, roleCount) {
  const c = cfg.channels;
  const items = [
    [!!c.attendance, 'Canal de atendimento'], [!!c.ticketCategory, 'Categoria dos tickets'], [!!c.logs, 'Canal de logs'],
    [!!c.sales, 'Canal de vendas'], [!!c.orders, 'Canal de pedidos'], [roleCount > 0, 'Cargos da equipe'], [!!cfg.panels.publicMessageId, 'Painel público publicado'],
  ];
  return { done: items.every((x) => x[0]), text: items.map(([ok, l]) => `${ok ? '✅' : '⬜'} ${l}`).join('\n') };
}

/** permanent=true → mensagem fixa do canal administrativo. */
function homeView({ cfg, kpis, roleCount, permanent }) {
  const check = setupChecklist(cfg, roleCount);
  const e = embed('accent').setTitle('🖥️ Central de Controle — MLN Store')
    .setDescription(permanent
      ? 'Painel administrativo único da MLN Store.\nSelecione um módulo abaixo — ele abrirá **somente para você**, com suas permissões verificadas.'
      : 'Selecione um módulo para continuar.')
    .addFields(
      { name: '💰 Faturamento hoje', value: money(kpis.revenueToday), inline: true },
      { name: '⏳ Pedidos pendentes', value: String(kpis.pending), inline: true },
      { name: '🎫 Tickets abertos', value: String(kpis.openTickets), inline: true },
    );
  if (!check.done) e.addFields({ name: '🧭 Assistente de configuração', value: `${check.text}\n\nAbra **Configurações › Assistente** para concluir.` });
  const id = permanent ? 'adm:open' : 'adm:nav';
  const components = [row(select(id, '📂 Escolha um módulo', MODULES))];
  if (permanent) components.push(row(btn('adm:refresh', 'Atualizar indicadores', 'secondary', '🔄')));
  return { embeds: [e], components };
}

module.exports = { MODULES, homeView, setupChecklist };
