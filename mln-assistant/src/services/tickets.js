const db = require('../db/pool');
const { audit, upsertUser } = require('./audit');
const { UserError } = require('../utils/errors');
const orders = require('./orders');

const CATEGORY_INFO = {
  services: { label: 'Serviços', emoji: '🛍️', prefix: 'comercial' },
  support: { label: 'Suporte', emoji: '🧰', prefix: 'suporte' },
  help: { label: 'Ajuda', emoji: '💬', prefix: 'ajuda' },
};

/** Reserva um ticket (status "opening") respeitando o limite por categoria, sem corrida entre cliques. */
async function reserveTicket({ guildId, user, category, limit }) {
  if (!CATEGORY_INFO[category]) throw new UserError('Categoria inválida.');
  return db.tx(async (c) => {
    await upsertUser(user, c);
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`ticket:${user.id}`]);
    const { rows } = await c.query(
      `SELECT * FROM tickets WHERE user_id=$1 AND category=$2 AND status IN ('opening','open','closing') ORDER BY id`, [user.id, category]);
    const stale = rows.filter((t) => t.status === 'opening' && Date.now() - new Date(t.opened_at).getTime() > 120_000);
    for (const t of stale) await c.query("DELETE FROM tickets WHERE id=$1 AND status='opening'", [t.id]);
    const active = rows.filter((t) => !stale.includes(t));
    if (active.length >= limit) {
      const err = new UserError(`Você já possui ${active.length} atendimento(s) de **${CATEGORY_INFO[category].label}** em aberto${active[0].channel_id ? `: <#${active[0].channel_id}>` : ''}. Finalize-o antes de abrir outro.`);
      err.existing = active[0];
      throw err;
    }
    const { rows: ins } = await c.query(
      `INSERT INTO tickets (guild_id, user_id, category, status) VALUES ($1,$2,$3,'opening') RETURNING *`, [guildId, user.id, category]);
    return ins[0];
  });
}

async function activateTicket(ticketId, channelId) {
  return db.tx(async (c) => {
    const { rows } = await c.query("UPDATE tickets SET channel_id=$2, status='open' WHERE id=$1 RETURNING *", [ticketId, channelId]);
    const t = rows[0];
    let order = null;
    if (t.category === 'services') order = await orders.createOrderForTicket(c, t);
    await audit({ guildId: t.guild_id, actorId: t.user_id, action: 'ticket.open', entity: 'tickets', entityId: t.id, after: { category: t.category, channelId } }, c);
    return { ticket: t, order };
  });
}

async function cancelReservation(ticketId) {
  await db.query("DELETE FROM tickets WHERE id=$1 AND status='opening'", [ticketId]);
}

async function getTicket(id) {
  const { rows } = await db.query('SELECT * FROM tickets WHERE id=$1', [id]);
  return rows[0] || null;
}
async function getTicketByChannel(channelId) {
  const { rows } = await db.query('SELECT * FROM tickets WHERE channel_id=$1', [channelId]);
  return rows[0] || null;
}

async function updateTicket(id, fields) {
  const keys = Object.keys(fields);
  const sets = keys.map((k, i) => `${k}=$${i + 2}`).join(', ');
  const { rows } = await db.query(`UPDATE tickets SET ${sets} WHERE id=$1 RETURNING *`, [id, ...keys.map((k) => fields[k])]);
  return rows[0];
}

async function claim(ticketId, staffId) {
  const { rows } = await db.query(
    "UPDATE tickets SET claimed_by=$2 WHERE id=$1 AND status='open' AND (claimed_by IS NULL OR claimed_by=$2) RETURNING *", [ticketId, staffId]);
  if (!rows[0]) {
    const t = await getTicket(ticketId);
    if (t?.claimed_by) throw new UserError(`Este ticket já foi assumido por <@${t.claimed_by}>.`);
    throw new UserError('Ticket indisponível.');
  }
  await audit({ guildId: rows[0].guild_id, actorId: staffId, action: 'ticket.claim', entity: 'tickets', entityId: ticketId });
  return rows[0];
}

async function addMember(ticketId, memberId, actorId) {
  const { rows } = await db.query(
    `UPDATE tickets SET added_members = (SELECT to_jsonb(array_agg(DISTINCT x)) FROM jsonb_array_elements_text(added_members || to_jsonb($2::text)) x)
     WHERE id=$1 RETURNING *`, [ticketId, memberId]);
  await audit({ guildId: rows[0]?.guild_id, actorId, action: 'ticket.add_member', entity: 'tickets', entityId: ticketId, after: { memberId } });
  return rows[0];
}

async function logMessage(ticketId, message) {
  await db.query('INSERT INTO ticket_messages (ticket_id, author_id, content, attachments) VALUES ($1,$2,$3,$4)', [
    ticketId, message.author.id, (message.content || '').slice(0, 4000),
    JSON.stringify([...(message.attachments?.values?.() || [])].map((a) => ({ name: a.name, url: a.url, size: a.size }))),
  ]);
}

/**
 * Fecha o ticket de forma transacional e idempotente.
 * approved=true: registra pagamento aprovado + venda (UNIQUE por pedido impede contagem dupla).
 */
async function finalizeTicket(ticketId, { approved, actorId, reason = null }) {
  return db.tx(async (c) => {
    const { rows } = await c.query('SELECT * FROM tickets WHERE id=$1 FOR UPDATE', [ticketId]);
    const ticket = rows[0];
    if (!ticket) throw new UserError('Ticket não encontrado.');
    if (ticket.status !== 'open') throw new UserError('Este ticket já está sendo fechado ou já foi encerrado.');
    let order = await orders.getOrderByTicket(ticketId, c);
    let sale = null;

    if (approved) {
      if (ticket.category !== 'services' || !order) throw new UserError('Somente tickets comerciais com pedido podem ser fechados com pagamento aprovado.');
      order = await orders.lockOrder(c, order.id);
      if (order.status === 'approved') throw new UserError('Este pedido já foi aprovado anteriormente.');
      if (order.status === 'not_approved') throw new UserError('Este pedido já foi encerrado sem aprovação.');
      if (order.status === 'cart') order = await orders.recalc(c, order.id);
      const items = await orders.getItems(order.id, c);
      if (!items.length) throw new UserError('O pedido não possui itens.');
      if (items.some((i) => i.unit_price_cents === null)) throw new UserError('Há itens sob orçamento sem valor definido. Defina o orçamento antes de aprovar.');
      if (order.total_cents <= 0) throw new UserError('O valor do pedido precisa ser maior que zero para aprovar.');

      await c.query(
        `INSERT INTO payments (order_id, amount_cents, status, reported_at, decided_at, decided_by)
         VALUES ($1,$2,'approved',$3,now(),$4)
         ON CONFLICT (order_id) DO UPDATE SET status='approved', amount_cents=EXCLUDED.amount_cents, decided_at=now(), decided_by=EXCLUDED.decided_by
         WHERE payments.status <> 'approved'`,
        [order.id, order.total_cents, order.payment_reported_at, actorId]);
      const snapshot = items.map((i) => ({ name: i.name, category: i.category, kind: i.kind, quantity: i.quantity, unit_price_cents: i.unit_price_cents, product_id: i.product_id, promotion_id: i.promotion_id, option: i.option_label }));
      const { rows: s } = await c.query(
        `INSERT INTO sales (order_id, user_id, amount_cents, approved_by, items_snapshot) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [order.id, order.user_id, order.total_cents, actorId, JSON.stringify(snapshot)]);
      sale = s[0];
      for (const it of items.filter((i) => i.promotion_id)) {
        await c.query('UPDATE promotions SET sold_count = sold_count + $2 WHERE id=$1', [it.promotion_id, it.quantity]);
      }
      if (order.coupon_id) await c.query('UPDATE coupons SET used_count = used_count + 1 WHERE id=$1', [order.coupon_id]);
      const { rows: o } = await c.query(
        "UPDATE orders SET status='approved', finalized_at=now(), finalized_by=$2, updated_at=now() WHERE id=$1 RETURNING *", [order.id, actorId]);
      order = o[0];
    } else if (order && order.status !== 'approved') {
      const { rows: o } = await c.query(
        "UPDATE orders SET status='not_approved', finalized_at=now(), finalized_by=$2, updated_at=now() WHERE id=$1 RETURNING *", [order.id, actorId]);
      order = o[0];
      await c.query("UPDATE payments SET status='rejected', decided_at=now(), decided_by=$2 WHERE order_id=$1 AND status <> 'approved'", [order.id, actorId]);
    }

    const result = approved ? 'approved' : (ticket.category === 'services' ? 'not_approved' : 'closed');
    const { rows: t } = await c.query(
      `UPDATE tickets SET status='closed', close_result=$2, close_reason=$3, closed_by=$4, closed_at=now() WHERE id=$1 RETURNING *`,
      [ticketId, result, reason ? String(reason).slice(0, 1000) : null, actorId]);
    await audit({ guildId: ticket.guild_id, actorId, action: `ticket.close.${result}`, entity: 'tickets', entityId: ticketId,
      before: { status: ticket.status }, after: { result, reason, orderId: order?.id, amount: approved ? order.total_cents : 0 } }, c);
    return { ticket: t[0], order, sale };
  });
}

async function markChannelDeleted(ticketId) {
  await db.query('UPDATE tickets SET channel_deleted=true WHERE id=$1', [ticketId]);
}

async function pendingChannelDeletions() {
  const { rows } = await db.query("SELECT * FROM tickets WHERE status='closed' AND channel_deleted=false AND channel_id IS NOT NULL");
  return rows;
}

async function listOpen(guildId) {
  const { rows } = await db.query(
    "SELECT * FROM tickets WHERE guild_id=$1 AND status IN ('open','closing') ORDER BY opened_at DESC LIMIT 25", [guildId]);
  return rows;
}

async function stats(guildId) {
  const { rows } = await db.query(
    `SELECT category, COUNT(*) FILTER (WHERE status IN ('open','closing'))::int AS open,
            COUNT(*) FILTER (WHERE status='closed')::int AS closed,
            COUNT(*) FILTER (WHERE status='closed' AND closed_at > now() - interval '7 days')::int AS closed7
       FROM tickets WHERE guild_id=$1 GROUP BY category`, [guildId]);
  return rows;
}

module.exports = {
  CATEGORY_INFO, reserveTicket, activateTicket, cancelReservation, getTicket, getTicketByChannel, updateTicket, claim, addMember,
  logMessage, finalizeTicket, markChannelDeleted, pendingChannelDeletions, listOpen, stats,
};
