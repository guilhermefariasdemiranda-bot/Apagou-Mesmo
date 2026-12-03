CREATE TABLE IF NOT EXISTS login_events (
  id INTEGER PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  occurred_at INTEGER NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('password','google','email_link','migration'))
);
CREATE INDEX IF NOT EXISTS login_events_recent ON login_events(occurred_at DESC, id DESC);
