const perms = require('../services/permissions');
const tickets = require('../services/tickets');
const { getConfig, setConfig } = require('../services/config');
const { embed, btn, row, backRow } = require('../ui/theme');
const { EPH, show } = require('../discord/helpers');
const { buildHome, publishPublicPanel, refreshAdminPanel } = require('../discord/panels');
const { UserError } = require('../utils/errors');
const { dateTime } = require('../utils/format');
const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

const MODULE_CAP = {
  sales: 'sales.view', tickets: 'tickets.manage', promotions: 'promotions.manage',
  moderation: ['moderation.use', 'moderation.logs'], announcements: 'announcements.send', settings: 'config.manage',
};

async function assertModule(i, mod) {
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  const cap = MODULE_CAP[mod];
  if (!cap) throw new UserError('Módulo inválido.');
  if (Array.isArray(cap)) {
    for (const c of cap) if (await perms.can(i.guildId, i.member, c)) return;
    throw new perms.PermissionError('🚫 Você não tem permissão para acessar este módulo.');
  }
  await perms.assertCan(i.guildId, i.member, cap);
}

async function openModule(i, mod) {
  await assertModule(i, mod);
  const handlers = {
    sales: () => require('./sales').salesView(i, 'today'),
    tickets: () => ticketsView(i),
    promotions: () => require('./promotions').promotionsView(i),
    moderation: () => require('./moderation').moderationView(i),
    announcements: () => require('./announcements').announcementsView(i),
    settings: () => require('./settings').settingsView(i),
  };
  return show(i, await handlers[mod]());
}

async function ticketsView(i) {
  const cfg = await getConfig(i.guildId);
  const st = await tickets.stats(i.guildId);
  const open = await tickets.listOpen(i.guildId);
  const by = (c) => st.find((x) => x.category === c) || { open: 0, closed: 0, closed7: 0 };
  const e = embed('accent').setTitle('🎫 Tickets').addFields(
    ...['services', 'support', 'help'].map((c) => ({ name: `${tickets.CATEGORY_INFO[c].emoji} ${tickets.CATEGORY_INFO[c].label}`,
      value: `Abertos: **${by(c).open}**\nFechados (7d): ${by(c).closed7}\nLimite/usuário: ${cfg.ticket_limits[c]}`, inline: true })),
    { name: 'Atendimentos abertos', value: open.length ? open.slice(0, 15).map((t) => `• <#${t.channel_id}> — ${tickets.CATEGORY_INFO[t.category].emoji} <@${t.user_id}> • ${dateTime(t.opened_at)}${t.claimed_by ? ` • 🙋 <@${t.claimed_by}>` : ''}`).join('\n') : '_Nenhum ticket aberto._' },
    { name: 'Painel público', value: cfg.panels.publicMessageId ? `Publicado em <#${cfg.panels.publicChannelId}>` : '⚠️ Ainda não publicado.' },
  );
  return {
    embeds: [e],
    components: [row(btn('tix:publish', cfg.panels.publicMessageId ? 'Atualizar painel público' : 'Publicar painel público', 'primary', '📞'),
      btn('tix:limits', 'Limites de tickets', 'secondary', '🔢'), btn('adm:mod:tickets', 'Atualizar', 'secondary', '🔄')), backRow()],
  };
}

async function handle(i, parts) {
  const [ns, action, a] = parts;
  if (ns === 'adm') {
    switch (action) {
      case 'open': { // menu da mensagem permanente → reseta a seleção e abre módulo em mensagem privada
        await perms.assertCan(i.guildId, i.member, 'panel.access');
        const mod = i.values[0];
        await assertModule(i, mod);
        await i.update(await buildHome(i.guildId, true));
        return openModule(i, mod);
      }
      case 'nav': return openModule(i, i.values[0]);
      case 'mod': return openModule(i, a);
      case 'home':
        await perms.assertCan(i.guildId, i.member, 'panel.access');
        return show(i, await buildHome(i.guildId, false));
      case 'refresh':
        await perms.assertCan(i.guildId, i.member, 'panel.access');
        return i.update(await buildHome(i.guildId, true));
      default: throw new UserError('Ação desconhecida.');
    }
  }
  // tix:* — módulo Tickets
  await assertModule(i, 'tickets');
  switch (action) {
    case 'publish': {
      await i.deferUpdate();
      const { message, created } = await publishPublicPanel(i.guild, i.user.id);
      await i.editReply(await ticketsView(i));
      return i.followUp({ embeds: [embed('success').setDescription(`✅ Painel público ${created ? 'publicado' : 'atualizado'}: ${message.url}`)], flags: EPH });
    }
    case 'limits': {
      await perms.assertCan(i.guildId, i.member, 'config.manage');
      const cfg = await getConfig(i.guildId);
      const m = new ModalBuilder().setCustomId('tix:limitsform').setTitle('Limite de tickets simultâneos');
      for (const c of ['services', 'support', 'help']) {
        m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(c).setLabel(`${tickets.CATEGORY_INFO[c].label} (por usuário)`)
          .setStyle(TextInputStyle.Short).setValue(String(cfg.ticket_limits[c])).setRequired(true).setMaxLength(2)));
      }
      return i.showModal(m);
    }
    case 'limitsform': {
      await perms.assertCan(i.guildId, i.member, 'config.manage');
      const v = {};
      for (const c of ['services', 'support', 'help']) {
        const n = parseInt(i.fields.getTextInputValue(c), 10);
        if (!(n >= 1 && n <= 10)) throw new UserError('Os limites devem estar entre 1 e 10.');
        v[c] = n;
      }
      await setConfig(i.guildId, 'ticket_limits', v, i.user.id);
      return show(i, await ticketsView(i));
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, assertModule, ticketsView, openModule, refreshAdminPanel };
void EPH;
