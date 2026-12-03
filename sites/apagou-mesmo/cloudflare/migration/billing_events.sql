CREATE TABLE IF NOT EXISTS billing_events (
 seq INTEGER PRIMARY KEY,ref TEXT NOT NULL,resource TEXT NOT NULL,kind TEXT NOT NULL,state TEXT NOT NULL,at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS billing_events_ref ON billing_events(ref,seq);
CREATE TRIGGER IF NOT EXISTS billing_sub_created AFTER INSERT ON subscriptions BEGIN
 INSERT INTO billing_events(ref,resource,kind,state,at) VALUES(NEW.ref,NEW.ref,'subscription',NEW.state,unixepoch()*1000);
END;
CREATE TRIGGER IF NOT EXISTS billing_sub_changed AFTER UPDATE OF state ON subscriptions WHEN NEW.state<>OLD.state BEGIN
 INSERT INTO billing_events(ref,resource,kind,state,at) VALUES(NEW.ref,NEW.ref,'subscription',NEW.state,unixepoch()*1000);
END;
CREATE TRIGGER IF NOT EXISTS billing_payment_created AFTER INSERT ON billing_payments BEGIN
 INSERT INTO billing_events(ref,resource,kind,state,at) VALUES(NEW.ref,NEW.id,'payment',NEW.state,unixepoch()*1000);
END;
CREATE TRIGGER IF NOT EXISTS billing_payment_changed AFTER UPDATE OF state ON billing_payments WHEN NEW.state<>OLD.state BEGIN
 INSERT INTO billing_events(ref,resource,kind,state,at) VALUES(NEW.ref,NEW.id,'payment',NEW.state,unixepoch()*1000);
END;
