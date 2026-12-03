CREATE TABLE IF NOT EXISTS plan_grants (
  reference TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES members(id),
  kind TEXT NOT NULL CHECK(kind IN ('pix','gift','coupon')),
  granted_by TEXT NOT NULL REFERENCES members(id),
  granted_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS plan_grants_member ON plan_grants(member_id,expires_at DESC);
