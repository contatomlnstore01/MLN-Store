const db = require('../db/pool');
const { audit } = require('./audit');
const { UserError } = require('../utils/errors');

const CATEGORIES = [
  { id: 'sites', label: 'Desenvolvimento de sites', emoji: '🌐' },
  { id: 'landing', label: 'Landing Pages', emoji: '🚀' },
  { id: 'bots', label: 'Bots personalizados', emoji: '🤖' },
  { id: 'automations', label: 'Automações', emoji: '⚙️' },
  { id: 'ai', label: 'Soluções com inteligência artificial', emoji: '🧠' },
  { id: 'packages', label: 'Pacotes promocionais', emoji: '🔥' },
  { id: 'custom', label: 'Serviços personalizados', emoji: '🛠️' },
];
const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label || id;

async function listProducts({ category, includeInactive = false } = {}) {
  const params = [];
  let where = includeInactive ? 'TRUE' : 'active';
  if (category) { params.push(category); where += ` AND category = $${params.length}`; }
  const { rows } = await db.query(`SELECT * FROM products WHERE ${where} ORDER BY category, sort_order, id`, params);
  return rows;
}

async function getProduct(id, client = db) {
  const { rows } = await client.query('SELECT * FROM products WHERE id = $1', [id]);
  return rows[0] || null;
}

function slugify(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'produto';
}

/** Cria/edita produto a partir do formulário do painel. */
async function upsertProduct({ id, name, description, category, priceCents, requiresQuote, allowQuantity, maxQuantity, actorId, guildId }) {
  if (!name || name.length > 90) throw new UserError('Nome inválido (1–90 caracteres).');
  if (!CATEGORIES.some((c) => c.id === category) || category === 'packages') throw new UserError('Categoria inválida.');
  if (!requiresQuote && (priceCents === null || priceCents === undefined)) throw new UserError('Informe um preço ou marque como "sob orçamento".');
  const maxQ = Math.max(1, Math.min(100, maxQuantity || 1));
  if (id) {
    const before = await getProduct(id);
    if (!before) throw new UserError('Produto não encontrado.');
    const { rows } = await db.query(
      `UPDATE products SET name=$2, description=$3, category=$4, price_cents=$5, requires_quote=$6, allow_quantity=$7, max_quantity=$8, updated_at=now()
       WHERE id=$1 RETURNING *`,
      [id, name, description || '', category, requiresQuote ? null : priceCents, !!requiresQuote, !!allowQuantity, maxQ],
    );
    await audit({ guildId, actorId, action: 'product.update', entity: 'products', entityId: id, before, after: rows[0] });
    return rows[0];
  }
  let slug = slugify(name);
  const exists = await db.query('SELECT 1 FROM products WHERE slug=$1', [slug]);
  if (exists.rowCount) slug = `${slug}-${Date.now().toString(36)}`;
  const { rows } = await db.query(
    `INSERT INTO products (slug,name,description,category,price_cents,requires_quote,allow_quantity,max_quantity,form_fields)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [slug, name, description || '', category, requiresQuote ? null : priceCents, !!requiresQuote, !!allowQuantity, maxQ,
      JSON.stringify([{ id: 'detalhes', label: 'Detalhes do pedido', style: 'paragraph', required: false }])],
  );
  await audit({ guildId, actorId, action: 'product.create', entity: 'products', entityId: rows[0].id, after: rows[0] });
  return rows[0];
}

async function setProductActive(id, active, actorId, guildId) {
  const { rows } = await db.query('UPDATE products SET active=$2, updated_at=now() WHERE id=$1 RETURNING *', [id, active]);
  if (!rows[0]) throw new UserError('Produto não encontrado.');
  await audit({ guildId, actorId, action: active ? 'product.activate' : 'product.deactivate', entity: 'products', entityId: id });
  return rows[0];
}

module.exports = { CATEGORIES, categoryLabel, listProducts, getProduct, upsertProduct, setProductActive, slugify };
