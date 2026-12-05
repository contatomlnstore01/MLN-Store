-- MLN Assistant — estrutura inicial
CREATE TABLE IF NOT EXISTS users (
  discord_id     VARCHAR(25) PRIMARY KEY,
  username       TEXT,
  first_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS server_config (
  guild_id     VARCHAR(25) NOT NULL,
  key          TEXT NOT NULL,
  value        JSONB NOT NULL,
  updated_by   VARCHAR(25),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (guild_id, key)
);

CREATE TABLE IF NOT EXISTS staff_roles (
  id         SERIAL PRIMARY KEY,
  guild_id   VARCHAR(25) NOT NULL,
  role_id    VARCHAR(25) NOT NULL,
  level      TEXT NOT NULL CHECK (level IN ('OWNER','ADMIN','MANAGER','ATTENDANT','MODERATOR','CUSTOMER','PARTNER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (guild_id, role_id, level)
);
CREATE INDEX IF NOT EXISTS idx_staff_roles_guild ON staff_roles(guild_id);

CREATE TABLE IF NOT EXISTS products (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  category      TEXT NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'service' CHECK (kind IN ('service','product')),
  price_cents   INTEGER CHECK (price_cents IS NULL OR price_cents >= 0),
  requires_quote BOOLEAN NOT NULL DEFAULT false,
  allow_quantity BOOLEAN NOT NULL DEFAULT false,
  max_quantity  INTEGER NOT NULL DEFAULT 1 CHECK (max_quantity >= 1),
  options       JSONB NOT NULL DEFAULT '[]',
  form_fields   JSONB NOT NULL DEFAULT '[]',
  active        BOOLEAN NOT NULL DEFAULT true,
  sort_order    INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (requires_quote OR price_cents IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category) WHERE active;

CREATE TABLE IF NOT EXISTS promotions (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  description  TEXT NOT NULL DEFAULT '',
  price_cents  INTEGER NOT NULL CHECK (price_cents >= 0),
  items        JSONB NOT NULL DEFAULT '[]',
  starts_at    TIMESTAMPTZ,
  ends_at      TIMESTAMPTZ,
  sales_limit  INTEGER CHECK (sales_limit IS NULL OR sales_limit > 0),
  sold_count   INTEGER NOT NULL DEFAULT 0 CHECK (sold_count >= 0),
  status       TEXT NOT NULL DEFAULT 'inactive' CHECK (status IN ('active','inactive','deleted')),
  created_by   VARCHAR(25),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS coupons (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  percent_off   INTEGER CHECK (percent_off IS NULL OR (percent_off > 0 AND percent_off <= 100)),
  amount_off_cents INTEGER CHECK (amount_off_cents IS NULL OR amount_off_cents > 0),
  max_uses      INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  used_count    INTEGER NOT NULL DEFAULT 0,
  expires_at    TIMESTAMPTZ,
  active        BOOLEAN NOT NULL DEFAULT true,
  created_by    VARCHAR(25),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((percent_off IS NULL) <> (amount_off_cents IS NULL))
);

CREATE SEQUENCE IF NOT EXISTS ticket_number_seq START 1;
CREATE TABLE IF NOT EXISTS tickets (
  id              SERIAL PRIMARY KEY,
  number          INTEGER NOT NULL UNIQUE DEFAULT nextval('ticket_number_seq'),
  guild_id        VARCHAR(25) NOT NULL,
  channel_id      VARCHAR(25) UNIQUE,
  user_id         VARCHAR(25) NOT NULL REFERENCES users(discord_id),
  category        TEXT NOT NULL CHECK (category IN ('services','support','help')),
  status          TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('opening','open','closing','closed')),
  claimed_by      VARCHAR(25),
  subject         TEXT,
  description     TEXT,
  related_order   TEXT,
  close_result    TEXT CHECK (close_result IN ('approved','not_approved','closed')),
  close_reason    TEXT,
  closed_by       VARCHAR(25),
  opened_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at       TIMESTAMPTZ,
  channel_deleted BOOLEAN NOT NULL DEFAULT false,
  cart_message_id VARCHAR(25),
  added_members   JSONB NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS idx_tickets_user_open ON tickets(user_id, category) WHERE status IN ('opening','open','closing');
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id          BIGSERIAL PRIMARY KEY,
  ticket_id   INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id   VARCHAR(25) NOT NULL,
  content     TEXT NOT NULL DEFAULT '',
  attachments JSONB NOT NULL DEFAULT '[]',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket ON ticket_messages(ticket_id);

CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1001;
CREATE TABLE IF NOT EXISTS orders (
  id              SERIAL PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,
  ticket_id       INTEGER NOT NULL UNIQUE REFERENCES tickets(id),
  user_id         VARCHAR(25) NOT NULL REFERENCES users(discord_id),
  status          TEXT NOT NULL DEFAULT 'cart' CHECK (status IN ('cart','awaiting_payment','payment_reported','approved','not_approved')),
  subtotal_cents  INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_cents >= 0),
  discount_cents  INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  total_cents     INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  coupon_id       INTEGER REFERENCES coupons(id),
  coupon_code     TEXT,
  pix_key         TEXT,
  checkout_at     TIMESTAMPTZ,
  payment_reported_at TIMESTAMPTZ,
  finalized_at    TIMESTAMPTZ,
  finalized_by    VARCHAR(25),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

CREATE TABLE IF NOT EXISTS order_items (
  id             SERIAL PRIMARY KEY,
  order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id     INTEGER REFERENCES products(id),
  promotion_id   INTEGER REFERENCES promotions(id),
  name           TEXT NOT NULL,
  category       TEXT NOT NULL,
  kind           TEXT NOT NULL,
  quantity       INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_cents INTEGER CHECK (unit_price_cents IS NULL OR unit_price_cents >= 0),
  requires_quote BOOLEAN NOT NULL DEFAULT false,
  option_label   TEXT,
  details        JSONB NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((product_id IS NULL) <> (promotion_id IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id            SERIAL PRIMARY KEY,
  order_id      INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  method        TEXT NOT NULL DEFAULT 'pix',
  amount_cents  INTEGER NOT NULL CHECK (amount_cents >= 0),
  status        TEXT NOT NULL CHECK (status IN ('reported','approved','rejected')),
  reported_at   TIMESTAMPTZ,
  decided_at    TIMESTAMPTZ,
  decided_by    VARCHAR(25),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales (
  id            SERIAL PRIMARY KEY,
  order_id      INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  user_id       VARCHAR(25) NOT NULL REFERENCES users(discord_id),
  amount_cents  INTEGER NOT NULL CHECK (amount_cents >= 0),
  approved_by   VARCHAR(25) NOT NULL,
  items_snapshot JSONB NOT NULL,
  approved_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sales_approved_at ON sales(approved_at);

CREATE TABLE IF NOT EXISTS moderation_logs (
  id           SERIAL PRIMARY KEY,
  guild_id     VARCHAR(25) NOT NULL,
  target_id    VARCHAR(25) NOT NULL,
  target_tag   TEXT,
  moderator_id VARCHAR(25) NOT NULL,
  action       TEXT NOT NULL CHECK (action IN ('timeout','mute','ban','tempban','kick','unban','untimeout')),
  reason       TEXT NOT NULL DEFAULT '',
  duration_ms  BIGINT,
  expires_at   TIMESTAMPTZ,
  result       TEXT NOT NULL,
  active       BOOLEAN NOT NULL DEFAULT false,
  dm_sent      BOOLEAN NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_modlogs_target ON moderation_logs(target_id);
CREATE INDEX IF NOT EXISTS idx_modlogs_expiry ON moderation_logs(expires_at) WHERE active;

CREATE TABLE IF NOT EXISTS pending_actions (
  id          UUID PRIMARY KEY,
  kind        TEXT NOT NULL,
  actor_id    VARCHAR(25) NOT NULL,
  payload     JSONB NOT NULL,
  consumed    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS announcements (
  id           SERIAL PRIMARY KEY,
  guild_id     VARCHAR(25) NOT NULL,
  author_id    VARCHAR(25) NOT NULL,
  type         TEXT NOT NULL,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  image_url    TEXT,
  color        TEXT,
  audience     TEXT NOT NULL DEFAULT 'none',
  audience_role_id VARCHAR(25),
  channel_id   VARCHAR(25),
  button_catalog BOOLEAN NOT NULL DEFAULT false,
  button_ticket  BOOLEAN NOT NULL DEFAULT false,
  content_hash TEXT,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sending','sent','cancelled','failed')),
  message_id   VARCHAR(25),
  sent_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_announcements_hash ON announcements(content_hash, sent_at);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  guild_id   VARCHAR(25),
  actor_id   VARCHAR(25),
  action     TEXT NOT NULL,
  entity     TEXT,
  entity_id  TEXT,
  before     JSONB,
  after      JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity, entity_id);
