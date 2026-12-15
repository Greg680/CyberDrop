-- database tables
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, -- Argon2id hash from secure-store
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS watchlist_items (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cve_id          VARCHAR(30) NOT NULL,
  summary         TEXT,
  severity        VARCHAR(20),
  cvss_score      NUMERIC(3,1),
  exploited       BOOLEAN NOT NULL DEFAULT FALSE,
  source_url      TEXT,
  status          VARCHAR(20) NOT NULL DEFAULT 'Open'
                  CHECK (status IN ('Open', 'In progress', 'Patched', 'Accepted risk')),
  affected_device TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, cve_id)
);

CREATE TABLE IF NOT EXISTS notes (
  id                SERIAL PRIMARY KEY,
  watchlist_item_id INTEGER NOT NULL REFERENCES watchlist_items(id) ON DELETE CASCADE,
  user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content           TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
