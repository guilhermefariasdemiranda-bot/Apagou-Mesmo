CREATE TABLE IF NOT EXISTS members(
 id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL COLLATE NOCASE,confirmed_at TEXT,password_hash TEXT,legacy INTEGER NOT NULL DEFAULT 0,rev INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions(
 token TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),rev INTEGER NOT NULL,expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS account_links(
 token TEXT PRIMARY KEY,member_id TEXT NOT NULL REFERENCES members(id),rev INTEGER NOT NULL,expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS account_limits(key TEXT PRIMARY KEY,until_at INTEGER NOT NULL,count INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS account_links_expiry ON account_links(expires);
CREATE INDEX IF NOT EXISTS limits_expiry ON account_limits(until_at);
CREATE TABLE IF NOT EXISTS workspace(blob_key TEXT PRIMARY KEY,data_json TEXT NOT NULL,metadata_json TEXT NOT NULL,etag TEXT NOT NULL);
INSERT INTO members(id,email,confirmed_at,legacy)
SELECT user_id,lower(trim(email)),confirmed_at,1 FROM imported_accounts
WHERE import_id=(SELECT id FROM imports WHERE completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT 1)
ON CONFLICT(id) DO NOTHING;
INSERT INTO workspace SELECT blob_key,data_json,metadata_json,source_etag FROM imported_workspace
WHERE import_id=(SELECT id FROM imports WHERE completed_at IS NOT NULL ORDER BY completed_at DESC LIMIT 1)
ON CONFLICT(blob_key) DO NOTHING;
