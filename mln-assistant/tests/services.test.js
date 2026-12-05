const test = require('node:test');
const assert = require('node:assert');
const { db, resetDb, uid } = require('./helpers');
const tickets = require('../src/services/tickets');
const orders = require('../src/services/orders');
const promos = require('../src/services/promotions');
const sales = require('../src/services/sales');
const catalog = require('../src/services/catalog');
const perms = require('../src/services/permissions');
const config = require('../src/services/config');
const ann = require('../src/services/announcements');
const pending = require('../src/services/pending');
const fmt = require('../src/utils/format');

const GUILD = '900000000000000001';

async function openServicesTicket(userId = uid()) {
  const t = await tickets.reserveTicket({ guildId: GUILD, user: { id: userId, username: 'cliente' }, category: 'services', limit: 1 });
  return tickets.activateTicket(t.id, uid());
}
async function product(slug) { return (await db.query('SELECT * FROM products WHERE slug=$1', [slug])).rows[0]; }

test.before(resetDb);
test.after(() => db.close());

test('migrations criam todas as tabelas obrigatórias e são idempotentes', async () => {
  const { migrate } = require('../src/db/migrate');
  await migrate();
  const { rows } = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public'");
  const names = rows.map((r) => r.table_name);
  for (const t of ['users', 'tickets', 'orders', 'order_items', 'products', 'promotions', 'payments', 'sales', 'moderation_logs', 'announcements', 'staff_roles', 'server_config', 'audit_logs'])
    assert.ok(names.includes(t), `tabela ${t}`);
  assert.ok((await catalog.listProducts()).length >= 5);
});

test('utilitários de formatação', () => {
  assert.strictEqual(fmt.parseMoney('1.234,56'), 123456);
  assert.strictEqual(fmt.parseMoney('99'), 9900);
  assert.strictEqual(fmt.parseMoney('abc'), null);
  assert.strictEqual(fmt.parseDuration('30m'), 1_800_000);
  assert.strictEqual(fmt.parseDuration('2h'), 7_200_000);
  assert.strictEqual(fmt.parseDuration('7d'), 604_800_000);
  assert.strictEqual(fmt.parseDuration('x'), null);
  assert.ok(fmt.parseDateBR('31/12/2026'));
  assert.strictEqual(fmt.parseDateBR('31/02/2026'), null);
  assert.ok(fmt.isSnowflake('123456789012345678'));
  assert.ok(!fmt.isSnowflake('123'));
});

test('limite de tickets por categoria e proteção contra criação duplicada simultânea', async () => {
  const user = { id: uid(), username: 'dup' };
  const results = await Promise.allSettled([1, 2, 3, 4, 5].map(() => tickets.reserveTicket({ guildId: GUILD, user, category: 'support', limit: 1 })));
  assert.strictEqual(results.filter((r) => r.status === 'fulfilled').length, 1);
  // outra categoria continua permitida
  await tickets.reserveTicket({ guildId: GUILD, user, category: 'help', limit: 1 });
});

test('carrinho: preços vêm do banco, opções, quantidade, remoção e cupom', async () => {
  const { order } = await openServicesTicket();
  const site = await product('site-institucional');
  const landing = await product('landing-page');
  await orders.addProduct(order.id, site.id, { optionIndex: 1, details: { empresa: 'ACME' } });
  const li = await orders.addProduct(order.id, landing.id, { quantity: 2 });
  let o = await orders.getOrder(order.id);
  assert.strictEqual(o.subtotal_cents, 249900 + 2 * 79900);
  await assert.rejects(orders.addProduct(order.id, site.id, { optionIndex: 9 }), /opção/);
  await assert.rejects(orders.addProduct(order.id, landing.id, { quantity: 99 }), /máxima/);
  await orders.setQuantity(order.id, li.id, 1);
  o = await orders.getOrder(order.id);
  assert.strictEqual(o.subtotal_cents, 249900 + 79900);
  await promos.createCoupon({ code: 'DEZ', discount: '10%', actorId: '1', guildId: GUILD });
  o = await orders.applyCoupon(order.id, 'dez');
  assert.strictEqual(o.discount_cents, Math.floor(329800 * 0.1));
  assert.strictEqual(o.total_cents, 329800 - 32980);
  await assert.rejects(orders.applyCoupon(order.id, 'NAOEXISTE'), /inválido/);
  o = await orders.removeItem(order.id, li.id);
  assert.strictEqual(o.subtotal_cents, 249900);
  // mudança de preço no catálogo é refletida enquanto em carrinho
  await db.query('UPDATE products SET options = $2 WHERE id=$1', [site.id, JSON.stringify([{ label: 'A', price_cents: 1000 }, { label: 'B', price_cents: 2000 }])]);
  o = await db.tx((c) => orders.recalc(c, order.id));
  assert.strictEqual(o.subtotal_cents, 2000);
});

test('itens sob orçamento bloqueiam checkout até a equipe definir valor', async () => {
  const { order } = await openServicesTicket();
  const q = await product('loja-virtual');
  const item = await orders.addProduct(order.id, q.id, { details: { empresa: 'X' } });
  await assert.rejects(orders.checkout(order.id, 'pix'), /orçamento/);
  await orders.setQuotePrice(order.id, item.id, 500000, '1', GUILD);
  const o = await orders.checkout(order.id, 'pix@x');
  assert.strictEqual(o.status, 'awaiting_payment');
  assert.strictEqual(o.total_cents, 500000);
});

test('promoções: ativação, aparecem no carrinho, limite e preço preservado', async () => {
  const p = await promos.savePromotion({ name: 'Combo', description: 'd', price: '999,00', itemsText: 'landing-page x 1\nbot-discord x 1', periodText: '| 1', actorId: '1', guildId: GUILD });
  assert.strictEqual((await promos.listAvailablePromotions()).length, 0);
  await promos.setStatus(p.id, 'active', '1', GUILD);
  assert.strictEqual((await promos.listAvailablePromotions()).length, 1);
  const { order, ticket } = await openServicesTicket();
  await orders.addPromotion(order.id, p.id);
  await assert.rejects(orders.addPromotion(order.id, p.id), /já está/);
  await orders.checkout(order.id, 'pix');
  await tickets.finalizeTicket(ticket.id, { approved: true, actorId: '2' });
  // limite 1 atingido → não disponível
  assert.strictEqual((await promos.listAvailablePromotions()).length, 0);
  // editar promoção não altera pedido antigo
  await promos.savePromotion({ id: p.id, name: 'Combo', description: 'd', price: '1,00', itemsText: 'landing-page', periodText: '', actorId: '1', guildId: GUILD });
  const items = await orders.getItems(order.id);
  assert.strictEqual(items[0].unit_price_cents, 99900);
  const s = (await db.query('SELECT * FROM sales WHERE order_id=$1', [order.id])).rows[0];
  assert.strictEqual(s.amount_cents, 99900);
  await assert.rejects(promos.savePromotion({ name: 'x', price: '1', itemsText: 'inexistente' }), /não encontrado/);
});

test('"Já paguei" não aprova; aprovação é idempotente mesmo com cliques simultâneos', async () => {
  const { order, ticket } = await openServicesTicket();
  await orders.addProduct(order.id, (await product('chatbot-ia')).id);
  await assert.rejects(orders.reportPayment(order.id, 'u'), /Conferir/);
  await orders.checkout(order.id, 'pix');
  const r1 = await orders.reportPayment(order.id, 'u');
  const r2 = await orders.reportPayment(order.id, 'u');
  assert.strictEqual(r1.changed, true); assert.strictEqual(r2.changed, false);
  assert.strictEqual(r1.order.status, 'payment_reported');
  assert.strictEqual((await db.query('SELECT COUNT(*)::int n FROM sales WHERE order_id=$1', [order.id])).rows[0].n, 0);
  await assert.rejects(orders.backToCart(order.id), /já foi informado/);

  const res = await Promise.allSettled([1, 2, 3, 4, 5, 6].map(() => tickets.finalizeTicket(ticket.id, { approved: true, actorId: 'adm' })));
  assert.strictEqual(res.filter((r) => r.status === 'fulfilled').length, 1);
  assert.strictEqual((await db.query('SELECT COUNT(*)::int n FROM sales WHERE order_id=$1', [order.id])).rows[0].n, 1);
  const pay = (await db.query('SELECT * FROM payments WHERE order_id=$1', [order.id])).rows[0];
  assert.strictEqual(pay.status, 'approved'); assert.strictEqual(pay.decided_by, 'adm');
  await assert.rejects(tickets.finalizeTicket(ticket.id, { approved: false, actorId: 'adm' }), /já está/);
  // constraint do banco também impede segunda venda
  await assert.rejects(db.query("INSERT INTO sales (order_id,user_id,amount_cents,approved_by,items_snapshot) VALUES ($1,$2,1,'x','[]')", [order.id, order.user_id]));
});

test('fechamento sem aprovação não gera receita', async () => {
  const before = await sales.summary(sales.resolvePeriod('all'));
  const { order, ticket } = await openServicesTicket();
  await orders.addProduct(order.id, (await product('chatbot-ia')).id);
  await orders.checkout(order.id, 'pix');
  await orders.reportPayment(order.id, 'u');
  const r = await tickets.finalizeTicket(ticket.id, { approved: false, actorId: 'adm', reason: 'Pix não identificado' });
  assert.strictEqual(r.ticket.close_result, 'not_approved');
  assert.strictEqual(r.ticket.close_reason, 'Pix não identificado');
  assert.strictEqual(r.order.status, 'not_approved');
  const after = await sales.summary(sales.resolvePeriod('all'));
  assert.strictEqual(after.revenue, before.revenue);
  assert.strictEqual(after.cancelled, before.cancelled + 1);
  assert.strictEqual((await db.query('SELECT status FROM payments WHERE order_id=$1', [order.id])).rows[0].status, 'rejected');
});

test('ticket de suporte não pode ser aprovado financeiramente', async () => {
  const t = await tickets.reserveTicket({ guildId: GUILD, user: { id: uid() }, category: 'support', limit: 1 });
  await tickets.activateTicket(t.id, uid());
  await assert.rejects(tickets.finalizeTicket(t.id, { approved: true, actorId: 'a' }), /comerciais/);
  const r = await tickets.finalizeTicket(t.id, { approved: false, actorId: 'a' });
  assert.strictEqual(r.ticket.close_result, 'closed');
});

test('indicadores: faturamento, ticket médio, clientes únicos, séries e ranking', async () => {
  await resetDb();
  const userA = uid(), userB = uid();
  const chatbot = await product('chatbot-ia');
  const landing = await product('landing-page');
  for (const [u, prod] of [[userA, chatbot], [userA, landing], [userB, landing]]) {
    const { order, ticket } = await openServicesTicket(u);
    await orders.addProduct(order.id, prod.id);
    await orders.checkout(order.id, 'pix');
    await tickets.finalizeTicket(ticket.id, { approved: true, actorId: 'adm' });
  }
  const { order: pend } = await openServicesTicket(uid());
  await orders.addProduct(pend.id, chatbot.id); await orders.checkout(pend.id, 'pix');
  const s = await sales.summary(sales.resolvePeriod('today'));
  assert.strictEqual(s.revenue, 189900 + 79900 * 2);
  assert.strictEqual(s.approved, 3);
  assert.strictEqual(s.customers, 2);
  assert.strictEqual(s.avgTicket, Math.round((189900 + 159800) / 3));
  assert.strictEqual(s.pending, 1);
  const top = await sales.topItems(sales.resolvePeriod('30d'), { kind: 'services' });
  assert.strictEqual(top[0].name, 'Landing Page'); assert.strictEqual(top[0].qty, 2);
  for (const unit of ['day', 'week', 'month']) {
    const ser = await sales.series(sales.resolvePeriod('30d'), unit);
    assert.ok(ser.length >= 1);
    assert.strictEqual(ser.reduce((a, b) => a + b.revenue, 0), s.revenue);
  }
  const charts = require('../src/services/charts');
  const png = await charts.lineRevenue(await sales.series(sales.resolvePeriod('7d')), 'teste');
  assert.ok(png.length > 1000 && png[0] === 0x89);
  const d = await charts.doughnut(await sales.byCategory(sales.resolvePeriod('7d')), 'cat');
  assert.ok(d.length > 1000);
  const h = await sales.history({ limit: 2 });
  assert.strictEqual(h.total, 3); assert.strictEqual(h.rows.length, 2);
});

test('permissões: proprietário, cargos mapeados, capacidades configuráveis', async () => {
  const owner = { id: '1', guildOwnerId: '1', roles: [] };
  const atend = { id: '2', guildOwnerId: '1', roles: ['r-atend'] };
  const cliente = { id: '3', guildOwnerId: '1', roles: ['r-cli'] };
  await perms.setRoleLevel(GUILD, 'ATTENDANT', ['r-atend']);
  await perms.setRoleLevel(GUILD, 'CUSTOMER', ['r-cli']);
  assert.ok(await perms.can(GUILD, owner, 'config.manage'));
  assert.ok(await perms.can(GUILD, atend, 'tickets.manage'));
  assert.ok(!(await perms.can(GUILD, atend, 'payment.approve')), 'atendente não aprova pagamento');
  assert.ok(!(await perms.can(GUILD, cliente, 'panel.access')));
  await config.setConfig(GUILD, 'permissions', { 'payment.approve': ['ADMIN', 'MANAGER', 'ATTENDANT'] }, '1');
  assert.ok(await perms.can(GUILD, atend, 'payment.approve'));
  await assert.rejects(perms.assertCan(GUILD, cliente, 'sales.view'), /permissão/);
});

test('configuração persiste e é auditada', async () => {
  await config.setConfig(GUILD, 'pix_key', 'nova@chave', '1');
  config.clearCache();
  assert.strictEqual((await config.getConfig(GUILD)).pix_key, 'nova@chave');
  await config.setConfig(GUILD, 'panels', { adminMessageId: '555' }, '1');
  config.clearCache();
  const c = await config.getConfig(GUILD);
  assert.strictEqual(c.panels.adminMessageId, '555');
  assert.strictEqual(c.panels.publicMessageId, null);
  const a = await db.query("SELECT COUNT(*)::int n FROM audit_logs WHERE action='config.update'");
  assert.ok(a.rows[0].n >= 2);
});

test('avisos: prévia, cooldown anti-spam e bloqueio de duplicados', async () => {
  const a = await ann.createDraft({ guildId: GUILD, authorId: 'x', type: 'general', title: 'T', description: 'D', color: 'ffd400' });
  await assert.rejects(ann.reserveSend(a.id, 'x'), /canal/);
  await ann.updateDraft(a.id, 'x', { channel_id: '123', audience: 'everyone' });
  const [r1, r2] = await Promise.allSettled([ann.reserveSend(a.id, 'x'), ann.reserveSend(a.id, 'x')]);
  assert.strictEqual([r1, r2].filter((r) => r.status === 'fulfilled').length, 1);
  await ann.markSent(a.id, 'm1', 'x');
  const b = await ann.createDraft({ guildId: GUILD, authorId: 'x', type: 'general', title: 'T2', description: 'D' });
  await ann.updateDraft(b.id, 'x', { channel_id: '123' });
  await assert.rejects(ann.reserveSend(b.id, 'x'), /Aguarde/);
  await assert.rejects(ann.createDraft({ guildId: GUILD, authorId: 'x', type: 'general', title: 'T', description: 'D', imageUrl: 'ftp://x' }), /URL/);
});

test('ações pendentes só podem ser confirmadas uma vez e pelo autor', async () => {
  const id = await pending.createPending('mod', 'u1', { a: 1 });
  await assert.rejects(pending.consumePending(id, 'mod', 'u2'), /expirou/);
  const [a, b] = await Promise.allSettled([pending.consumePending(id, 'mod', 'u1'), pending.consumePending(id, 'mod', 'u1')]);
  assert.strictEqual([a, b].filter((r) => r.status === 'fulfilled').length, 1);
});
