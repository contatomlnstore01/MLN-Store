const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const perms = require('../services/permissions');
const { publishAdminPanel } = require('../discord/panels');
const { isPrivateChannel } = require('../discord/helpers');
const { embed } = require('../ui/theme');
const { UserError } = require('../utils/errors');

const data = new SlashCommandBuilder()
  .setName('painel')
  .setDescription('Publica a Central de Controle da MLN Store neste canal privado.')
  .setDMPermission(false);

async function execute(i) {
  await perms.assertCan(i.guildId, i.member, 'panel.access');
  const channel = i.channel;
  if (!channel || !channel.isTextBased() || channel.isThread()) throw new UserError('Use o /painel em um canal de texto.');
  if (!isPrivateChannel(channel)) {
    throw new UserError('🔒 O painel administrativo deve ficar em um **canal privado**. Remova a permissão "Ver canal" de @everyone neste canal e tente novamente.');
  }
  const me = i.guild.members.me;
  if (!channel.permissionsFor(me).has(['ViewChannel', 'SendMessages', 'EmbedLinks'])) throw new UserError('O bot precisa ver, enviar mensagens e inserir links neste canal.');
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const msg = await publishAdminPanel(i.guild, channel, i.user.id);
  await i.editReply({ embeds: [embed('success').setDescription(`✅ Central de Controle publicada: ${msg.url}\nEla continuará funcionando após reinicializações. Se for apagada, use /painel novamente.`)] });
}

module.exports = { data, execute };
