-- Tables for Women Safety App. server.js runs this file when it starts.
CREATE TABLE IF NOT EXISTS contacts (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  relation TEXT NOT NULL,
  phone    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS status (
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  message      TEXT NOT NULL,             -- what contacts would get
  sharing      INTEGER NOT NULL CHECK (sharing IN (0, 1)),
  alert_time   TEXT,                      -- empty when no alert is active
  alert_reason TEXT,
  check_in_due INTEGER NOT NULL           -- milliseconds, 0 when no timer runs
);
CREATE TABLE IF NOT EXISTS alert_log (
  id       INTEGER PRIMARY KEY,
  day      TEXT NOT NULL,
  time     TEXT NOT NULL,
  reason   TEXT NOT NULL,
  contacts INTEGER NOT NULL CHECK (contacts >= 0)
);
