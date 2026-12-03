CREATE TABLE IF NOT EXISTS subscriptions (
 ref TEXT PRIMARY KEY, member TEXT NOT NULL, provider TEXT UNIQUE, mode TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'creating', checkout TEXT, next_due TEXT, modified INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS one_subscription ON subscriptions(member,mode) WHERE state NOT IN ('cancelled','failed');
CREATE TABLE IF NOT EXISTS billing_payments (
 id TEXT PRIMARY KEY, ref TEXT NOT NULL REFERENCES subscriptions(ref), state TEXT NOT NULL, cents INTEGER NOT NULL,
 starts INTEGER NOT NULL, ends INTEGER NOT NULL, modified INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS paid_periods ON billing_payments(ref,state,ends);
CREATE TABLE IF NOT EXISTS plan_limits (id INTEGER PRIMARY KEY CHECK(id=1),monthly INTEGER NOT NULL,records INTEGER NOT NULL,bytes INTEGER NOT NULL,history INTEGER NOT NULL);
INSERT OR IGNORE INTO plan_limits VALUES(1,5,1000,5242880,10);
CREATE TABLE IF NOT EXISTS analysis_usage (member TEXT NOT NULL,cycle TEXT NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(member,cycle));
CREATE TABLE IF NOT EXISTS analysis_runs (seq INTEGER PRIMARY KEY,member TEXT NOT NULL,request TEXT NOT NULL,kind TEXT NOT NULL,at INTEGER NOT NULL,records INTEGER NOT NULL,conflicts INTEGER NOT NULL,paid INTEGER NOT NULL DEFAULT 0,UNIQUE(member,request));
CREATE INDEX IF NOT EXISTS recent_analysis ON analysis_runs(member,seq DESC);
CREATE TRIGGER IF NOT EXISTS count_analysis AFTER INSERT ON analysis_runs BEGIN
 INSERT INTO analysis_usage(member,cycle,count) VALUES(NEW.member,strftime('%Y-%m',NEW.at/1000,'unixepoch'),1)
 ON CONFLICT(member,cycle) DO UPDATE SET count=count+1;
END;
