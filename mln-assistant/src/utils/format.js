const env = require('../config/env');

function money(cents) {
  if (cents === null || cents === undefined) return 'Sob orçamento';
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Converte "1.234,56", "1234.56", "R$ 99" em centavos. Retorna null se inválido. */
function parseMoney(input) {
  if (input === null || input === undefined) return null;
  let s = String(input).trim().replace(/r\$\s*/i, '').replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s) * 100);
  return Number.isSafeInteger(cents) && cents <= 100_000_000_00 ? cents : null;
}

function dateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('pt-BR', { timeZone: env.TIMEZONE, dateStyle: 'short', timeStyle: 'short' });
}
function dateOnly(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('pt-BR', { timeZone: env.TIMEZONE });
}

/** "dd/mm/aaaa" (opcional "hh:mm") no fuso de exibição → Date. */
function parseDateBR(input, endOfDay = false) {
  const m = String(input || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (!m) return null;
  const [, d, mo, y, h, mi] = m;
  const day = +d, month = +mo, year = +y;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (new Date(Date.UTC(year, month - 1, day)).getUTCDate() !== day) return null;
  const hh = h !== undefined ? +h : endOfDay ? 23 : 0;
  const mm = mi !== undefined ? +mi : endOfDay ? 59 : 0;
  if (hh > 23 || mm > 59) return null;
  // Brasil sem horário de verão desde 2019: UTC-3 fixo.
  const date = new Date(Date.UTC(year, month - 1, day, hh + 3, mm, endOfDay && h === undefined ? 59 : 0));
  return isNaN(date) ? null : date;
}

const UNITS = { m: 60_000, min: 60_000, h: 3_600_000, d: 86_400_000 };
/** "30m", "2h", "7d", "45" (minutos) → ms */
function parseDuration(input, defaultUnit = 'm') {
  const m = String(input || '').trim().toLowerCase().match(/^(\d+)\s*(min|m|h|d)?$/);
  if (!m) return null;
  const value = parseInt(m[1], 10);
  if (!value) return null;
  return value * UNITS[m[2] || defaultUnit];
}

function humanDuration(ms) {
  if (!ms) return 'Permanente';
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  return [d && `${d} dia(s)`, h && `${h} hora(s)`, m && `${m} minuto(s)`].filter(Boolean).join(' ') || 'menos de 1 minuto';
}

function truncate(s, n) { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

const isSnowflake = (s) => /^\d{17,20}$/.test(String(s || '').trim());

module.exports = { money, parseMoney, dateTime, dateOnly, parseDateBR, parseDuration, humanDuration, truncate, isSnowflake };
