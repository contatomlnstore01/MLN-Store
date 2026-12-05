/* Simulador mínimo da API do discord.js usado pelos handlers, para testes ponta a ponta sem rede. */
const { MessageFlags, PermissionFlagsBits, ChannelType } = require('discord.js');

let seq = 500000000000000000n;
const sid = () => String(++seq);

function toJSONDeep(payload) {
  // Força a validação dos builders do discord.js (lança erro se algo for inválido)
  const out = { ...payload };
  if (payload.embeds) out.embeds = payload.embeds.map((e) => (e.toJSON ? e.toJSON() : e));
  if (payload.components) out.components = payload.components.map((c) => (c.toJSON ? c.toJSON() : c));
  return out;
}

class FakeRole {
  constructor(id, position) { this.id = id; this.position = position; }
  comparePositionTo(other) { return this.position - other.position; }
}

function perms(all = true, set = []) {
  return { has: (p) => all || [].concat(p).every((x) => set.includes(x)) };
}

class FakeUser {
  constructor(id, username) { this.id = id; this.username = username; this.tag = username; this.bot = false; this.dms = []; this.dmFails = false; }
  async send(p) { if (this.dmFails) throw new Error('Cannot send messages to this user'); this.dms.push(toJSONDeep(p)); }
  displayAvatarURL() { return 'https://cdn.discordapp.com/embed/avatars/0.png'; }
}

class FakeMember {
  constructor(guild, user, { roles = [], position = 1, perms: p = true } = {}) {
    this.guild = guild; this.user = user; this.id = user.id; this.displayName = user.username;
    this._roles = roles; this.position = position;
    this.permissions = typeof p === 'object' ? p : perms(p);
    this.timeouts = []; this.kicked = false;
    this.moderatable = true; this.kickable = true; this.bannable = true;
    const self = this;
    this.roles = {
      get cache() { return new Map(self._roles.map((r) => [r, true])); },
      get highest() { return new FakeRole('h', self.position); },
      add: async (ids) => { self._roles.push(...[].concat(ids)); },
    };
  }
  async timeout(ms, reason) { this.timeouts.push({ ms, reason }); }
  async kick(reason) { this.kicked = reason; this.guild._members.delete(this.id); }
}

class FakeMessage {
  constructor(channel, payload, flags = 0) {
    this.id = sid(); this.channel = channel; this.channelId = channel.id; this.flags = { has: (f) => (flags & f) === f };
    this.payload = toJSONDeep(payload); this.deleted = false; this.pinned = false;
    this.url = `https://discord.com/channels/${channel.guild.id}/${channel.id}/${this.id}`;
  }
  async edit(p) { this.payload = toJSONDeep(p); return this; }
  async delete() { this.deleted = true; this.channel._messages.delete(this.id); }
  async pin() { this.pinned = true; }
}

class FakeChannel {
  constructor(guild, { name, type = ChannelType.GuildText, parent, permissionOverwrites = [], publicView = true }) {
    this.guild = guild; this.id = sid(); this.name = name; this.type = type; this.parentId = parent || null;
    this.overwrites = permissionOverwrites; this.publicView = publicView; this._messages = new Map(); this.deleted = false;
    const self = this;
    this.messages = { fetch: async (id) => { const m = self._messages.get(id); if (!m) throw new Error('Unknown Message'); return m; } };
    this.permissionOverwrites = { edit: async (id, p) => { self.overwrites.push({ id, allow: p }); } };
  }
  isTextBased() { return this.type !== ChannelType.GuildCategory; }
  isThread() { return false; }
  toString() { return `<#${this.id}>`; }
  permissionsFor(target) {
    if (target.id === this.guild.roles.everyone.id) {
      const deny = this.overwrites.find((o) => o.id === target.id && [].concat(o.deny || []).includes(PermissionFlagsBits.ViewChannel));
      return perms(false, this.publicView && !deny ? [PermissionFlagsBits.ViewChannel] : []);
    }
    return perms(true);
  }
  canView(userId, roleIds = []) {
    const ev = this.overwrites.find((o) => o.id === this.guild.roles.everyone.id);
    const everyoneDenied = ev && [].concat(ev.deny || []).includes(PermissionFlagsBits.ViewChannel);
    if (!everyoneDenied) return true;
    return this.overwrites.some((o) => (o.id === userId || roleIds.includes(o.id)) && (Array.isArray(o.allow) ? o.allow.includes(PermissionFlagsBits.ViewChannel) : o.allow?.ViewChannel));
  }
  async send(p) { const m = new FakeMessage(this, p); this._messages.set(m.id, m); return m; }
  async delete() { this.deleted = true; this.guild._channels.delete(this.id); }
  get lastMessage() { return [...this._messages.values()].pop(); }
}

class FakeGuild {
  constructor({ id, ownerId }) {
    this.id = id; this.ownerId = ownerId; this.name = 'MLN Store';
    this._members = new Map(); this._channels = new Map(); this._bans = new Map(); this.commandsSet = null;
    const self = this;
    this.roles = { everyone: { id }, cache: new Map() };
    this.client = { users: { fetch: async (uid) => { const u = self._users.get(uid); if (!u) throw new Error('Unknown User'); return u; } }, user: { id: 'bot' } };
    this._users = new Map();
    this.members = {
      me: null,
      fetch: async (uid) => { const m = self._members.get(uid); if (!m) throw new Error('Unknown Member'); return m; },
    };
    this.channels = {
      cache: this._channels,
      fetch: async (cid) => { const c = self._channels.get(cid); if (!c) throw new Error('Unknown Channel'); return c; },
      create: async (opts) => { const c = new FakeChannel(self, opts); self._channels.set(c.id, c); return c; },
    };
    this.bans = {
      create: async (uid, o) => { self._bans.set(uid, o); self._members.delete(uid); },
      remove: async (uid) => { if (!self._bans.has(uid)) { const e = new Error('Unknown Ban'); e.code = 10026; throw e; } self._bans.delete(uid); },
      fetch: async (uid) => { if (!self._bans.has(uid)) throw new Error('Unknown Ban'); return self._bans.get(uid); },
    };
    this.commands = { set: async (c) => { self.commandsSet = c; } };
  }
  addUser(username, { member = true, roles = [], position = 1, perms: p = true } = {}) {
    const u = new FakeUser(sid(), username);
    this._users.set(u.id, u);
    if (member) this._members.set(u.id, new FakeMember(this, u, { roles, position, perms: p }));
    return { user: u, member: this._members.get(u.id) };
  }
  setBot() {
    const { user, member } = this.addUser('MLN Assistant', { position: 100 });
    this.members.me = member; this.client.user = user; return member;
  }
  textChannel(name, isPrivate = false) {
    const c = new FakeChannel(this, { name, publicView: !isPrivate });
    if (isPrivate) c.overwrites.push({ id: this.id, deny: [PermissionFlagsBits.ViewChannel] });
    this._channels.set(c.id, c); return c;
  }
}

/** Cria uma interação simulada. kind: command | button | select | modal */
function interaction(guild, { kind, user, member, channel, customId, values, fields, message, commandName }) {
  const log = [];
  const i = {
    log, guild, guildId: guild.id, channel, channelId: channel.id, user, member, customId, values, commandName,
    client: guild.client, message, deferred: false, replied: false, modal: null,
    inGuild: () => true, isRepliable: () => true,
    isChatInputCommand: () => kind === 'command', isMessageComponent: () => kind === 'button' || kind === 'select',
    isModalSubmit: () => kind === 'modal', isFromMessage: () => kind === 'modal' && !!message,
    isAnySelectMenu: () => kind === 'select',
    fields: { getTextInputValue: (k) => { if (!(k in (fields || {}))) throw new Error(`campo ${k} ausente`); return fields[k]; } },
    async reply(p) { i.replied = true; const eph = p.flags === MessageFlags.Ephemeral || p.flags === 64; const m = new FakeMessage(channel, p, eph ? MessageFlags.Ephemeral : 0); log.push({ type: 'reply', ephemeral: eph, msg: m }); if (!eph) channel._messages.set(m.id, m); i.lastReplyMsg = m; return m; },
    async update(p) { i.replied = true; await message.edit(p); log.push({ type: 'update', msg: message }); return message; },
    async deferReply(o) { i.deferred = true; i.lastReplyMsg = new FakeMessage(channel, {}, (o?.flags & 64) ? 64 : 0); log.push({ type: 'deferReply' }); },
    async deferUpdate() { i.deferred = true; log.push({ type: 'deferUpdate' }); },
    async editReply(p) { const target = i.lastReplyMsg || message; await target.edit(p); log.push({ type: 'editReply', msg: target }); return target; },
    async followUp(p) { const eph = p.flags === 64; const m = new FakeMessage(channel, p, eph ? 64 : 0); log.push({ type: 'followUp', ephemeral: eph, msg: m }); return m; },
    async showModal(m) { i.replied = true; i.modal = m.toJSON(); log.push({ type: 'modal', modal: i.modal }); },
  };
  return i;
}

/** Retorna o texto completo (embeds) da última resposta registrada. */
function lastText(i) {
  const e = i.log.filter((x) => x.msg).pop();
  if (!e) return '';
  return JSON.stringify(e.msg.payload);
}

function findComponent(payload, pred) {
  for (const r of payload.components || []) for (const c of r.components || []) if (pred(c)) return c;
  return null;
}

module.exports = { FakeGuild, interaction, lastText, findComponent, sid, FakeMessage };
