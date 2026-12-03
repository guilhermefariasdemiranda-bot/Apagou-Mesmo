CREATE TABLE IF NOT EXISTS oauth_requests(state TEXT PRIMARY KEY, verifier TEXT NOT NULL, destination TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS oauth_requests_expiry ON oauth_requests(expires);
CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT PRIMARY KEY,user_id TEXT NOT NULL UNIQUE REFERENCES members(id));
