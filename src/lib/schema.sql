-- PRESSING data model. SQLite for local dev; maps 1:1 onto Postgres.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'fan' CHECK (role IN ('fan','artist','admin')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,               -- sha256 of the cookie token
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS artists (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT,
  tagline TEXT,
  bio TEXT,
  statement TEXT,
  genres TEXT NOT NULL DEFAULT '[]',          -- JSON array
  accent TEXT NOT NULL DEFAULT '#d9a441',
  portrait TEXT NOT NULL DEFAULT '{}',        -- JSON: generative portrait spec or {url}
  cover TEXT NOT NULL DEFAULT '{}',
  socials TEXT NOT NULL DEFAULT '{}',         -- JSON {instagram, x, youtube, website}
  featured_release_id TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  country TEXT,                                -- ISO 3166 alpha-2
  website TEXT,
  status TEXT NOT NULL DEFAULT 'active',       -- active | suspended
  featured INTEGER NOT NULL DEFAULT 0,         -- admin-curated
  verification TEXT NOT NULL DEFAULT 'none',   -- none | requested | verified | rejected
  onboarded INTEGER NOT NULL DEFAULT 0,
  payout_method TEXT,                          -- bank | mobile_money
  payout_details TEXT,                         -- JSON (masked in UI)
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS releases (
  id TEXT PRIMARY KEY,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('album','ep','single','instrumental','bundle')),
  genre TEXT NOT NULL,
  description TEXT,
  credits TEXT,
  release_date TEXT NOT NULL,
  artwork TEXT NOT NULL DEFAULT '{}',          -- JSON: generative spec or {url}
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unpublished')),
  exclusive INTEGER NOT NULL DEFAULT 0,        -- not available on streaming
  featured INTEGER NOT NULL DEFAULT 0,
  track_price_cents INTEGER,                   -- price per individual track (null = album only)
  moderation TEXT NOT NULL DEFAULT 'approved', -- approved | pending | rejected | removed
  moderation_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_releases_artist ON releases(artist_id);
CREATE INDEX IF NOT EXISTS idx_releases_genre ON releases(genre, status);

CREATE TABLE IF NOT EXISTS tracks (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  bonus INTEGER NOT NULL DEFAULT 0,            -- only in deluxe/exclusive editions
  preview_key TEXT,                            -- storage key of public preview clip
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tracks_release ON tracks(release_id, position);

-- Private deliverable files. Never publicly addressable.
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  track_id TEXT REFERENCES tracks(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('audio','instrumental','booklet','artwork','video','extra')),
  format TEXT NOT NULL,                        -- mp3 | wav | flac | pdf | png | zip ...
  label TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  bytes INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT
);
CREATE INDEX IF NOT EXISTS idx_files_release ON files(release_id);

CREATE TABLE IF NOT EXISTS editions (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  code TEXT NOT NULL,                          -- standard | deluxe | exclusive
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  pay_what_you_want INTEGER NOT NULL DEFAULT 0,
  formats TEXT NOT NULL DEFAULT '["mp3"]',     -- JSON: audio formats included
  includes TEXT NOT NULL DEFAULT '[]',         -- JSON: human-readable perks
  file_kinds TEXT NOT NULL DEFAULT '["audio"]',-- JSON: file kinds unlocked
  include_bonus INTEGER NOT NULL DEFAULT 0,
  limit_qty INTEGER,                           -- null = unlimited
  sold_qty INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL DEFAULT 0,
  UNIQUE (release_id, code)
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT,
  country TEXT,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  number TEXT NOT NULL UNIQUE,                 -- human-friendly e.g. PR-7F3K2Q
  customer_id TEXT NOT NULL REFERENCES customers(id),
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed','refunded','cancelled')),
  currency TEXT NOT NULL DEFAULT 'USD',
  subtotal_cents INTEGER NOT NULL,
  total_cents INTEGER NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  access_key_hash TEXT NOT NULL,               -- hash of the guest library key
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status, paid_at);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  release_id TEXT NOT NULL REFERENCES releases(id),
  artist_id TEXT NOT NULL REFERENCES artists(id),
  edition_id TEXT REFERENCES editions(id),
  track_id TEXT REFERENCES tracks(id),         -- set for single-track purchases
  title TEXT NOT NULL,
  unit_cents INTEGER NOT NULL,
  artist_cents INTEGER NOT NULL,               -- artist share after platform fee
  commission_bps INTEGER NOT NULL DEFAULT 1000,-- commission rate locked in at sale time
  format TEXT NOT NULL DEFAULT 'mp3'
);
CREATE INDEX IF NOT EXISTS idx_items_artist ON order_items(artist_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  status TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  raw TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_ref ON payments(provider, provider_ref);

-- What a customer owns. Created ONLY when a payment is verified.
CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  release_id TEXT NOT NULL REFERENCES releases(id),
  edition_id TEXT REFERENCES editions(id),
  track_id TEXT REFERENCES tracks(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_ent_customer ON entitlements(customer_id);

CREATE TABLE IF NOT EXISTS downloads (
  id TEXT PRIMARY KEY,
  entitlement_id TEXT NOT NULL REFERENCES entitlements(id) ON DELETE CASCADE,
  file_id TEXT,                                -- null for zip bundles
  bundle TEXT,
  ip_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_downloads_ent ON downloads(entitlement_id, file_id);

CREATE TABLE IF NOT EXISTS follows (
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (customer_id, artist_id)
);

CREATE TABLE IF NOT EXISTS wishlist (
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  release_id TEXT NOT NULL REFERENCES releases(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (customer_id, release_id)
);

-- Lightweight first-party analytics (no third-party trackers)
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,                          -- view | preview | add_to_cart | checkout | purchase
  artist_id TEXT,
  release_id TEXT,
  country TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events ON events(artist_id, type, created_at);

-- ── Marketplace ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS genres (
  name TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0
);

-- Artist withdrawals. Requests are real records; the money transfer itself is
-- performed by a payout provider (not yet connected — admins mark them paid).
CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY,
  artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
  amount_cents INTEGER NOT NULL,
  method TEXT NOT NULL,
  destination TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','paid','rejected')),
  reference TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  processed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_payouts_artist ON payouts(artist_id, status);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  release_id TEXT REFERENCES releases(id) ON DELETE CASCADE,
  artist_id TEXT REFERENCES artists(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  email TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Admin actions are recorded for accountability.
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  action TEXT NOT NULL,
  target TEXT,
  details TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
