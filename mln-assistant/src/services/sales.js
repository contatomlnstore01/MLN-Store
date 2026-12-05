const db = require('../db/pool');
const env = require('../config/env');
const { categoryLabel } = require('./catalog');

const TZ = () => env.TIMEZONE;
const PERIODS = {
  today: 'Hoje', '7d': 'Últimos 7 dias', '30d': 'Últimos 30 dias', month: 'Este mês', year: 'Este ano', all: 'Todo o período', custom: 'Período personalizado',
};

/** Retorna { key, label, from, to } (Date). Fuso America/Sao_Paulo (UTC-3). */
function resolvePeriod(key, custom = {}, now = new Date()) {
  const offset = 3 * 3_600_000; // UTC-3
  const local = new Date(now.getTime() - offset);
  const startOfLocalDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + offset);
  let from, to = now;
  switch (key) {
    case 'today': from = startOfLocalDay(local); break;
    case '7d': from = new Date(startOfLocalDay(local).getTime() - 6 * 86_400_000); break;
    case '30d': from = new Date(startOfLocalDay(local).getTime() - 29 * 86_400_000); break;
    case 'month': from = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) + offset); break;
    case 'year': from = new Date(Date.UTC(local.getUTCFullYear(), 0, 1) + offset); break;
    case 'custom': from = custom.from; to = custom.to; break;
    default: key = 'all'; from = new Date(0);
  }
  return { key, label: PERIODS[key], from, to };
}

async function summary(period) {
  const p = [period.from, period.to];
  const s = await db.query(
    `SELECT COALESCE(SUM(amount_cents),0)::bigint revenue, COUNT(*)::int approved, COUNT(DISTINCT user_id)::int customers
       FROM sales WHERE approved_at >= $1 AND approved_at <= $2`, p);
  const o = await db.query(
    `SELECT COUNT(*) FILTER (WHERE status <> 'cart')::int total,
            COUNT(*) FILTER (WHERE status IN ('awaiting_payment','payment_reported'))::int pending,
            COUNT(*) FILTER (WHERE status = 'not_approved')::int cancelled,
            COUNT(*) FILTER (WHERE status = 'cart')::int carts
       FROM orders WHERE created_at >= $1 AND created_at <= $2`, p);
  const revenue = Number(s.rows[0].revenue);
  const approved = s.rows[0].approved;
  return {
    revenue, approved, customers: s.rows[0].customers,
    avgTicket: approved ? Math.round(revenue / approved) : 0,
    totalOrders: o.rows[0].total, pending: o.rows[0].pending, cancelled: o.rows[0].cancelled, carts: o.rows[0].carts,
  };
}

async function topItems(period, { kind = 'all', limit = 5 } = {}) {
  let filter = '';
  if (kind === 'products') filter = "AND (it->>'kind') = 'product'";
  if (kind === 'services') filter = "AND (it->>'kind') = 'service'";
  if (kind === 'promotions') filter = "AND (it->>'promotion_id') IS NOT NULL";
  const { rows } = await db.query(
    `SELECT it->>'name' AS name, SUM((it->>'quantity')::int)::int AS qty,
            SUM((it->>'quantity')::int * COALESCE((it->>'unit_price_cents')::int,0))::bigint AS gross
       FROM sales s, jsonb_array_elements(s.items_snapshot) it
      WHERE s.approved_at >= $1 AND s.approved_at <= $2 ${filter}
      GROUP BY 1 ORDER BY qty DESC, gross DESC LIMIT $3`, [period.from, period.to, limit]);
  return rows.map((r) => ({ ...r, gross: Number(r.gross) }));
}

async function byCategory(period) {
  const { rows } = await db.query(
    `SELECT it->>'category' AS category, SUM((it->>'quantity')::int * COALESCE((it->>'unit_price_cents')::int,0))::bigint AS gross
       FROM sales s, jsonb_array_elements(s.items_snapshot) it
      WHERE s.approved_at >= $1 AND s.approved_at <= $2 GROUP BY 1 ORDER BY 2 DESC`, [period.from, period.to]);
  return rows.map((r) => ({ label: categoryLabel(r.category), value: Number(r.gross) }));
}

/** Série temporal (unit: day | week | month) de faturamento e quantidade. */
async function series(period, unit = 'day') {
  if (!['day', 'week', 'month'].includes(unit)) unit = 'day';
  let from = period.from;
  if (period.key === 'all' || from.getTime() === 0) {
    const r = await db.query('SELECT MIN(approved_at) m FROM sales');
    from = r.rows[0].m ? new Date(r.rows[0].m) : new Date(Date.now() - 29 * 86_400_000);
  }
  const { rows } = await db.query(
    `WITH buckets AS (
       SELECT generate_series(date_trunc($3, $1::timestamptz AT TIME ZONE $4), date_trunc($3, $2::timestamptz AT TIME ZONE $4), ('1 ' || $3)::interval) AS b)
     SELECT b AS bucket, COALESCE(SUM(s.amount_cents),0)::bigint AS revenue, COUNT(s.id)::int AS count
       FROM buckets LEFT JOIN sales s ON date_trunc($3, s.approved_at AT TIME ZONE $4) = b AND s.approved_at >= $1 AND s.approved_at <= $2
      GROUP BY b ORDER BY b`, [from, period.to, unit, TZ()]);
  return rows.slice(-60).map((r) => ({ bucket: r.bucket, revenue: Number(r.revenue), count: r.count }));
}

async function history({ limit = 10, offset = 0 } = {}) {
  const { rows } = await db.query(
    `SELECT s.*, o.code, u.username FROM sales s JOIN orders o ON o.id=s.order_id LEFT JOIN users u ON u.discord_id=s.user_id
      ORDER BY s.approved_at DESC LIMIT $1 OFFSET $2`, [limit, offset]);
  const { rows: c } = await db.query('SELECT COUNT(*)::int n FROM sales');
  return { rows, total: c[0].n };
}

async function pendingOrders() {
  const { rows } = await db.query(
    `SELECT o.*, t.channel_id FROM orders o JOIN tickets t ON t.id=o.ticket_id
      WHERE o.status IN ('awaiting_payment','payment_reported') ORDER BY o.payment_reported_at DESC NULLS LAST, o.id DESC LIMIT 15`);
  return rows;
}

module.exports = { PERIODS, resolvePeriod, summary, topItems, byCategory, series, history, pendingOrders };
