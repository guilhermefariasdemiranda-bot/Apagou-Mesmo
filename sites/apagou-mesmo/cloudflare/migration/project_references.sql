CREATE TABLE IF NOT EXISTS project_references (
 member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 project TEXT NOT NULL, version TEXT NOT NULL, updated INTEGER NOT NULL,
 origin TEXT NOT NULL, fingerprints TEXT NOT NULL, amount INTEGER NOT NULL,
 active INTEGER NOT NULL DEFAULT 1, key_tag TEXT NOT NULL,
 PRIMARY KEY(member,project)
);
CREATE TABLE IF NOT EXISTS project_receipts (
 member TEXT NOT NULL, run TEXT NOT NULL, project TEXT NOT NULL,
 version TEXT NOT NULL, origin TEXT NOT NULL, rules TEXT NOT NULL,
 review INTEGER NOT NULL, cleared INTEGER NOT NULL, PRIMARY KEY(member,run),
 FOREIGN KEY(member,run) REFERENCES analysis_runs(member,request) ON DELETE CASCADE
);
