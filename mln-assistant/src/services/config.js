const db = require('../db/pool');
const env = require('../config/env');
const { audit } = require('./audit');

const DEFAULTS = {
  channels: { attendance: null, logs: null, sales: null, orders: null, admin: null, ticketCategory: null },
  pix_key: env.DEFAULT_PIX_KEY,
  ticket_limits: { services: 1, support: 1, help: 1 },
  messages: {
    welcomeServices: 'Olá! Seja bem-vindo à MLN Store.\n\nPara começar, clique em **Montar carrinho** e selecione os serviços que deseja contratar.\n\nNossa equipe poderá acompanhar seu pedido e ajudar durante todo o processo.',
    welcomeSupport: 'Olá! Você abriu um atendimento de **suporte**.\n\nClique em **Descrever problema** para informar o pedido (se houver) e o que está acontecendo. Você pode enviar imagens e documentos aqui no canal.',
    welcomeHelp: 'Olá! Você abriu um atendimento de **ajuda**.\n\nClique em **Enviar dúvida** para informar o assunto e descrever sua dúvida. Nossa equipe responderá em breve.',
    paymentNote: 'Após o pagamento, clique em **Já paguei**. Nossa equipe irá verificar e confirmar manualmente.',
  },
  theme: { primary: '#0B0B0B', accent: '#FFD400', text: '#FFFFFF', success: '#22C55E', danger: '#EF4444' },
  permissions: null, // null = padrão de services/permissions.js
  panels: { adminChannelId: null, adminMessageId: null, publicChannelId: null, publicMessageId: null },
};

const cache = new Map(); // guildId -> config

function merge(def, val) {
  if (val === null || val === undefined) return def;
  if (typeof def === 'object' && def !== null && !Array.isArray(def) && typeof val === 'object' && !Array.isArray(val)) {
    return { ...def, ...val };
  }
  return val;
}

async function getConfig(guildId) {
  if (cache.has(guildId)) return cache.get(guildId);
  const { rows } = await db.query('SELECT key, value FROM server_config WHERE guild_id = $1', [guildId]);
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const cfg = {};
  for (const k of Object.keys(DEFAULTS)) cfg[k] = merge(DEFAULTS[k], stored[k]);
  cache.set(guildId, cfg);
  return cfg;
}

/** Atualiza (merge raso para objetos) e audita a alteração. */
async function setConfig(guildId, key, value, actorId) {
  if (!(key in DEFAULTS)) throw new Error(`Chave de configuração inválida: ${key}`);
  const before = (await getConfig(guildId))[key];
  const next = merge(before, value);
  await db.query(
    `INSERT INTO server_config (guild_id, key, value, updated_by, updated_at) VALUES ($1,$2,$3,$4,now())
     ON CONFLICT (guild_id, key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [guildId, key, JSON.stringify(next), actorId || null],
  );
  cache.delete(guildId);
  await audit({ guildId, actorId, action: 'config.update', entity: 'server_config', entityId: key, before, after: next });
  return next;
}

function clearCache() { cache.clear(); }

module.exports = { getConfig, setConfig, clearCache, DEFAULTS };
