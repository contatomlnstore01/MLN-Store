const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, UserSelectMenuBuilder } = require('discord.js');
const mod = require('../services/moderation');
const perms = require('../services/permissions');
const pending = require('../services/pending');
const { embed, btn, row, select, backRow } = require('../ui/theme');
const { show, logAction } = require('../discord/helpers');
const { UserError } = require('../utils/errors');
const { parseDuration, humanDuration, dateTime, truncate, isSnowflake } = require('../utils/format');

async function moderationView(i) {
  const canUse = await perms.can(i.guildId, i.member, 'moderation.use');
  const recent = await mod.recent(i.guildId, 8);
  const e = embed('accent').setTitle('🛡️ Moderação')
    .setDescription('Escolha a ação. Você poderá **selecionar um membro** ou **informar o ID do Discord** manualmente (inclusive de quem não está no servidor, para banimento).\nToda punição exige confirmação e é registrada.')
    .addFields({ name: 'Últimas ações', value: recent.length ? recent.map(logLine).join('\n').slice(0, 1024) : '_Nenhuma ação registrada._' });
  const comps = [];
  if (canUse) comps.push(row(select('mod:action', '⚖️ Escolha a ação', Object.entries(mod.ACTIONS).map(([k, v]) => ({ label: v.label, value: k, emoji: v.emoji })))));
  comps.push(row(btn('mod:history', 'Histórico por ID', 'secondary', '🔎'), btn('adm:mod:moderation', 'Atualizar', 'secondary', '🔄')), backRow());
  return { embeds: [e], components: comps };
}

const logLine = (l) => `${mod.ACTIONS[l.action]?.emoji || '•'} **${mod.ACTIONS[l.action]?.label || l.action}** — <@${l.target_id}> (\`${l.target_id}\`) • ${dateTime(l.created_at)}${l.result !== 'sucesso' ? ` • ⚠️ ${truncate(l.result, 60)}` : ''}`;

function formModal(action, targetId) {
  const a = mod.ACTIONS[action];
  const m = new ModalBuilder().setCustomId(`mod:form:${action}`).setTitle(`${a.label}`.slice(0, 45));
  const id = new TextInputBuilder().setCustomId('id').setLabel('ID do Discord do usuário').setStyle(TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(20);
  if (targetId) id.setValue(targetId);
  m.addComponents(new ActionRowBuilder().addComponents(id));
  if (a.needsDuration) {
    m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('duration').setLabel(action === 'tempban' ? 'Duração (ex.: 30m, 12h, 7d)' : 'Duração (ex.: 10m, 2h, 7d — máx. 28d)')
      .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(10).setPlaceholder('1h')));
  }
  m.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('Motivo').setStyle(TextInputStyle.Paragraph).setRequired(action !== 'unban' && action !== 'untimeout').setMaxLength(450)));
  return m;
}

async function handle(i, parts) {
  const [, action, a] = parts;
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  if (action === 'history' || action === 'historyform') {
    await perms.assertCan(i.guildId, i.member, 'moderation.logs');
    if (action === 'history') {
      return i.showModal(new ModalBuilder().setCustomId('mod:historyform').setTitle('Histórico de punições').addComponents(
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('id').setLabel('ID do Discord').setStyle(TextInputStyle.Short).setRequired(true).setMinLength(17).setMaxLength(20))));
    }
    const id = i.fields.getTextInputValue('id').trim();
    if (!isSnowflake(id)) throw new UserError('ID inválido.');
    const list = await mod.historyFor(i.guildId, id, 15);
    const user = await i.client.users.fetch(id).catch(() => null);
    return show(i, {
      embeds: [embed('accent').setTitle(`🔎 Histórico — ${user ? user.tag : id}`).setDescription(list.length ? list.map((l) =>
        `${logLine(l)}\n└ Motivo: ${truncate(l.reason, 120)} • por <@${l.moderator_id}>${l.duration_ms ? ` • ${humanDuration(Number(l.duration_ms))}` : ''}${l.active ? ' • 🔴 ativa' : ''}`).join('\n\n').slice(0, 4000) : '_Nenhum registro para este ID._')],
      components: [row(btn('adm:mod:moderation', 'Voltar à moderação', 'secondary', '↩️'))],
    });
  }

  await perms.assertCan(i.guildId, i.member, 'moderation.use');
  switch (action) {
    case 'action': {
      const act = i.values[0];
      if (!mod.ACTIONS[act]) throw new UserError('Ação inválida.');
      const info = mod.ACTIONS[act];
      return show(i, {
        embeds: [embed('accent').setTitle(`${info.emoji} ${info.label}`).setDescription('Selecione o membro na lista **ou** clique em **Informar ID** para digitar o ID do Discord.')],
        components: [
          row(new UserSelectMenuBuilder().setCustomId(`mod:target:${act}`).setPlaceholder('Selecionar membro').setMinValues(1).setMaxValues(1)),
          row(btn(`mod:byid:${act}`, 'Informar ID', 'primary', '🆔'), btn('adm:mod:moderation', 'Cancelar', 'secondary', '↩️')),
        ],
      });
    }
    case 'target': return i.showModal(formModal(a, i.values[0]));
    case 'byid': return i.showModal(formModal(a, null));
    case 'form': {
      const act = a;
      const targetId = i.fields.getTextInputValue('id').trim();
      let durationMs = null;
      if (mod.ACTIONS[act].needsDuration) {
        durationMs = parseDuration(i.fields.getTextInputValue('duration'));
        if (!durationMs) throw new UserError('Duração inválida. Use, por exemplo: `30m`, `2h` ou `7d`.');
      }
      mod.validateDuration(act, durationMs);
      const { user, member } = await mod.validateTarget({ guild: i.guild, executor: i.member, targetId, action: act });
      const reason = i.fields.getTextInputValue('reason').trim() || 'Não informado';
      const pid = await pending.createPending('moderation', i.user.id, { action: act, targetId, durationMs, reason });
      const info = mod.ACTIONS[act];
      return show(i, {
        embeds: [embed('danger').setTitle('⚠️ Confirmar punição').setThumbnail(user.displayAvatarURL()).addFields(
          { name: 'Usuário', value: `${user.tag}${member ? '' : ' _(fora do servidor)_'}`, inline: true },
          { name: 'ID', value: `\`${user.id}\``, inline: true },
          { name: 'Tipo', value: `${info.emoji} ${info.label}`, inline: true },
          { name: 'Duração', value: info.needsDuration ? humanDuration(durationMs) : (act === 'ban' ? 'Permanente' : '—'), inline: true },
          { name: 'Motivo', value: truncate(reason, 1024) })],
        components: [row(btn(`mod:confirm:${pid}`, 'Confirmar', 'danger', '✅'), btn(`mod:cancel:${pid}`, 'Cancelar', 'secondary', '✖️'))],
      });
    }
    case 'cancel':
      await pending.cancelPending(a, i.user.id);
      return show(i, await moderationView(i));
    case 'confirm': {
      await i.deferUpdate();
      const p = await pending.consumePending(a, 'moderation', i.user.id);
      const { log, user } = await mod.apply({ guild: i.guild, executor: i.member, targetId: p.targetId, action: p.action, durationMs: p.durationMs, reason: p.reason });
      const okRes = log.result === 'sucesso';
      const info = mod.ACTIONS[p.action];
      await logAction(i.guild, `${info.emoji} ${info.label}`, `**Usuário:** ${user.tag} (\`${user.id}\`)\n**Responsável:** <@${i.user.id}>\n**Motivo:** ${truncate(p.reason, 500)}${info.needsDuration ? `\n**Duração:** ${humanDuration(p.durationMs)}\n**Expira:** ${dateTime(log.expires_at)}` : ''}\n**Resultado:** ${log.result}\n**DM enviada:** ${log.dm_sent ? 'sim' : 'não'}`, okRes ? 'accent' : 'danger');
      return i.editReply({
        embeds: [embed(okRes ? 'success' : 'danger').setTitle(okRes ? '✅ Ação aplicada' : '❌ Falha ao aplicar').setDescription(`${info.label} — ${user.tag} (\`${user.id}\`)\nResultado: ${log.result}\nNotificação por DM: ${log.dm_sent ? 'enviada' : 'não foi possível'}\nRegistro #${log.id}`)],
        components: [row(btn('adm:mod:moderation', 'Voltar à moderação', 'secondary', '↩️'))], files: [], attachments: [],
      });
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, moderationView };
