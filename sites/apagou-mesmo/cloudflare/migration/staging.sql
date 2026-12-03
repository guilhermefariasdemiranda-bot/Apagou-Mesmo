-- An incomplete inventory must never be used as the source of live accounts.
CREATE TABLE IF NOT EXISTS imports (
    id TEXT PRIMARY KEY,
    started_at TEXT NOT NULL,
    completed_at TEXT,
    account_count INTEGER,
    blob_count INTEGER
);
CREATE TABLE IF NOT EXISTS imported_accounts (
    import_id TEXT NOT NULL REFERENCES imports(id),
    user_id TEXT NOT NULL,
    email TEXT NOT NULL,
    confirmed_at TEXT,
    identity_json TEXT NOT NULL,
    PRIMARY KEY (import_id, user_id)
);
CREATE TABLE IF NOT EXISTS imported_workspace (
    import_id TEXT NOT NULL REFERENCES imports(id),
    blob_key TEXT NOT NULL,
    source_etag TEXT NOT NULL,
    data_json TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    PRIMARY KEY (import_id, blob_key)
);
