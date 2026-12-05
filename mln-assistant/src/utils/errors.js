class UserError extends Error {
  constructor(msg) { super(msg); this.name = 'UserError'; this.userFacing = true; }
}
module.exports = { UserError };
