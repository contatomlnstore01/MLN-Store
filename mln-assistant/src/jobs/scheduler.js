const db = require('../db/pool');
const moderation = require('../services/moderation');
const logger = require('../utils/logger');

let timer;
function start(client) {
  const tick = async () => {
    try {
      await moderation.processExpirations(client);
      await db.query("DELETE FROM tickets WHERE status='opening' AND channel_id IS NULL AND opened_at < now() - interval '10 minutes'");
    } catch (err) { logger.error('Erro no agendador', err); }
  };
  timer = setInterval(tick, 60_000);
  tick();
}
function stop() { if (timer) clearInterval(timer); }
module.exports = { start, stop };
