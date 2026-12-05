const db = require('../db/pool');
const env = require('../config/env');
const { getConfig } = require('./config');

const LEVELS = ['OWNER', 'ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR', 'CUSTOMER', 'PARTNER'];
const STAFF_LEVELS = ['OWNER', 'ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR'];
const LEVEL_LABELS = {
  OWNER: 'Proprietário', ADMIN: 'Administrador', MANAGER: 'Gerente comercial', ATTENDANT: 'Atendente',
  MODERATOR: 'Moderador', CUSTOMER: 'Cliente', PARTNER: 'Parceiro',
};

/** Capacidades e níveis padrão. OWNER sempre tem acesso a tudo (não pode ser removido). */
const CAPABILITIES = {
  'panel.access':        { label: 'Acessar o /painel',            levels: ['ADMIN', 'MANAGER', 'ATTENDANT', 'MODERATOR'] },
  'sales.view':          { label: 'Ver vendas e relatórios',      levels: ['ADMIN', 'MANAGER'] },
  'catalog.manage':      { label: 'Gerenciar catálogo',           levels: ['ADMIN', 'MANAGER'] },
  'payment.approve':     { label: 'Aprovar pagamentos',           levels: ['ADMIN', 'MANAGER'] },
  'tickets.manage':      { label: 'Gerenciar tickets',            levels: ['ADMIN', 'MANAGER', 'ATTENDANT'] },
  'quote.set':           { label: 'Definir orçamentos',           levels: ['ADMIN', 'MANAGER'] },
  'promotions.manage':   { label: 'Gerenciar promoções e cupons', levels: ['ADMIN', 'MANAGER'] },
  'moderation.use':      { label: 'Aplicar punições',             levels: ['ADMIN', 'MODERATOR'] },
  'moderation.logs':     { label: 'Ver histórico de moderação',   levels: ['ADMIN', 'MODERATOR'] },
  'announcements.send':  { label: 'Enviar avisos',                levels: ['ADMIN', 'MANAGER'] },
  'announcements.everyone': { label: 'Mencionar @everyone',       levels: ['ADMIN'] },
  'config.manage':       { label: 'Alterar configurações',        levels: ['ADMIN'] },
};

async function getRoleMappings(guildId) {
  const { rows } = await db.query('SELECT role_id, level FROM staff_roles WHERE guild_id = $1', [guildId]);
  return rows;
}

/**
 * Resolve os níveis de um membro.
 * member: GuildMember (ou objeto { id, roles: string[] , guildOwnerId })
 */
async function resolveLevels(guildId, member) {
  const levels = new Set();
  if (!member) return levels;
  const id = member.id || member.user?.id;
  const ownerId = member.guild?.ownerId || member.guildOwnerId;
  if (env.OWNER_IDS.includes(id) || (ownerId && ownerId === id)) levels.add('OWNER');
  const roleIds = Array.isArray(member.roles) ? member.roles
    : member.roles?.cache ? [...member.roles.cache.keys()] : [];
  for (const m of await getRoleMappings(guildId)) if (roleIds.includes(m.role_id)) levels.add(m.level);
  return levels;
}

async function capabilityLevels(guildId, capability) {
  const cfg = await getConfig(guildId);
  const custom = cfg.permissions && cfg.permissions[capability];
  return Array.isArray(custom) ? custom : (CAPABILITIES[capability]?.levels || []);
}

async function can(guildId, member, capability) {
  if (!CAPABILITIES[capability]) throw new Error(`Capacidade desconhecida: ${capability}`);
  const levels = await resolveLevels(guildId, member);
  if (levels.has('OWNER')) return true;
  const allowed = await capabilityLevels(guildId, capability);
  return allowed.some((l) => levels.has(l));
}

async function isStaff(guildId, member) {
  const levels = await resolveLevels(guildId, member);
  return STAFF_LEVELS.some((l) => levels.has(l));
}

class PermissionError extends Error {
  constructor(msg = 'Você não tem permissão para executar esta ação.') { super(msg); this.name = 'PermissionError'; this.userFacing = true; }
}

async function assertCan(guildId, member, capability) {
  if (!(await can(guildId, member, capability))) {
    throw new PermissionError(`🚫 Você não tem permissão para: **${CAPABILITIES[capability].label}**.`);
  }
}

async function setRoleLevel(guildId, level, roleIds) {
  if (!LEVELS.includes(level)) throw new Error('Nível inválido');
  await db.tx(async (c) => {
    await c.query('DELETE FROM staff_roles WHERE guild_id = $1 AND level = $2', [guildId, level]);
    for (const r of roleIds) await c.query('INSERT INTO staff_roles (guild_id, role_id, level) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [guildId, r, level]);
  });
}

async function rolesForLevel(guildId, level) {
  const { rows } = await db.query('SELECT role_id FROM staff_roles WHERE guild_id = $1 AND level = $2', [guildId, level]);
  return rows.map((r) => r.role_id);
}

module.exports = {
  LEVELS, STAFF_LEVELS, LEVEL_LABELS, CAPABILITIES, resolveLevels, can, assertCan, isStaff,
  capabilityLevels, setRoleLevel, rolesForLevel, PermissionError,
};
