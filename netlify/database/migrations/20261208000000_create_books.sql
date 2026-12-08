CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  owner_token TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Nossa História',
  phrase TEXT NOT NULL DEFAULT 'Cada página, um pedaço de nós.',
  person_a TEXT NOT NULL DEFAULT '',
  person_b TEXT NOT NULL DEFAULT '',
  met_date TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL DEFAULT '',
  dedication TEXT NOT NULL DEFAULT '',
  end_message TEXT NOT NULL DEFAULT '',
  signature TEXT NOT NULL DEFAULT '',
  cover_image TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL DEFAULT 'classico',
  password_hash TEXT NOT NULL DEFAULT '',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  music_data TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS book_pages (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  type TEXT NOT NULL DEFAULT 'text',
  title TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  image_data TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_book_pages_book_id_pos ON book_pages (book_id, position);
