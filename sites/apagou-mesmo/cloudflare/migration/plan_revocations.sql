CREATE TABLE IF NOT EXISTS plan_revocations (
  member_id TEXT PRIMARY KEY REFERENCES members(id),
  last_grant INTEGER NOT NULL,
  revoked_by TEXT NOT NULL REFERENCES members(id),
  revoked_at INTEGER NOT NULL
);
