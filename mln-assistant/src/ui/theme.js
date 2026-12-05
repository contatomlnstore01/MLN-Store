const { EmbedBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

const DEFAULT_THEME = { primary: '#0B0B0B', accent: '#FFD400', text: '#FFFFFF', success: '#22C55E', danger: '#EF4444' };
let theme = { ...DEFAULT_THEME };
function setTheme(t) { theme = { ...DEFAULT_THEME, ...(t || {}) }; }
const color = (k) => parseInt(String(theme[k] || DEFAULT_THEME[k]).replace('#', ''), 16);

const FOOTER = 'MLN Assistant • MLN Store';

function embed(kind = 'accent') {
  return new EmbedBuilder().setColor(color(kind)).setFooter({ text: FOOTER }).setTimestamp(new Date());
}

const STYLES = { primary: ButtonStyle.Primary, secondary: ButtonStyle.Secondary, success: ButtonStyle.Success, danger: ButtonStyle.Danger };
function btn(customId, label, style = 'secondary', emoji, disabled = false) {
  const b = new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(STYLES[style]).setDisabled(!!disabled);
  if (emoji) b.setEmoji(emoji);
  return b;
}
function linkBtn(url, label, emoji) {
  const b = new ButtonBuilder().setURL(url).setLabel(label).setStyle(ButtonStyle.Link);
  if (emoji) b.setEmoji(emoji);
  return b;
}
const row = (...c) => new ActionRowBuilder().addComponents(...c.flat().filter(Boolean));

function select(customId, placeholder, options, { min = 1, max = 1 } = {}) {
  const opts = options.slice(0, 25).map((o) => {
    const x = { label: String(o.label).slice(0, 100), value: String(o.value).slice(0, 100) };
    if (o.description) x.description = String(o.description).slice(0, 100);
    if (o.emoji) x.emoji = o.emoji;
    if (o.default) x.default = true;
    return x;
  });
  if (!opts.length) opts.push({ label: 'Nenhuma opção disponível', value: '__none__' });
  return new StringSelectMenuBuilder().setCustomId(customId).setPlaceholder(placeholder.slice(0, 150))
    .setMinValues(Math.min(min, opts.length)).setMaxValues(Math.min(max, opts.length)).addOptions(opts);
}

const backRow = (id = 'adm:home') => row(btn(id, 'Voltar ao menu', 'secondary', '↩️'));

module.exports = { setTheme, color, embed, btn, linkBtn, row, select, backRow, FOOTER, DEFAULT_THEME, getTheme: () => theme };
