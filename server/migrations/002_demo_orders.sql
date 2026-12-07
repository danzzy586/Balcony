CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  mode INTEGER NOT NULL CHECK(mode IN (1,2)),
  items TEXT NOT NULL,
  total INTEGER NOT NULL CHECK(total >= 0),
  created_at TEXT NOT NULL
);
CREATE INDEX orders_guest ON orders(guest_id,created_at DESC);
