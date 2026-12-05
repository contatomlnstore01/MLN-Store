const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, RoleSelectMenuBuilder, ChannelSelectMenuBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const env = require('../config/env');
const perms = require('../services/permissions');
const { getConfig, setConfig } = require('../services/config');
const { embed, btn, row, select, backRow, setTheme } = require('../ui/theme');
const { show, fetchChannel, isPrivateChannel } = require('../discord/helpers');
const { publishPublicPanel, refreshAdminPanel } = require('../discord/panels');
const { setupChecklist } = require('../ui/adminHome');
const { UserError } = require('../utils/errors');
const { truncate } = require('../utils/format');

const CHANNEL_KEYS = {
  attendance: { label: 'Canal de atendimento (painel público)', types: [ChannelType.GuildText] },
  logs: { label: 'Canal de logs', types: [ChannelType.GuildText] },
  sales: { label: 'Canal de vendas', types: [ChannelType.GuildText] },
  orders: { label: 'Canal de pedidos', types: [ChannelType.GuildText] },
  ticketCategory: { label: 'Categoria onde os tickets são criados', types: [ChannelType.GuildCategory] },
};

const SECTIONS = [
  { value: 'wizard', label: 'Assistente de configuração', emoji: '🧭' }, { value: 'channels', label: 'Canais', emoji: '#️⃣' },
  { value: 'roles', label: 'Cargos', emoji: '👥' }, { value: 'perms', label: 'Permissões de cada função', emoji: '🔐' },
  { value: 'pix', label: 'Chave Pix', emoji: '🔑' }, { value: 'messages', label: 'Mensagens do bot', emoji: '💬' },
  { value: 'theme', label: 'Identidade visual', emoji: '🎨' }, { value: 'server', label: 'Servidor', emoji: '🖥️' },
];

async function settingsView(i) {
  const cfg = await getConfig(i.guildId);
  const c = cfg.channels;
  const ch = (id) => (id ? `<#${id}>` : '⬜ não definido');
  const roleLines = [];
  for (const l of perms.LEVELS.filter((x) => x !== 'OWNER')) {
    const r = await perms.rolesForLevel(i.guildId, l);
    roleLines.push(`**${perms.LEVEL_LABELS[l]}:** ${r.length ? r.map((x) => `<@&${x}>`).join(' ') : '—'}`);
  }
  return {
    embeds: [embed('accent').setTitle('⚙️ Configurações').addFields(
      { name: 'Canais', value: Object.entries(CHANNEL_KEYS).map(([k, v]) => `${v.label}: ${ch(c[k])}`).join('\n') },
      { name: 'Cargos', value: roleLines.join('\n').slice(0, 1024) },
      { name: 'Chave Pix', value: `\`${cfg.pix_key}\``, inline: true },
      { name: 'Limites de tickets', value: `Serviços ${cfg.ticket_limits.services} • Suporte ${cfg.ticket_limits.support} • Ajuda ${cfg.ticket_limits.help}`, inline: true },
    )],
    components: [row(select('cfg:section', '⚙️ Escolha o que configurar', SECTIONS)), backRow()],
  };
}

const backCfg = () => row(btn('adm:mod:settings', 'Voltar às configurações', 'secondary', '↩️'));

async function wizardView(i) {
  const cfg = await getConfig(i.guildId);
  const roleCount = (await Promise.all(['ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR'].map((l) => perms.rolesForLevel(i.guildId, l)))).flat().length;
  const check = setupChecklist(cfg, roleCount);
  return {
    embeds: [embed('accent').setTitle('🧭 Assistente de configuração').setDescription(
      `${check.text}\n\n**Opção rápida:** clique em **Criar estrutura automaticamente** para o bot criar a categoria e os canais (📞・atendimento, logs, vendas, pedidos e categoria de tickets) com as permissões corretas.\n\n**Opção manual:** use **Canais** e **Cargos** para escolher canais e cargos existentes.\n\nDepois, publique o painel público.`)],
    components: [
      row(btn('cfg:autocreate', 'Criar estrutura automaticamente', 'success', '⚡'), btn('cfg:publish', 'Publicar painel público', 'primary', '📞')),
      row(btn('cfg:sec:channels', 'Canais', 'secondary', '#️⃣'), btn('cfg:sec:roles', 'Cargos', 'secondary', '👥')), backCfg(),
    ],
  };
}

async function autoCreate(i) {
  const g = i.guild;
  const me = g.members.me;
  if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) throw new UserError('O bot precisa da permissão **Gerenciar canais**.');
  const cfg = await getConfig(g.id);
  const staffRoles = [];
  for (const l of ['ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR']) staffRoles.push(...(await perms.rolesForLevel(g.id, l)));
  const staffAllow = [...new Set(staffRoles)].map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }));
  const bot = { id: me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ReadMessageHistory] };
  const privateOw = [{ id: g.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] }, bot, ...staffAllow];
  const created = [];
  const ensureCat = async (key, name, ow) => {
    const ex = await fetchChannel(g, cfg.channels[key]);
    if (ex) return ex;
    const c = await g.channels.create({ name, type: ChannelType.GuildCategory, permissionOverwrites: ow });
    created.push(c.name); return c;
  };
  let storeCat, staffCat;
  const lazyStore = async () => (storeCat ||= await g.channels.create({ name: 'MLN STORE', type: ChannelType.GuildCategory }));
  const lazyStaff = async () => (staffCat ||= await g.channels.create({ name: 'MLN • EQUIPE', type: ChannelType.GuildCategory, permissionOverwrites: privateOw }));
  const ticketCat = await ensureCat('ticketCategory', '🎫 TICKETS', privateOw);
  const set = {};
  const make = async (key, name, parentFn, ow) => {
    if (await fetchChannel(g, cfg.channels[key])) return;
    const parent = await parentFn();
    const c = await g.channels.create({ name, type: ChannelType.GuildText, parent: parent.id, permissionOverwrites: ow });
    set[key] = c.id; created.push(`#${c.name}`);
  };
  await make('attendance', '📞・atendimento', lazyStore, [{ id: g.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory], deny: [PermissionFlagsBits.SendMessages] }, bot]);
  await make('logs', '📜・logs', lazyStaff, privateOw);
  await make('sales', '💰・vendas', lazyStaff, privateOw);
  await make('orders', '🧾・pedidos', lazyStaff, privateOw);
  set.ticketCategory = ticketCat.id;
  await setConfig(g.id, 'channels', set, i.user.id);
  return created;
}

async function handle(i, parts) {
  const [, action, a] = parts;
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  await perms.assertCan(i.guildId, i.member, 'config.manage');
  const cfg = await getConfig(i.guildId);
  const section = action === 'section' ? i.values[0] : action === 'sec' ? a : null;
  if (section) {
    switch (section) {
      case 'wizard': return show(i, await wizardView(i));
      case 'channels':
        return show(i, { embeds: [embed('accent').setTitle('#️⃣ Canais').setDescription('Escolha qual canal deseja definir.')],
          components: [row(select('cfg:chkey', 'Canal a configurar', Object.entries(CHANNEL_KEYS).map(([k, v]) => ({ label: v.label, value: k, description: cfg.channels[k] ? 'Definido' : 'Não definido' })))), backCfg()] });
      case 'roles':
        return show(i, { embeds: [embed('accent').setTitle('👥 Cargos').setDescription('Escolha a função e depois selecione os cargos do Discord correspondentes.\n\n**Proprietário** = dono do servidor e IDs em `OWNER_IDS`.\n**Cliente** recebe automaticamente o cargo após compra aprovada.\n**Parceiro** é usado para avisos.')],
          components: [row(select('cfg:rolekey', 'Função', perms.LEVELS.filter((l) => l !== 'OWNER').map((l) => ({ label: perms.LEVEL_LABELS[l], value: l })))), backCfg()] });
      case 'perms':
        return show(i, { embeds: [embed('accent').setTitle('🔐 Permissões').setDescription(
          (await Promise.all(Object.entries(perms.CAPABILITIES).map(async ([k, v]) => `**${v.label}:** ${(await perms.capabilityLevels(i.guildId, k)).map((l) => perms.LEVEL_LABELS[l]).join(', ') || 'somente proprietário'}`))).join('\n') + '\n\n_O Proprietário sempre possui acesso total._')],
          components: [row(select('cfg:permkey', 'Capacidade a alterar', Object.entries(perms.CAPABILITIES).map(([k, v]) => ({ label: v.label, value: k })))), backCfg()] });
      case 'pix':
        return i.showModal(new ModalBuilder().setCustomId('cfg:pixform').setTitle('Chave Pix').addComponents(
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('pix').setLabel('Chave Pix').setStyle(TextInputStyle.Short).setValue(cfg.pix_key).setRequired(true).setMaxLength(100)),
          new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('note').setLabel('Instrução de pagamento').setStyle(TextInputStyle.Paragraph).setValue(cfg.messages.paymentNote).setRequired(true).setMaxLength(500))));
      case 'messages': {
        const f = (id, label, v) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Paragraph).setValue(v).setRequired(true).setMaxLength(1500));
        return i.showModal(new ModalBuilder().setCustomId('cfg:msgform').setTitle('Mensagens do bot').addComponents(
          f('welcomeServices', 'Boas-vindas — Serviços', cfg.messages.welcomeServices), f('welcomeSupport', 'Boas-vindas — Suporte', cfg.messages.welcomeSupport),
          f('welcomeHelp', 'Boas-vindas — Ajuda', cfg.messages.welcomeHelp)));
      }
      case 'theme': {
        const f = (id, label) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Short).setValue(cfg.theme[id]).setRequired(true).setMinLength(7).setMaxLength(7));
        return i.showModal(new ModalBuilder().setCustomId('cfg:themeform').setTitle('Identidade visual (cores hex)').addComponents(
          f('primary', 'Cor principal (preto)'), f('accent', 'Destaque (amarelo elétrico)'), f('success', 'Aprovações (verde)'), f('danger', 'Cancelamentos (vermelho)')));
      }
      case 'server':
        return show(i, { embeds: [embed('accent').setTitle('🖥️ Servidor').setDescription(`**ID do servidor:** \`${i.guildId}\`\n**GUILD_ID configurado:** \`${env.GUILD_ID}\`\n\nO ID do servidor é definido pela variável de ambiente \`GUILD_ID\` na hospedagem (é nele que o comando /painel é registrado). Para trocar de servidor, altere essa variável e reinicie o bot.`)], components: [backCfg()] });
      default: throw new UserError('Seção inválida.');
    }
  }
  switch (action) {
    case 'chkey': {
      const k = i.values[0];
      if (!CHANNEL_KEYS[k]) throw new UserError('Canal inválido.');
      return show(i, { embeds: [embed('accent').setDescription(`Selecione: **${CHANNEL_KEYS[k].label}**`)],
        components: [row(new ChannelSelectMenuBuilder().setCustomId(`cfg:chset:${k}`).setChannelTypes(...CHANNEL_KEYS[k].types).setMinValues(1).setMaxValues(1)), backCfg()] });
    }
    case 'chset': {
      if (!CHANNEL_KEYS[a]) throw new UserError('Canal inválido.');
      const ch = await fetchChannel(i.guild, i.values[0]);
      if (['logs', 'sales', 'orders'].includes(a) && ch && !isPrivateChannel(ch)) {
        await setConfig(i.guildId, 'channels', { [a]: ch.id }, i.user.id);
        return show(i, { embeds: [embed('danger').setDescription(`⚠️ Canal salvo, mas ${ch} está **visível para @everyone**. Recomenda-se torná-lo privado para a equipe.`)], components: [backCfg()] });
      }
      await setConfig(i.guildId, 'channels', { [a]: ch.id }, i.user.id);
      refreshAdminPanel(i.guild);
      return show(i, await settingsView(i));
    }
    case 'rolekey': {
      const l = i.values[0];
      if (!perms.LEVELS.includes(l) || l === 'OWNER') throw new UserError('Função inválida.');
      return show(i, { embeds: [embed('accent').setDescription(`Selecione os cargos para **${perms.LEVEL_LABELS[l]}** (até 10). Para remover todos, use o botão abaixo.`)],
        components: [row(new RoleSelectMenuBuilder().setCustomId(`cfg:roleset:${l}`).setMinValues(1).setMaxValues(10)), row(btn(`cfg:roleclear:${l}`, 'Remover todos os cargos', 'danger', '🗑️')), backCfg()] });
    }
    case 'roleset': case 'roleclear': {
      if (!perms.LEVELS.includes(a) || a === 'OWNER') throw new UserError('Função inválida.');
      const ids = action === 'roleset' ? i.values.filter((r) => r !== i.guild.roles.everyone.id) : [];
      await perms.setRoleLevel(i.guildId, a, ids);
      await require('../services/audit').audit({ guildId: i.guildId, actorId: i.user.id, action: 'roles.update', entity: 'staff_roles', entityId: a, after: ids });
      refreshAdminPanel(i.guild);
      return show(i, await settingsView(i));
    }
    case 'permkey': {
      const k = i.values[0];
      if (!perms.CAPABILITIES[k]) throw new UserError('Capacidade inválida.');
      const cur = await perms.capabilityLevels(i.guildId, k);
      return show(i, { embeds: [embed('accent').setDescription(`Quem pode: **${perms.CAPABILITIES[k].label}**?\n_(O Proprietário sempre pode.)_`)],
        components: [row(select(`cfg:permset:${k}`, 'Funções autorizadas', perms.STAFF_LEVELS.filter((l) => l !== 'OWNER').map((l) => ({ label: perms.LEVEL_LABELS[l], value: l, default: cur.includes(l) })), { min: 0, max: 4 })), backCfg()] });
    }
    case 'permset': {
      if (!perms.CAPABILITIES[a]) throw new UserError('Capacidade inválida.');
      const vals = i.values.filter((v) => perms.STAFF_LEVELS.includes(v) && v !== 'OWNER');
      await setConfig(i.guildId, 'permissions', { ...(cfg.permissions || {}), [a]: vals }, i.user.id);
      return show(i, await settingsView(i));
    }
    case 'pixform': {
      const pix = i.fields.getTextInputValue('pix').trim();
      if (pix.length < 5) throw new UserError('Chave Pix inválida.');
      await setConfig(i.guildId, 'pix_key', pix, i.user.id);
      await setConfig(i.guildId, 'messages', { paymentNote: i.fields.getTextInputValue('note').trim() }, i.user.id);
      return show(i, await settingsView(i));
    }
    case 'msgform': {
      const v = {};
      for (const k of ['welcomeServices', 'welcomeSupport', 'welcomeHelp']) v[k] = i.fields.getTextInputValue(k).trim();
      await setConfig(i.guildId, 'messages', v, i.user.id);
      return show(i, await settingsView(i));
    }
    case 'themeform': {
      const v = {};
      for (const k of ['primary', 'accent', 'success', 'danger']) {
        const val = i.fields.getTextInputValue(k).trim();
        if (!/^#[0-9a-f]{6}$/i.test(val)) throw new UserError(`Cor inválida em "${k}". Use o formato #RRGGBB.`);
        v[k] = val.toUpperCase();
      }
      const t = await setConfig(i.guildId, 'theme', v, i.user.id);
      setTheme(t);
      return show(i, await settingsView(i));
    }
    case 'autocreate': {
      await i.deferUpdate();
      const created = await autoCreate(i);
      await i.editReply(await wizardView(i));
      return i.followUp({ embeds: [embed('success').setDescription(created.length ? `✅ Criado: ${truncate(created.join(', '), 1500)}` : 'Tudo já estava configurado.')], flags: 64 });
    }
    case 'publish': {
      await i.deferUpdate();
      const { message } = await publishPublicPanel(i.guild, i.user.id);
      await i.editReply(await wizardView(i));
      refreshAdminPanel(i.guild);
      return i.followUp({ embeds: [embed('success').setDescription(`✅ Painel público: ${message.url}`)], flags: 64 });
    }
    default: throw new UserError('Ação desconhecida.');
  }
}

module.exports = { handle, settingsView };
