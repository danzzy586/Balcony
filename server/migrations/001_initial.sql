PRAGMA foreign_keys = ON;
CREATE TABLE guests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'Анна',
  phone TEXT NOT NULL DEFAULT '+7 (999) 123-45-67',
  birthday TEXT NOT NULL DEFAULT '',
  preferences TEXT NOT NULL DEFAULT '{}',
  notifications TEXT NOT NULL DEFAULT '{"booking":true,"events":false}',
  has_access INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE slots (date TEXT NOT NULL, time TEXT NOT NULL, zone TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity >= 0), blocked INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(date,time,zone));
CREATE TABLE bookings (id TEXT PRIMARY KEY, guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, date TEXT NOT NULL, time TEXT NOT NULL, zone TEXT NOT NULL, guests INTEGER NOT NULL CHECK(guests BETWEEN 1 AND 6), note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','cancelled')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(date,time,zone) REFERENCES slots(date,time,zone));
CREATE INDEX booking_slot ON bookings(date,time,zone,status);
CREATE INDEX booking_guest ON bookings(guest_id,status);
CREATE TABLE events (id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, place TEXT NOT NULL, capacity INTEGER NOT NULL CHECK(capacity>=0), price INTEGER, description TEXT NOT NULL, image TEXT NOT NULL);
CREATE TABLE registrations (id TEXT PRIMARY KEY, guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, event_id TEXT NOT NULL REFERENCES events(id), guests INTEGER NOT NULL CHECK(guests BETWEEN 1 AND 14), status TEXT NOT NULL CHECK(status IN ('confirmed','cancelled','waiting')), UNIQUE(guest_id,event_id));
CREATE INDEX event_seats ON registrations(event_id,status);
CREATE TABLE favorites (guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, item_id TEXT NOT NULL, PRIMARY KEY(guest_id,item_id));
CREATE TABLE choices (guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, mode INTEGER NOT NULL CHECK(mode IN (1,2)), items TEXT NOT NULL, PRIMARY KEY(guest_id,mode));
CREATE TABLE messages (id TEXT PRIMARY KEY, guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, sender TEXT NOT NULL CHECK(sender IN ('guest','demo')), body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE idempotency (guest_id TEXT NOT NULL REFERENCES guests(id) ON DELETE CASCADE, key TEXT NOT NULL, fingerprint TEXT NOT NULL, response TEXT NOT NULL, PRIMARY KEY(guest_id,key));
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL);
