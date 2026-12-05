const db = require('../db/pool');
const { audit } = require('./audit');
const { UserError } = require('../utils/errors');
const { getProduct } = require('./catalog');
const { ACTIVE_SQL } = require('./promotions');

const STATUS_LABELS = {
  cart: '🛒 Montando carrinho', awaiting_payment: '💳 Aguardando pagamento', payment_reported: '⏳ Aguardando confirmação',
  approved: '✅ Pagamento aprovado', not_approved: '❌ Encerrado sem aprovação',
};

async function createOrderForTicket(client, ticket) {
  const { rows: seq } = await client.query("SELECT nextval('order_number_seq') AS n");
  const code = `MLN-${seq[0].n}`;
  const { rows } = await client.query(
    'INSERT INTO orders (code, ticket_id, user_id) VALUES ($1,$2,$3) RETURNING *', [code, ticket.id, ticket.user_id]);
  return rows[0];
}

async function getOrderByTicket(ticketId, client = db) {
  const { rows } = await client.query('SELECT * FROM orders WHERE ticket_id=$1', [ticketId]);
  return rows[0] || null;
}
async function getOrder(id, client = db) {
  const { rows } = await client.query('SELECT * FROM orders WHERE id=$1', [id]);
  return rows[0] || null;
}
async function getOrderByCode(code) {
  const { rows } = await db.query('SELECT * FROM orders WHERE upper(code)=upper($1)', [String(code).trim()]);
  return rows[0] || null;
}
async function getItems(orderId, client = db) {
  const { rows } = await client.query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [orderId]);
  return rows;
}

async function lockOrder(client, orderId) {
  const { rows } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
  if (!rows[0]) throw new UserError('Pedido não encontrado.');
  return rows[0];
}
function assertCart(order) {
  if (order.status !== 'cart') {
    throw new UserError(order.status === 'awaiting_payment'
      ? 'O pedido está em pagamento. Clique em **Voltar ao carrinho** para alterá-lo.'
      : 'Este pedido não pode mais ser alterado.');
  }
}

/** Recalcula valores. Com o pedido em "cart", atualiza preços a partir do banco (o cliente nunca define preço). */
async function recalc(client, orderId) {
  const order = await lockOrder(client, orderId);
  const items = await getItems(orderId, client);
  if (order.status === 'cart') {
    for (const it of items) {
      if (it.product_id && !it.requires_quote) {
        const p = await getProduct(it.product_id, client);
        let price = p.price_cents;
        const opt = it.details?.option_index;
        if (opt !== undefined && opt !== null && Array.isArray(p.options) && p.options[opt]) price = p.options[opt].price_cents;
        if (price !== it.unit_price_cents && price !== null) {
          await client.query('UPDATE order_items SET unit_price_cents=$2 WHERE id=$1', [it.id, price]);
          it.unit_price_cents = price;
        }
      } else if (it.promotion_id) {
        const { rows } = await client.query('SELECT price_cents FROM promotions WHERE id=$1', [it.promotion_id]);
        if (rows[0] && rows[0].price_cents !== it.unit_price_cents) {
          await client.query('UPDATE order_items SET unit_price_cents=$2 WHERE id=$1', [it.id, rows[0].price_cents]);
          it.unit_price_cents = rows[0].price_cents;
        }
      }
    }
  }
  const subtotal = items.reduce((s, it) => s + (it.unit_price_cents ?? 0) * it.quantity, 0);
  let discount = 0;
  if (order.coupon_id) {
    const { rows } = await client.query('SELECT * FROM coupons WHERE id=$1', [order.coupon_id]);
    const c = rows[0];
    if (c) discount = c.percent_off ? Math.floor((subtotal * c.percent_off) / 100) : c.amount_off_cents;
  }
  discount = Math.min(discount, subtotal);
  const total = subtotal - discount;
  const { rows } = await client.query(
    'UPDATE orders SET subtotal_cents=$2, discount_cents=$3, total_cents=$4, updated_at=now() WHERE id=$1 RETURNING *',
    [orderId, subtotal, discount, total]);
  return rows[0];
}

async function addProduct(orderId, productId, { optionIndex = null, quantity = 1, details = {} } = {}) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    assertCart(order);
    const p = await getProduct(productId, c);
    if (!p || !p.active) throw new UserError('Este serviço não está disponível.');
    const qty = parseInt(quantity, 10);
    if (!Number.isInteger(qty) || qty < 1) throw new UserError('Quantidade inválida.');
    if (!p.allow_quantity && qty !== 1) throw new UserError('Este serviço não permite alterar a quantidade.');
    if (qty > p.max_quantity) throw new UserError(`Quantidade máxima para este serviço: ${p.max_quantity}.`);
    let price = p.price_cents, optionLabel = null;
    const opts = Array.isArray(p.options) ? p.options : [];
    if (opts.length) {
      const o = opts[optionIndex];
      if (!o) throw new UserError('Selecione uma opção válida.');
      price = o.price_cents; optionLabel = o.label;
    }
    const { rows } = await c.query(`SELECT COUNT(*)::int n FROM order_items WHERE order_id=$1`, [orderId]);
    if (rows[0].n >= 20) throw new UserError('Limite de 20 itens por pedido.');
    const { rows: ins } = await c.query(
      `INSERT INTO order_items (order_id, product_id, name, category, kind, quantity, unit_price_cents, requires_quote, option_label, details)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [orderId, p.id, p.name, p.category, p.kind, qty, p.requires_quote ? null : price, p.requires_quote, optionLabel,
        JSON.stringify({ ...sanitizeDetails(details), option_index: opts.length ? optionIndex : null })]);
    await recalc(c, orderId);
    return ins[0];
  });
}

function sanitizeDetails(d) {
  const out = {};
  for (const [k, v] of Object.entries(d || {})) if (v !== undefined && v !== null && String(v).trim()) out[String(k).slice(0, 40)] = String(v).slice(0, 1000);
  return out;
}

async function addPromotion(orderId, promotionId) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    assertCart(order);
    const { rows } = await c.query(`SELECT * FROM promotions WHERE id=$1 AND ${ACTIVE_SQL}`, [promotionId]);
    const promo = rows[0];
    if (!promo) throw new UserError('Esta promoção não está mais disponível.');
    const dup = await c.query('SELECT 1 FROM order_items WHERE order_id=$1 AND promotion_id=$2', [orderId, promotionId]);
    if (dup.rowCount) throw new UserError('Esta promoção já está no seu carrinho.');
    const { rows: ins } = await c.query(
      `INSERT INTO order_items (order_id, promotion_id, name, category, kind, quantity, unit_price_cents, details)
       VALUES ($1,$2,$3,'packages','package',1,$4,$5) RETURNING *`,
      [orderId, promo.id, promo.name, promo.price_cents, JSON.stringify({ includes: promo.items })]);
    await recalc(c, orderId);
    return ins[0];
  });
}

async function removeItem(orderId, itemId) {
  return db.tx(async (c) => {
    assertCart(await lockOrder(c, orderId));
    const r = await c.query('DELETE FROM order_items WHERE id=$1 AND order_id=$2', [itemId, orderId]);
    if (!r.rowCount) throw new UserError('Item não encontrado no carrinho.');
    return recalc(c, orderId);
  });
}

async function setQuantity(orderId, itemId, quantity) {
  return db.tx(async (c) => {
    assertCart(await lockOrder(c, orderId));
    const { rows } = await c.query(
      'SELECT oi.*, p.allow_quantity, p.max_quantity FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.id=$1 AND oi.order_id=$2',
      [itemId, orderId]);
    const it = rows[0];
    if (!it) throw new UserError('Item não encontrado.');
    const q = parseInt(quantity, 10);
    if (!it.allow_quantity) throw new UserError('Este item não permite alterar quantidade.');
    if (!Number.isInteger(q) || q < 1 || q > it.max_quantity) throw new UserError(`Quantidade deve estar entre 1 e ${it.max_quantity}.`);
    await c.query('UPDATE order_items SET quantity=$2 WHERE id=$1', [itemId, q]);
    return recalc(c, orderId);
  });
}

async function clearCart(orderId) {
  return db.tx(async (c) => {
    assertCart(await lockOrder(c, orderId));
    await c.query('DELETE FROM order_items WHERE order_id=$1', [orderId]);
    await c.query('UPDATE orders SET coupon_id=NULL, coupon_code=NULL WHERE id=$1', [orderId]);
    return recalc(c, orderId);
  });
}

async function applyCoupon(orderId, code) {
  return db.tx(async (c) => {
    assertCart(await lockOrder(c, orderId));
    const { rows } = await c.query('SELECT * FROM coupons WHERE code=upper($1)', [String(code || '').trim()]);
    const cp = rows[0];
    if (!cp || !cp.active) throw new UserError('Cupom inválido ou inativo.');
    if (cp.expires_at && new Date(cp.expires_at) < new Date()) throw new UserError('Este cupom expirou.');
    if (cp.max_uses && cp.used_count >= cp.max_uses) throw new UserError('Este cupom atingiu o limite de usos.');
    await c.query('UPDATE orders SET coupon_id=$2, coupon_code=$3 WHERE id=$1', [orderId, cp.id, cp.code]);
    return recalc(c, orderId);
  });
}

async function removeCoupon(orderId) {
  return db.tx(async (c) => {
    assertCart(await lockOrder(c, orderId));
    await c.query('UPDATE orders SET coupon_id=NULL, coupon_code=NULL WHERE id=$1', [orderId]);
    return recalc(c, orderId);
  });
}

/** Somente equipe autorizada (verificado no handler): define o valor de um item sob orçamento. */
async function setQuotePrice(orderId, itemId, cents, actorId, guildId) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    if (!['cart', 'awaiting_payment'].includes(order.status)) throw new UserError('Este pedido não pode mais ser alterado.');
    const { rows } = await c.query('SELECT * FROM order_items WHERE id=$1 AND order_id=$2', [itemId, orderId]);
    if (!rows[0]) throw new UserError('Item não encontrado.');
    if (!rows[0].requires_quote) throw new UserError('Este item possui preço de catálogo.');
    await c.query('UPDATE order_items SET unit_price_cents=$2 WHERE id=$1', [itemId, cents]);
    if (order.status === 'awaiting_payment') await c.query("UPDATE orders SET status='cart' WHERE id=$1", [orderId]);
    await audit({ guildId, actorId, action: 'order.quote_set', entity: 'order_items', entityId: itemId, before: { unit_price_cents: rows[0].unit_price_cents }, after: { unit_price_cents: cents } }, c);
    return recalc(c, orderId);
  });
}

async function checkout(orderId, pixKey) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    if (order.status === 'awaiting_payment') return order;
    assertCart(order);
    const items = await getItems(orderId, c);
    if (!items.length) throw new UserError('Seu carrinho está vazio.');
    if (items.some((i) => i.unit_price_cents === null)) {
      throw new UserError('Há itens **sob orçamento** sem valor definido. Aguarde a equipe informar o orçamento para concluir o pagamento.');
    }
    for (const it of items.filter((i) => i.promotion_id)) {
      const ok = await c.query(`SELECT 1 FROM promotions WHERE id=$1 AND ${ACTIVE_SQL}`, [it.promotion_id]);
      if (!ok.rowCount) throw new UserError(`A promoção "${it.name}" não está mais disponível. Remova-a do carrinho.`);
    }
    const updated = await recalc(c, orderId);
    if (updated.total_cents <= 0) throw new UserError('O valor total do pedido precisa ser maior que zero.');
    const { rows } = await c.query(
      "UPDATE orders SET status='awaiting_payment', pix_key=$2, checkout_at=now(), updated_at=now() WHERE id=$1 RETURNING *", [orderId, pixKey]);
    return rows[0];
  });
}

async function backToCart(orderId) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    if (order.status === 'cart') return order;
    if (order.status !== 'awaiting_payment') throw new UserError('O pagamento já foi informado; o pedido não pode mais ser alterado. Fale com a equipe.');
    const { rows } = await c.query("UPDATE orders SET status='cart', updated_at=now() WHERE id=$1 RETURNING *", [orderId]);
    return rows[0];
  });
}

/** "Já paguei": NUNCA aprova. Apenas marca como aguardando confirmação. Idempotente. */
async function reportPayment(orderId, actorId) {
  return db.tx(async (c) => {
    const order = await lockOrder(c, orderId);
    if (order.status === 'payment_reported') return { order, changed: false };
    if (order.status !== 'awaiting_payment') throw new UserError('Clique em **Conferir e pagar** antes de informar o pagamento.');
    const { rows } = await c.query(
      "UPDATE orders SET status='payment_reported', payment_reported_at=now(), updated_at=now() WHERE id=$1 RETURNING *", [orderId]);
    await c.query(
      `INSERT INTO payments (order_id, amount_cents, status, reported_at) VALUES ($1,$2,'reported',now())
       ON CONFLICT (order_id) DO UPDATE SET status='reported', amount_cents=EXCLUDED.amount_cents, reported_at=now()
       WHERE payments.status <> 'approved'`, [orderId, order.total_cents]);
    await audit({ actorId, action: 'order.payment_reported', entity: 'orders', entityId: orderId }, c);
    return { order: rows[0], changed: true };
  });
}

module.exports = {
  STATUS_LABELS, createOrderForTicket, getOrderByTicket, getOrder, getOrderByCode, getItems, recalc, addProduct, addPromotion,
  removeItem, setQuantity, clearCart, applyCoupon, removeCoupon, setQuotePrice, checkout, backToCart, reportPayment, lockOrder,
};
