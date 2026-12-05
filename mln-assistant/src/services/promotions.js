const db = require('../db/pool');
const { audit } = require('./audit');
const { UserError } = require('../utils/errors');
const { parseMoney, parseDateBR } = require('../utils/format');

const ACTIVE_SQL = `status = 'active' AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at > now())
  AND (sales_limit IS NULL OR sold_count < sales_limit)`;

/** "slug x 2" ou "Nome do produto x 2", um por linha → itens validados contra o banco. */
async function parseItems(text) {
  const lines = String(text || '').split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new UserError('Informe pelo menos um serviço incluído (ex.: `landing-page x 1`).');
  const items = [];
  for (const line of lines) {
    const m = line.match(/^(.+?)(?:\s*[xX*]\s*(\d+))?$/);
    const ref = m[1].trim();
    const qty = m[2] ? parseInt(m[2], 10) : 1;
    if (qty < 1 || qty > 100) throw new UserError(`Quantidade inválida em "${line}".`);
    const { rows } = await db.query('SELECT id, name, slug FROM products WHERE slug = $1 OR lower(name) = lower($1) LIMIT 1', [ref]);
    if (!rows[0]) throw new UserError(`Serviço não encontrado no catálogo: "${ref}". Use o identificador (slug) mostrado em Vendas › Catálogo.`);
    items.push({ product_id: rows[0].id, slug: rows[0].slug, name: rows[0].name, quantity: qty });
  }
  return items;
}

/** "01/01/2027 - 31/01/2027 | 50"  (todas as partes opcionais) */
function parsePeriodAndLimit(text) {
  const out = { startsAt: null, endsAt: null, limit: null };
  const s = String(text || '').trim();
  if (!s) return out;
  const [period, limitPart] = s.split('|').map((x) => x && x.trim());
  if (period) {
    const [a, b] = period.split(/\s+(?:-|a|até)\s+/i).map((x) => x && x.trim());
    if (a) { out.startsAt = parseDateBR(a); if (!out.startsAt) throw new UserError(`Data inicial inválida: "${a}" (use dd/mm/aaaa).`); }
    if (b) { out.endsAt = parseDateBR(b, true); if (!out.endsAt) throw new UserError(`Data final inválida: "${b}" (use dd/mm/aaaa).`); }
    if (out.startsAt && out.endsAt && out.endsAt <= out.startsAt) throw new UserError('A data final deve ser posterior à inicial.');
  }
  if (limitPart) {
    const n = parseInt(limitPart, 10);
    if (!Number.isInteger(n) || n < 1) throw new UserError('Limite de vendas inválido.');
    out.limit = n;
  }
  return out;
}

async function savePromotion({ id, name, description, price, itemsText, periodText, actorId, guildId }) {
  if (!name || name.length > 90) throw new UserError('Nome da promoção inválido (1–90 caracteres).');
  const priceCents = parseMoney(price);
  if (priceCents === null) throw new UserError('Preço inválido. Exemplo: 499,90');
  const items = await parseItems(itemsText);
  const { startsAt, endsAt, limit } = parsePeriodAndLimit(periodText);
  if (id) {
    const before = await getPromotion(id);
    if (!before || before.status === 'deleted') throw new UserError('Promoção não encontrada.');
    const { rows } = await db.query(
      `UPDATE promotions SET name=$2, description=$3, price_cents=$4, items=$5, starts_at=$6, ends_at=$7, sales_limit=$8, updated_at=now()
       WHERE id=$1 RETURNING *`, [id, name, description || '', priceCents, JSON.stringify(items), startsAt, endsAt, limit]);
    await audit({ guildId, actorId, action: 'promotion.update', entity: 'promotions', entityId: id, before, after: rows[0] });
    return rows[0];
  }
  const { rows } = await db.query(
    `INSERT INTO promotions (name, description, price_cents, items, starts_at, ends_at, sales_limit, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [name, description || '', priceCents, JSON.stringify(items), startsAt, endsAt, limit, actorId]);
  await audit({ guildId, actorId, action: 'promotion.create', entity: 'promotions', entityId: rows[0].id, after: rows[0] });
  return rows[0];
}

async function getPromotion(id, client = db) {
  const { rows } = await client.query('SELECT * FROM promotions WHERE id=$1', [id]);
  return rows[0] || null;
}

async function listPromotions() {
  const { rows } = await db.query(`SELECT *, (${ACTIVE_SQL}) AS available FROM promotions WHERE status <> 'deleted' ORDER BY id DESC LIMIT 25`);
  return rows;
}

async function listAvailablePromotions() {
  const { rows } = await db.query(`SELECT * FROM promotions WHERE ${ACTIVE_SQL} ORDER BY id DESC LIMIT 25`);
  return rows;
}

async function isAvailable(id, client = db) {
  const { rows } = await client.query(`SELECT 1 FROM promotions WHERE id=$1 AND ${ACTIVE_SQL}`, [id]);
  return rows.length > 0;
}

async function setStatus(id, status, actorId, guildId) {
  const before = await getPromotion(id);
  if (!before || before.status === 'deleted') throw new UserError('Promoção não encontrada.');
  if (status === 'deleted') {
    const used = await db.query('SELECT 1 FROM order_items WHERE promotion_id=$1 LIMIT 1', [id]);
    if (!used.rowCount) {
      await db.query('DELETE FROM promotions WHERE id=$1', [id]);
      await audit({ guildId, actorId, action: 'promotion.delete', entity: 'promotions', entityId: id, before });
      return null;
    }
  }
  const { rows } = await db.query('UPDATE promotions SET status=$2, updated_at=now() WHERE id=$1 RETURNING *', [id, status]);
  await audit({ guildId, actorId, action: `promotion.${status}`, entity: 'promotions', entityId: id, before, after: rows[0] });
  return rows[0];
}

async function promotionResults(id) {
  const { rows } = await db.query(
    `SELECT COUNT(DISTINCT o.id)::int AS orders, COALESCE(SUM(oi.quantity),0)::int AS units,
            COALESCE(SUM(oi.unit_price_cents * oi.quantity),0)::bigint AS gross_cents
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE oi.promotion_id = $1 AND o.status = 'approved'`, [id]);
  const inCarts = await db.query(
    `SELECT COUNT(*)::int AS n FROM order_items oi JOIN orders o ON o.id=oi.order_id
      WHERE oi.promotion_id=$1 AND o.status IN ('cart','awaiting_payment','payment_reported')`, [id]);
  return { ...rows[0], gross_cents: Number(rows[0].gross_cents), pending: inCarts.rows[0].n };
}

/* ---------- Cupons ---------- */
async function createCoupon({ code, discount, maxUses, expires, actorId, guildId }) {
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw new UserError('Código inválido (3–30 letras, números, - ou _).');
  let percent = null, amount = null;
  const d = String(discount || '').trim();
  if (d.endsWith('%')) {
    percent = parseInt(d, 10);
    if (!(percent > 0 && percent <= 100)) throw new UserError('Percentual inválido (1–100%).');
  } else {
    amount = parseMoney(d);
    if (!amount) throw new UserError('Desconto inválido. Use "10%" ou "50,00".');
  }
  const max = maxUses ? parseInt(maxUses, 10) : null;
  if (maxUses && !(max > 0)) throw new UserError('Limite de usos inválido.');
  const exp = expires ? parseDateBR(expires, true) : null;
  if (expires && !exp) throw new UserError('Validade inválida (dd/mm/aaaa).');
  try {
    const { rows } = await db.query(
      `INSERT INTO coupons (code, percent_off, amount_off_cents, max_uses, expires_at, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [code, percent, amount, max, exp, actorId]);
    await audit({ guildId, actorId, action: 'coupon.create', entity: 'coupons', entityId: rows[0].id, after: rows[0] });
    return rows[0];
  } catch (e) {
    if (e.code === '23505') throw new UserError('Já existe um cupom com esse código.');
    throw e;
  }
}

async function listCoupons() {
  const { rows } = await db.query('SELECT * FROM coupons ORDER BY id DESC LIMIT 25');
  return rows;
}

async function toggleCoupon(id, actorId, guildId) {
  const { rows } = await db.query('UPDATE coupons SET active = NOT active WHERE id=$1 RETURNING *', [id]);
  if (!rows[0]) throw new UserError('Cupom não encontrado.');
  await audit({ guildId, actorId, action: rows[0].active ? 'coupon.activate' : 'coupon.deactivate', entity: 'coupons', entityId: id });
  return rows[0];
}

module.exports = {
  ACTIVE_SQL, parseItems, parsePeriodAndLimit, savePromotion, getPromotion, listPromotions, listAvailablePromotions,
  isAvailable, setStatus, promotionResults, createCoupon, listCoupons, toggleCoupon,
};
