require('dotenv').config({ quiet: true });

function bool(v, def = false) {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'sim'].includes(String(v).toLowerCase());
}

const env = {
  DISCORD_TOKEN: process.env.DISCORD_TOKEN || '',
  DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID || '',
  GUILD_ID: process.env.GUILD_ID || '',
  OWNER_IDS: (process.env.OWNER_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
  DATABASE_URL: process.env.DATABASE_URL || '',
  DATABASE_SSL: bool(process.env.DATABASE_SSL, false),
  DEFAULT_PIX_KEY: process.env.DEFAULT_PIX_KEY || 'pedrohsje588@gmail.com',
  TIMEZONE: process.env.TZ_DISPLAY || 'America/Sao_Paulo',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  HEALTH_PORT: parseInt(process.env.PORT || process.env.HEALTH_PORT || '0', 10) || 0,
  CLOSE_DELAY_MS: parseInt(process.env.CLOSE_DELAY_MS || '5000', 10),
};

function validateEnv(required = ['DISCORD_TOKEN', 'DATABASE_URL', 'GUILD_ID']) {
  const missing = required.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Variáveis de ambiente obrigatórias ausentes: ${missing.join(', ')}. Consulte o README e o arquivo .env.example.`);
  }
}

module.exports = env;
module.exports.validateEnv = validateEnv;
