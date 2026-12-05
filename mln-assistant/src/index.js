const http = require('http');
const { Client, GatewayIntentBits, Partials, Events, ActivityType } = require('discord.js');
const env = require('./config/env');
const logger = require('./utils/logger');
const db = require('./db/pool');
const { migrate } = require('./db/migrate');
const { route } = require('./handlers/router');
const { getConfig } = require('./services/config');
const { setTheme } = require('./ui/theme');
const tickets = require('./services/tickets');
const scheduler = require('./jobs/scheduler');

process.on('unhandledRejection', (err) => logger.error('Promise rejeitada sem tratamento', err));
process.on('uncaughtException', (err) => { logger.error('Exceção não tratada — encerrando para reinício seguro', err); process.exit(1); });

function createClient(withMessageContent) {
  const intents = [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildModeration];
  if (withMessageContent) intents.push(GatewayIntentBits.MessageContent);
  return new Client({ intents, partials: [Partials.Channel] });
}

function wire(client) {
  client.once(Events.ClientReady, async (c) => {
    logger.info(`Conectado ao Discord como ${c.user.tag}`);
    c.user.setPresence({ activities: [{ name: 'MLN Store • /painel', type: ActivityType.Watching }], status: 'online' });
    const guild = await c.guilds.fetch(env.GUILD_ID).catch(() => null);
    if (!guild) { logger.error(`O bot não está no servidor GUILD_ID=${env.GUILD_ID}. Convide-o usando o link do README.`); return; }
    const full = await guild.fetch();
    await full.members.fetchMe();
    setTheme((await getConfig(full.id)).theme);
    await full.commands.set([require('./commands/painel').data.toJSON()]);
    logger.info('Comando /painel registrado no servidor.');
    await require('./handlers/tickets').recoverClosures(c).catch((e) => logger.error('Recuperação de tickets', e));
    await require('./discord/panels').recoverPanels(full).catch((e) => logger.error('Recuperação de painéis', e));
    scheduler.start(c);
    logger.info('MLN Assistant pronto.');
  });
  client.on(Events.InteractionCreate, (i) => route(i));
  client.on(Events.MessageCreate, async (m) => {
    if (m.author.bot || !m.guildId) return;
    try {
      const t = await tickets.getTicketByChannel(m.channelId);
      if (t && t.status === 'open') await tickets.logMessage(t.id, m);
    } catch (err) { logger.warn(`Falha ao registrar mensagem do ticket: ${err.message}`); }
  });
  client.on(Events.Error, (e) => logger.error('Erro do cliente Discord', e));
  client.on(Events.ShardDisconnect, () => logger.warn('Desconectado do Discord — reconectando automaticamente...'));
}

function startHealthServer() {
  if (!env.HEALTH_PORT) return;
  http.createServer(async (req, res) => {
    let dbOk = false;
    try { await db.query('SELECT 1'); dbOk = true; } catch { /* noop */ }
    const ok = dbOk && global.__mlnClient?.isReady();
    res.writeHead(ok ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: ok ? 'ok' : 'degraded', discord: !!global.__mlnClient?.isReady(), database: dbOk }));
  }).listen(env.HEALTH_PORT, () => logger.info(`Health check em http://0.0.0.0:${env.HEALTH_PORT}/`));
}

async function main() {
  env.validateEnv();
  logger.info('Iniciando MLN Assistant...');
  await db.query('SELECT 1');
  logger.info('Banco de dados conectado.');
  await migrate();
  startHealthServer();
  let client = createClient(true);
  wire(client);
  try {
    await client.login(env.DISCORD_TOKEN);
  } catch (err) {
    if (/disallowed intents/i.test(err.message) || err.code === 4014) {
      logger.warn('A intent "Message Content" não está habilitada no Developer Portal. Iniciando sem ela: o histórico dos tickets registrará anexos, mas não o texto das mensagens. Habilite-a (README, passo 2) para histórico completo.');
      client.destroy();
      client = createClient(false);
      wire(client);
      await client.login(env.DISCORD_TOKEN);
    } else throw err;
  }
  global.__mlnClient = client;
  const shutdown = async (sig) => {
    logger.info(`${sig} recebido — encerrando com segurança...`);
    scheduler.stop();
    await client.destroy();
    await db.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  if (err.code === 'TokenInvalid') logger.error('Token do Discord inválido. Gere um novo em Developer Portal › Bot › Reset Token e atualize DISCORD_TOKEN.');
  else logger.error('Falha na inicialização', err);
  process.exit(1);
});
