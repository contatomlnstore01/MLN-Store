const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const current = () => LEVELS[(process.env.LOG_LEVEL || 'info').toLowerCase()] || 20;

// Remove qualquer coisa parecida com token do Discord ou credencial de URL antes de registrar.
function redact(str) {
  return String(str)
    .replace(/[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6,7}\.[A-Za-z0-9_-]{27,40}/g, '[TOKEN_OCULTO]')
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/gi, '$1***@');
}

function log(level, msg, err) {
  if (LEVELS[level] < current()) return;
  const line = `[${new Date().toISOString()}] [${level.toUpperCase()}] ${redact(msg)}`;
  const out = level === 'error' || level === 'warn' ? console.error : console.log;
  out(line);
  if (err) out(redact(err && err.stack ? err.stack : err));
}

module.exports = {
  debug: (m, e) => log('debug', m, e),
  info: (m, e) => log('info', m, e),
  warn: (m, e) => log('warn', m, e),
  error: (m, e) => log('error', m, e),
  redact,
};
