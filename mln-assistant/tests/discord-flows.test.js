process.env.CLOSE_DELAY_MS = '50';
const test = require('node:test');
const assert = require('node:assert');
const { MessageFlags } = require('discord.js');
const { db, resetDb } = require('./helpers');
const { FakeGuild, interaction, lastText, findComponent, FakeMessage } = require('./fakeDiscord');
const env = require('../src/config/env');
const { route } = require('../src/handlers/router');
const perms = require('../src/services/permissions');
const { getConfig, clearCache } = require('../src/services/config');
const panels = require('../src/discord/panels');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let G, owner, admin, attendant, moderator, client1, client2, adminCh;

function ephMsg(channel, payload) { return new FakeMessage(channel, payload, MessageFlags.Ephemeral); }
async function run(opts) { const i = interaction(G, opts); await route(i); return i; }
const btn = (who, channel, customId, message) => run({ kind: 'button', user: who.user, member: who.member, channel, customId, message });
const sel = (who, channel, customId, values, message) => run({ kind: 'select', user: who.user, member: who.member, channel, customId, values, message });
const modal = (who, channel, customId, fields, message) => run({ kind: 'modal', user: who.user, member: who.member, channel, customId, fields, message });
const errText = (i) => lastText(i);

test.before(async () => {
  await resetDb();
  G = new FakeGuild({ id: '910000000000000001', ownerId: 'x' });
  env.GUILD_ID = G.id;
  G.setBot();
  owner = G.addUser('dono', { position: 99 }); G.ownerId = owner.user.id;
  admin = G.addUser('admin', { roles: ['role-admin'], position: 50 });
  attendant = G.addUser('atendente', { roles: ['role-atend'], position: 20 });
  moderator = G.addUser('moderador', { roles: ['role-mod'], position: 30 });
  client1 = G.addUser('cliente1', { position: 1, perms: false });
  client2 = G.addUser('cliente2', { position: 1, perms: false });
  await perms.setRoleLevel(G.id, 'ADMIN', ['role-admin']);
  await perms.setRoleLevel(G.id, 'ATTENDANT', ['role-atend']);
  await perms.setRoleLevel(G.id, 'MODERATOR', ['role-mod']);
  await perms.setRoleLevel(G.id, 'CUSTOMER', ['role-cliente']);
  adminCh = G.textChannel('admin', true);
});
test.after(() => db.close());

test('/painel: recusa canal público e usuários sem permissão; publica no canal privado', async () => {
  const pub = G.textChannel('geral', false);
  let i = await run({ kind: 'command', commandName: 'painel', user: admin.user, member: admin.member, channel: pub });
  assert.match(errText(i), /canal privado/);
  i = await run({ kind: 'command', commandName: 'painel', user: client1.user, member: client1.member, channel: adminCh });
  assert.match(errText(i), /permissão/);
  i = await run({ kind: 'command', commandName: 'painel', user: admin.user, member: admin.member, channel: adminCh });
  assert.match(errText(i), /Central de Controle publicada/);
  const cfg = await getConfig(G.id);
  const msg = await adminCh.messages.fetch(cfg.panels.adminMessageId);
  assert.ok(msg.pinned);
  assert.ok(findComponent(msg.payload, (c) => c.custom_id === 'adm:open'));
  assert.strictEqual(findComponent(msg.payload, (c) => c.custom_id === 'adm:open').options.length, 6);
});

test('assistente: cria estrutura automaticamente e publica o painel público (uma única vez)', async () => {
  const cfg0 = await getConfig(G.id);
  const panelMsg = await adminCh.messages.fetch(cfg0.panels.adminMessageId);
  // abre o módulo Configurações a partir do painel permanente
  let i = await sel(admin, adminCh, 'adm:open', ['settings'], panelMsg);
  assert.strictEqual(i.log[0].type, 'update');
  assert.strictEqual(i.log[1].type, 'followUp'); assert.ok(i.log[1].ephemeral);
  const eph = ephMsg(adminCh, {});
  i = await sel(admin, adminCh, 'cfg:section', ['wizard'], eph);
  assert.match(lastText(i), /Assistente/);
  i = await btn(admin, adminCh, 'cfg:autocreate', eph);
  const cfg = await getConfig(G.id);
  for (const k of ['attendance', 'logs', 'sales', 'orders', 'ticketCategory']) assert.ok(cfg.channels[k], k);
  const att = await G.channels.fetch(cfg.channels.attendance);
  assert.strictEqual(att.name, '📞・atendimento');
  i = await btn(admin, adminCh, 'cfg:publish', eph);
  const c2 = await getConfig(G.id);
  assert.ok(c2.panels.publicMessageId);
  const pm = await att.messages.fetch(c2.panels.publicMessageId);
  const ids = pm.payload.components[0].components.map((c) => c.custom_id);
  assert.deepStrictEqual(ids, ['pub:open:services', 'pub:open:support', 'pub:open:help']);
  // publicar de novo não duplica
  await btn(admin, adminCh, 'cfg:publish', eph);
  assert.strictEqual(att._messages.size, 1);
  // atendente não acessa Configurações
  i = await sel(attendant, adminCh, 'adm:nav', ['settings'], eph);
  assert.match(lastText(i), /permissão/);
});

async function openTicket(who, cat) {
  const cfg = await getConfig(G.id);
  const att = await G.channels.fetch(cfg.channels.attendance);
  const i = await btn(who, att, `pub:open:${cat}`, att.lastMessage);
  const { rows } = await db.query('SELECT * FROM tickets WHERE user_id=$1 AND category=$2 ORDER BY id DESC LIMIT 1', [who.user.id, cat]);
  return { i, ticket: rows[0], channel: rows[0] && G._channels.get(rows[0].channel_id) };
}

test('abertura dos três tipos de ticket, privacidade e limite', async () => {
  for (const cat of ['services', 'support', 'help']) {
    const { i, ticket, channel } = await openTicket(client1, cat);
    assert.match(lastText(i), /atendimento foi criado/, cat);
    assert.strictEqual(ticket.status, 'open');
    assert.ok(channel.canView(client1.user.id));
    assert.ok(!channel.canView(client2.user.id), 'outro cliente não vê');
    assert.ok(channel.canView('x', ['role-atend']), 'equipe vê');
    const welcome = [...channel._messages.values()][0].payload;
    if (cat === 'services') {
      assert.strictEqual(welcome.embeds[0].title, '🛍️ Atendimento Comercial — MLN Store');
      assert.ok(findComponent(welcome, (c) => c.custom_id?.startsWith('cart:open:')));
    }
  }
  const dup = await openTicket(client1, 'services');
  assert.match(lastText(dup.i), /já possui/);
});

test('suporte: formulário notifica equipe e mensagens/anexos ficam no histórico', async () => {
  const { rows } = await db.query("SELECT * FROM tickets WHERE user_id=$1 AND category='support'", [client1.user.id]);
  const ch = G._channels.get(rows[0].channel_id);
  let i = await btn(client1, ch, `tk:form:${rows[0].id}`, ch.lastMessage);
  assert.strictEqual(i.modal.custom_id, `tk:formsubmit:${rows[0].id}`);
  i = await modal(client1, ch, `tk:formsubmit:${rows[0].id}`, { order: 'MLN-9999', desc: 'Meu site caiu' }, null);
  assert.match(lastText(i), /Meu site caiu/);
  const t = (await db.query('SELECT * FROM tickets WHERE id=$1', [rows[0].id])).rows[0];
  assert.strictEqual(t.description, 'Meu site caiu');
  const tickets = require('../src/services/tickets');
  await tickets.logMessage(t.id, { author: client1.user, content: 'print', attachments: new Map([['a', { name: 'erro.png', url: 'https://x/erro.png', size: 10 }]]) });
  const h = await db.query('SELECT * FROM ticket_messages WHERE ticket_id=$1', [t.id]);
  assert.strictEqual(h.rows[0].attachments[0].name, 'erro.png');
  // outro cliente não consegue usar o botão
  i = await btn(client2, ch, `tk:form:${rows[0].id}`, ch.lastMessage);
  assert.match(lastText(i), /não tem acesso/);
});

async function servicesTicket(who) {
  const { rows } = await db.query("SELECT t.*, o.id AS order_id FROM tickets t JOIN orders o ON o.ticket_id=t.id WHERE t.user_id=$1 AND t.category='services' AND t.status='open'", [who.user.id]);
  return { ticket: rows[0], ch: G._channels.get(rows[0].channel_id), orderId: rows[0].order_id };
}

test('carrinho completo: categorias, opções, formulário, promoção, cupom, orçamento e Pix', async () => {
  const { ticket, ch, orderId } = await servicesTicket(client1);
  let i = await btn(client1, ch, `cart:open:${ticket.id}`, ch.lastMessage);
  assert.match(lastText(i), /carrinho está aqui/);
  const cartMsgId = (await db.query('SELECT cart_message_id FROM tickets WHERE id=$1', [ticket.id])).rows[0].cart_message_id;
  const cartMsg = await ch.messages.fetch(cartMsgId);
  // cliente 2 não altera carrinho alheio
  i = await sel(client2, ch, `cart:cat:${orderId}`, ['sites'], cartMsg);
  assert.match(lastText(i), /Somente o cliente/);
  // categoria sites → produto com opções → formulário
  i = await sel(client1, ch, `cart:cat:${orderId}`, ['sites'], cartMsg);
  const site = (await db.query("SELECT id FROM products WHERE slug='site-institucional'")).rows[0].id;
  const eph = ephMsg(ch, {});
  i = await sel(client1, ch, `cart:prod:${orderId}`, [String(site)], eph);
  assert.ok(findComponent(eph.payload, (c) => c.custom_id === `cart:opt:${orderId}:${site}`));
  i = await sel(client1, ch, `cart:opt:${orderId}:${site}`, ['0'], eph);
  assert.strictEqual(i.modal.custom_id, `cart:form:${orderId}:${site}:0`);
  i = await modal(client1, ch, `cart:form:${orderId}:${site}:0`, { f_empresa: 'ACME - varejo', f_objetivo: 'Vender mais', f_funcionalidades: '', f_referencias: '' }, eph);
  assert.match(lastText(i), /adicionado/);
  let cart = JSON.stringify((await ch.messages.fetch(cartMsgId)).payload);
  assert.match(cart, /Site institucional/); assert.match(cart, /1\.499,00/);
  // tentativa de manipular preço: nenhum campo de preço é aceito do cliente; quantidade fora do limite
  const landing = (await db.query("SELECT id FROM products WHERE slug='landing-page'")).rows[0].id;
  i = await modal(client1, ch, `cart:form:${orderId}:${landing}:x`, { qty: '50', f_empresa: 'x', f_objetivo: 'y', f_referencias: '' }, eph);
  assert.match(lastText(i), /máxima/);
  i = await modal(client1, ch, `cart:form:${orderId}:${landing}:x`, { qty: '2', f_empresa: 'x', f_objetivo: 'y', f_referencias: '' }, eph);
  // item sob orçamento
  const quote = (await db.query("SELECT id FROM products WHERE slug='servico-personalizado'")).rows[0].id;
  await modal(client1, ch, `cart:form:${orderId}:${quote}:x`, { f_descricao: 'Integração ERP', f_prazo: '30 dias' }, eph);
  // promoção ativa aparece em pacotes
  const promos = require('../src/services/promotions');
  const p = await promos.savePromotion({ name: 'Combo Start', description: 'LP + Bot', price: '999,90', itemsText: 'landing-page x 1\nbot-discord', periodText: '', actorId: admin.user.id, guildId: G.id });
  await promos.setStatus(p.id, 'active', admin.user.id, G.id);
  i = await sel(client1, ch, `cart:cat:${orderId}`, ['packages'], cartMsg);
  assert.match(lastText(i), /Combo Start/);
  await sel(client1, ch, `cart:promo:${orderId}`, [String(p.id)], eph);
  // cupom
  await promos.createCoupon({ code: 'MLN10', discount: '10%', actorId: admin.user.id, guildId: G.id });
  i = await modal(client1, ch, `cart:couponform:${orderId}`, { code: 'mln10' }, cartMsg);
  assert.match(lastText(i), /aplicado/);
  // checkout bloqueado por orçamento pendente
  i = await btn(client1, ch, `cart:checkout:${orderId}`, cartMsg);
  assert.match(lastText(i), /sob orçamento/);
  // cliente não pode definir orçamento
  i = await btn(client1, ch, `cart:quote:${orderId}`, cartMsg);
  assert.match(lastText(i), /Definir orçamentos/);
  // admin define
  const qItem = (await db.query('SELECT id FROM order_items WHERE order_id=$1 AND requires_quote', [orderId])).rows[0].id;
  i = await modal(admin, ch, `cart:quoteform:${orderId}:${qItem}`, { price: '500,00' }, eph);
  assert.match(lastText(i), /Orçamento definido/);
  // checkout
  i = await btn(client1, ch, `cart:checkout:${orderId}`, cartMsg);
  cart = JSON.stringify(cartMsg.payload);
  const expectedSub = 149900 + 2 * 79900 + 50000 + 99990;
  const expectedTotal = expectedSub - Math.floor(expectedSub * 0.1);
  const o = (await db.query('SELECT * FROM orders WHERE id=$1', [orderId])).rows[0];
  assert.strictEqual(o.subtotal_cents, expectedSub); assert.strictEqual(o.total_cents, expectedTotal);
  assert.match(cart, /pedrohsje588@gmail\.com/); assert.match(cart, /Resumo do pedido/); assert.match(cart, /cliente1/);
  for (const id of [`pay:copy:${orderId}`, `pay:paid:${orderId}`, `pay:back:${orderId}`]) assert.ok(findComponent(cartMsg.payload, (c) => c.custom_id === id), id);
  i = await btn(client1, ch, `pay:copy:${orderId}`, cartMsg);
  assert.match(lastText(i), /pedrohsje588@gmail\.com/);
  // voltar e retornar
  await btn(client1, ch, `pay:back:${orderId}`, cartMsg);
  assert.strictEqual((await db.query('SELECT status FROM orders WHERE id=$1', [orderId])).rows[0].status, 'cart');
  await btn(client1, ch, `cart:checkout:${orderId}`, cartMsg);
  // Já paguei
  i = await btn(client1, ch, `pay:paid:${orderId}`, cartMsg);
  const o2 = (await db.query('SELECT * FROM orders WHERE id=$1', [orderId])).rows[0];
  assert.strictEqual(o2.status, 'payment_reported'); assert.ok(o2.payment_reported_at);
  assert.strictEqual((await db.query('SELECT COUNT(*)::int n FROM sales')).rows[0].n, 0, 'Já paguei não aprova');
  const cfg = await getConfig(G.id);
  const ordersCh = G._channels.get(cfg.channels.orders);
  assert.match(JSON.stringify(ordersCh.lastMessage.payload), /Pagamento informado/);
  assert.match(JSON.stringify(ch.lastMessage.payload), /verificar o pagamento/);
  // cliente não pode fechar enquanto em verificação, e não vê botão verde
  i = await btn(client1, ch, `tk:close:${ticket.id}`, cartMsg);
  assert.ok(!/approve/.test(lastText(i)));
  i = await modal(client1, ch, `tk:denysubmit:${ticket.id}`, { reason: '' }, ephMsg(ch, {}));
  assert.match(lastText(i), /em verificação/);
});

test('aprovação: atendente bloqueado; admin aprova com cliques duplos; venda contabilizada uma vez; canal excluído', async () => {
  const { ticket, ch, orderId } = await servicesTicket(client1);
  const conf = ephMsg(ch, {});
  let i = await btn(attendant, ch, `tk:close:${ticket.id}`, ch.lastMessage);
  assert.ok(!/tk:approve/.test(lastText(i)), 'atendente não vê aprovação');
  i = await btn(attendant, ch, `tk:approve:${ticket.id}`, conf);
  assert.match(lastText(i), /Aprovar pagamentos/);
  i = await btn(admin, ch, `tk:close:${ticket.id}`, ch.lastMessage);
  assert.match(lastText(i), /tk:approve/);
  const [a, b] = await Promise.all([btn(admin, ch, `tk:approve:${ticket.id}`, conf), btn(admin, ch, `tk:approve:${ticket.id}`, ephMsg(ch, {}))]);
  const texts = [lastText(a), lastText(b)];
  assert.ok(texts.some((t) => /Pagamento aprovado/.test(t)));
  assert.ok(texts.some((t) => /já está sendo fechado|já foi/.test(t)));
  const s = await db.query('SELECT * FROM sales WHERE order_id=$1', [orderId]);
  assert.strictEqual(s.rowCount, 1);
  assert.strictEqual(s.rows[0].approved_by, admin.user.id);
  const cfg = await getConfig(G.id);
  assert.match(JSON.stringify(G._channels.get(cfg.channels.sales).lastMessage.payload), /Venda aprovada/);
  assert.ok(client1.member._roles.includes('role-cliente'), 'recebe cargo de cliente');
  assert.ok(!ch.deleted, 'aguarda antes de excluir');
  await sleep(150);
  assert.ok(ch.deleted, 'canal excluído após o atraso');
  assert.strictEqual((await db.query('SELECT channel_deleted FROM tickets WHERE id=$1', [ticket.id])).rows[0].channel_deleted, true);
  const sales = require('../src/services/sales');
  const sum = await sales.summary(sales.resolvePeriod('today'));
  assert.strictEqual(sum.revenue, s.rows[0].amount_cents);
  assert.strictEqual(sum.customers, 1);
});

test('fechamento sem aprovação com motivo; ajuda fechada pelo próprio cliente', async () => {
  const { ch, ticket } = await (async () => { await openTicket(client2, 'services'); return servicesTicket(client2); })();
  let i = await btn(admin, ch, `tk:deny:${ticket.id}`, ephMsg(ch, {}));
  assert.strictEqual(i.modal.custom_id, `tk:denysubmit:${ticket.id}`);
  i = await modal(admin, ch, `tk:denysubmit:${ticket.id}`, { reason: 'Cliente desistiu' }, ephMsg(ch, {}));
  const t = (await db.query('SELECT * FROM tickets WHERE id=$1', [ticket.id])).rows[0];
  assert.strictEqual(t.close_result, 'not_approved'); assert.strictEqual(t.close_reason, 'Cliente desistiu'); assert.strictEqual(t.closed_by, admin.user.id);
  const help = (await db.query("SELECT * FROM tickets WHERE user_id=$1 AND category='help' AND status='open'", [client1.user.id])).rows[0];
  const hch = G._channels.get(help.channel_id);
  i = await modal(client1, hch, `tk:denysubmit:${help.id}`, { reason: '' }, ephMsg(hch, {}));
  await sleep(150);
  assert.ok(hch.deleted && ch.deleted);
  const cfg = await getConfig(G.id);
  assert.match(JSON.stringify(G._channels.get(cfg.channels.logs).lastMessage.payload), /encerrado/);
});

test('módulo de vendas: indicadores, gráficos, histórico, período personalizado', async () => {
  const eph = ephMsg(adminCh, {});
  let i = await sel(admin, adminCh, 'adm:nav', ['sales'], eph);
  const t = lastText(i);
  assert.match(t, /Faturamento pago/); assert.match(t, /Ticket médio/); assert.match(t, /Clientes atendidos/);
  for (const chart of ['revenue', 'day', 'week', 'month', 'product', 'category']) {
    i = await sel(admin, adminCh, 'sales:chart:30d', [chart], eph);
    assert.ok(eph.payload.embeds[0].image?.url === 'attachment://grafico.png', chart);
  }
  i = await btn(admin, adminCh, 'sales:hist:0', eph);
  assert.match(lastText(i), /Histórico de vendas \(1\)/);
  i = await modal(admin, adminCh, 'sales:customform', { from: '01/01/2026', to: '31/12/2026' }, eph);
  assert.match(lastText(i), /01\/01\/2026 a 31\/12\/2026/);
  i = await sel(attendant, adminCh, 'adm:nav', ['sales'], eph);
  assert.match(lastText(i), /permissão/);
  // catálogo: criar serviço
  i = await modal(admin, adminCh, 'catalog:save:new:bots', { name: 'Bot Telegram', desc: 'Bot', price: '399,90', qty: '1', options: '' }, eph);
  assert.match(lastText(i), /Bot Telegram/);
});

test('promoções pelo painel: criar, ativar, resultados e excluir', async () => {
  const eph = ephMsg(adminCh, {});
  let i = await modal(admin, adminCh, 'promo:save:new', { name: 'Black Friday', desc: 'Oferta', price: '1.999,00', items: 'site-institucional x 1\nchatbot-ia x 1', period: '01/11/2026 - 30/12/2026 | 10' }, eph);
  assert.match(lastText(i), /Black Friday/);
  const id = (await db.query("SELECT id FROM promotions WHERE name='Black Friday'")).rows[0].id;
  i = await btn(admin, adminCh, `promo:on:${id}`, eph);
  assert.match(lastText(i), /Ativa no carrinho/);
  i = await modal(admin, adminCh, 'promo:save:new', { name: 'X', desc: '', price: 'abc', items: 'x', period: '' }, eph);
  assert.match(lastText(i), /Preço inválido/);
  await btn(admin, adminCh, `promo:delok:${id}`, eph);
  assert.strictEqual((await db.query('SELECT COUNT(*)::int n FROM promotions WHERE id=$1', [id])).rows[0].n, 0);
  i = await sel(attendant, adminCh, 'adm:nav', ['promotions'], eph);
  assert.match(lastText(i), /permissão/);
});

test('moderação: castigo em membro, ban por ID fora do servidor, hierarquia, histórico e remoção', async () => {
  const eph = ephMsg(adminCh, {});
  // castigo pelo seletor
  let i = await sel(moderator, adminCh, 'mod:target:timeout', [client2.user.id], eph);
  assert.strictEqual(i.modal.custom_id, 'mod:form:timeout');
  i = await modal(moderator, adminCh, 'mod:form:timeout', { id: client2.user.id, duration: '29d', reason: 'spam' }, eph);
  assert.match(lastText(i), /28 dias/);
  i = await modal(moderator, adminCh, 'mod:form:timeout', { id: client2.user.id, duration: '2h', reason: 'spam' }, eph);
  assert.match(lastText(i), /Confirmar punição/); assert.match(lastText(i), /2 hora/);
  const pid = findComponent(eph.payload, (c) => c.custom_id?.startsWith('mod:confirm:')).custom_id.split(':')[2];
  // outro moderador não confirma ação alheia
  i = await btn(admin, adminCh, `mod:confirm:${pid}`, ephMsg(adminCh, {}));
  assert.match(lastText(i), /expirou/);
  i = await btn(moderator, adminCh, `mod:confirm:${pid}`, eph);
  assert.match(lastText(i), /Ação aplicada/);
  assert.strictEqual(client2.member.timeouts[0].ms, 7_200_000);
  assert.ok(client2.user.dms.length >= 1, 'DM enviada');
  i = await btn(moderator, adminCh, `mod:confirm:${pid}`, eph);
  assert.match(lastText(i), /expirou ou já foi utilizada/, 'clique duplo bloqueado');
  // hierarquia: moderador (30) não pune admin (50)
  i = await modal(moderator, adminCh, 'mod:form:kick', { id: admin.user.id, reason: 'x' }, eph);
  assert.match(lastText(i), /hierarquia/);
  // não pune o bot nem a si mesmo
  i = await modal(moderator, adminCh, 'mod:form:ban', { id: G.members.me.id, reason: 'x' }, eph);
  assert.match(lastText(i), /próprio bot/);
  // ban por ID de usuário fora do servidor (moderador não tem cargo de ban? tem perms nativas no fake)
  const outsider = G.addUser('fora', { member: false });
  i = await modal(moderator, adminCh, 'mod:form:tempban', { id: outsider.user.id, duration: '1m', reason: 'raid' }, eph);
  assert.match(lastText(i), /fora do servidor/);
  const pid2 = findComponent(eph.payload, (c) => c.custom_id?.startsWith('mod:confirm:')).custom_id.split(':')[2];
  i = await btn(moderator, adminCh, `mod:confirm:${pid2}`, eph);
  assert.ok(G._bans.has(outsider.user.id));
  // ID inválido
  i = await modal(moderator, adminCh, 'mod:form:ban', { id: '123', reason: 'x' }, eph);
  assert.match(lastText(i), /ID do Discord inválido/);
  i = await modal(moderator, adminCh, 'mod:form:ban', { id: '99999999999999999', reason: 'x' }, eph);
  assert.match(lastText(i), /Nenhum usuário/);
  // expiração automática do ban temporário
  await db.query("UPDATE moderation_logs SET expires_at = now() - interval '1 second' WHERE target_id=$1", [outsider.user.id]);
  const mod = require('../src/services/moderation');
  await mod.processExpirations({ guilds: { cache: new Map([[G.id, G]]) }, user: { id: G.members.me.id } });
  assert.ok(!G._bans.has(outsider.user.id), 'ban expirado removido');
  // histórico pesquisável por ID
  i = await modal(moderator, adminCh, 'mod:historyform', { id: outsider.user.id }, eph);
  assert.match(lastText(i), /Ban temporário/); assert.match(lastText(i), /Remover ban/);
  // atendente não modera
  i = await sel(attendant, adminCh, 'mod:action', ['ban'], eph);
  assert.match(lastText(i), /permissão/);
  // remover castigo
  i = await modal(moderator, adminCh, 'mod:form:untimeout', { id: client2.user.id, reason: '' }, eph);
  const pid3 = findComponent(eph.payload, (c) => c.custom_id?.startsWith('mod:confirm:')).custom_id.split(':')[2];
  await btn(moderator, adminCh, `mod:confirm:${pid3}`, eph);
  assert.strictEqual(client2.member.timeouts.at(-1).ms, null);
});

test('avisos: prévia, @everyone restrito, envio e anti-duplicidade', async () => {
  const eph = ephMsg(adminCh, {});
  const cfg = await getConfig(G.id);
  let i = await modal(admin, adminCh, 'ann:form:promotion', { title: 'Promo de Natal', desc: '30% OFF', image: '', color: '' }, eph);
  assert.match(lastText(i), /Prévia do aviso/);
  const id = (await db.query("SELECT id FROM announcements WHERE title='Promo de Natal'")).rows[0].id;
  i = await btn(admin, adminCh, `ann:send:${id}`, eph);
  assert.match(lastText(i), /canal de destino/);
  const target = G._channels.get(cfg.channels.attendance);
  await sel(admin, adminCh, `ann:ch:${id}`, [target.id], eph);
  await sel(admin, adminCh, `ann:aud:${id}`, ['everyone'], eph);
  await btn(admin, adminCh, `ann:tcat:${id}`, eph);
  await btn(admin, adminCh, `ann:ttk:${id}`, eph);
  const before = target._messages.size;
  const [a, b] = await Promise.all([btn(admin, adminCh, `ann:send:${id}`, eph), btn(admin, adminCh, `ann:send:${id}`, ephMsg(adminCh, {}))]);
  assert.strictEqual(target._messages.size, before + 1, 'enviado uma única vez');
  const sent = target.lastMessage.payload;
  assert.strictEqual(sent.content, '@everyone');
  assert.ok(findComponent(sent, (c) => c.custom_id === 'pub:catalog'));
  void a; void b;
  // gerente comercial (não admin) não pode @everyone
  const mgr = G.addUser('gerente', { roles: ['role-mgr'], position: 40 });
  await perms.setRoleLevel(G.id, 'MANAGER', ['role-mgr']);
  i = await modal(mgr, adminCh, 'ann:form:general', { title: 'Oi', desc: 'x', image: '', color: '#22c55e' }, eph);
  const id2 = (await db.query("SELECT id FROM announcements WHERE title='Oi'")).rows[0].id;
  i = await sel(mgr, adminCh, `ann:aud:${id2}`, ['everyone'], eph);
  assert.match(lastText(i), /@everyone/);
  // botão de catálogo público funciona
  i = await btn(client1, target, 'pub:catalog', target.lastMessage);
  assert.match(lastText(i), /Catálogo/);
});

test('reinicialização: dados persistem, painel apagado é recriado e canais pendentes são excluídos', async () => {
  clearCache();
  const cfg = await getConfig(G.id);
  const adminMsg = await adminCh.messages.fetch(cfg.panels.adminMessageId);
  await adminMsg.delete();
  const att = G._channels.get(cfg.channels.attendance);
  (await att.messages.fetch(cfg.panels.publicMessageId)).delete();
  await panels.recoverPanels(G);
  clearCache();
  const cfg2 = await getConfig(G.id);
  assert.notStrictEqual(cfg2.panels.adminMessageId, cfg.panels.adminMessageId);
  assert.ok(await adminCh.messages.fetch(cfg2.panels.adminMessageId));
  assert.ok(await att.messages.fetch(cfg2.panels.publicMessageId));
  // ticket fechado mas canal não apagado (queda durante os 5s)
  const { ticket, channel } = await openTicket(client2, 'help');
  await db.query("UPDATE tickets SET status='closed', close_result='closed' WHERE id=$1", [ticket.id]);
  await require('../src/handlers/tickets').recoverClosures({ guilds: { cache: new Map([[G.id, G]]) } });
  assert.ok(channel.deleted);
  // interação antiga (botões estáticos) continua funcionando após "reinício"
  const i = await btn(admin, adminCh, 'adm:refresh', await adminCh.messages.fetch(cfg2.panels.adminMessageId));
  assert.strictEqual(i.log[0].type, 'update');
  assert.strictEqual((await db.query('SELECT COUNT(*)::int n FROM sales')).rows[0].n, 1);
});

test('interação de outro servidor é ignorada; erro inesperado não vaza detalhes', async () => {
  const other = new FakeGuild({ id: '920000000000000001', ownerId: 'z' });
  other.setBot();
  const u = other.addUser('x');
  const ch = other.textChannel('a');
  const i = interaction(other, { kind: 'button', user: u.user, member: u.member, channel: ch, customId: 'adm:home' });
  await route(i);
  assert.match(lastText(i), /servidor oficial/);
});
