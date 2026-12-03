CREATE TABLE IF NOT EXISTS project_checks (
 member TEXT NOT NULL, project TEXT NOT NULL COLLATE NOCASE, run TEXT NOT NULL, review INTEGER NOT NULL, cleared INTEGER NOT NULL,
 PRIMARY KEY(member,project,run),FOREIGN KEY(member,run) REFERENCES analysis_runs(member,request) ON DELETE CASCADE
);
