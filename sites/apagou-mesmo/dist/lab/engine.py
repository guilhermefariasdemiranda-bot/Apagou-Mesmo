"""Publica uma geração e seu evento final em uma única transação de controle."""
import json
import shutil
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from uuid import uuid4

from .audit import ERRORS, audit
from .storage import ANA, PEOPLE, SOURCES, backup, csv_reader, read, validate, write

ACTIONS = {
    "prepare": "Preparar cenário", "partial": "Exclusão incompleta",
    "delete": "Exclusão completa", "naive": "Restauração ingênua",
    "protect": "Restauração protegida", "import": "Reimportação de CSV",
    "audit": "Auditoria das fontes",
}


def identifier():
    return uuid4().hex


class Lab:
    def __init__(self, root):
        self.root = root
        root.mkdir(parents=True, exist_ok=True)
        self.control = root / "controle.sqlite"
        with closing(sqlite3.connect(self.control)) as db, db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS active(slot INTEGER PRIMARY KEY CHECK(slot=1), scenario TEXT, generation TEXT);
                CREATE TABLE IF NOT EXISTS exclusions(scenario TEXT, person TEXT, PRIMARY KEY(scenario, person));
                CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, scenario TEXT, body TEXT);
            """)
            for key, raw in db.execute("SELECT id,body FROM events"):
                event = json.loads(raw)
                if event["status"] == "Em andamento":
                    event.update(status="Interrompida", error="Execução interrompida. Repita a operação.")
                    self.save(db, key, event)

    def pointer(self):
        with closing(sqlite3.connect(self.control)) as db:
            return db.execute("SELECT scenario,generation FROM active WHERE slot=1").fetchone()

    @property
    def scenario(self):
        return self.root / self.pointer()[0]

    @property
    def active(self):
        return self.root.joinpath(*self.pointer())

    def exclusions(self, scenario):
        with closing(sqlite3.connect(self.control)) as db:
            return {r[0] for r in db.execute("SELECT person FROM exclusions WHERE scenario=?", (scenario,))}

    @staticmethod
    def save(db, key, event):
        db.execute("UPDATE events SET body=? WHERE id=?", (json.dumps(event), key))

    def state(self):
        pointer = self.pointer()
        scenario = pointer[0] if pointer else None
        excluded = self.exclusions(scenario)
        with closing(sqlite3.connect(self.control)) as db:
            history = [json.loads(r[0]) for r in db.execute("SELECT body FROM events ORDER BY id DESC")]
        return dict(scenario=scenario, excluded=sorted(excluded), people=PEOPLE,
                    sources=audit(self.active, excluded) if pointer else [], history=history)

    def run(self, action):
        if action not in ACTIONS:
            raise ValueError("Ação desconhecida")
        pointer = self.pointer()
        if action != "prepare" and not pointer:
            raise ValueError("Prepare o cenário primeiro")
        scenario = identifier() if action == "prepare" else pointer[0]
        excluded = self.exclusions(scenario)
        if action in ("naive", "protect", "import") and ANA not in excluded:
            raise ValueError("Registre a exclusão de Ana primeiro")
        folder = self.root / scenario
        before = audit(self.active, excluded) if action != "prepare" else []
        if action == "partial" and not any(row["id"] == ANA for row in (before[-1]["rows"] or [])):
            raise ValueError("Para demonstrar a cópia esquecida, prepare um cenário com Ana no cache.")
        event = dict(action=ACTIONS[action], scenario=scenario, status="Em andamento",
                     time=datetime.now(timezone.utc).isoformat(), before=before, after=[], counts={}, error="")
        with closing(sqlite3.connect(self.control)) as db, db:
            key = db.execute("INSERT INTO events(scenario,body) VALUES(?,?)", (scenario,json.dumps(event))).lastrowid
            if action in ("partial", "delete"):
                db.execute("INSERT OR IGNORE INTO exclusions VALUES(?,?)", (scenario, ANA))
                excluded.add(ANA)
        try:
            generation = identifier() if action != "audit" else pointer[1]
            stage = folder / generation
            if action != "audit":
                stage.mkdir(parents=True)
                self.build(action, stage, folder, excluded, event)
            reports = audit(stage, excluded)
            valid = all(r["status"] == "Conforme" for r in reports)
            if not valid and action not in ("audit", "partial", "naive"):
                raise ValueError("Preparação reprovada: " + json.dumps(reports, ensure_ascii=False))
            event.update(after=reports, status="Verificada" if valid else "Falha encontrada")
            if any(r["rows"] is None for r in reports):
                event["status"] = "Não verificada"
            with closing(sqlite3.connect(self.control)) as db, db:
                db.execute("INSERT OR REPLACE INTO active VALUES(1,?,?)", (scenario, generation))
                self.save(db, key, event)
        except ERRORS as error:
            event.update(status="Erro", error=str(error),
                         after=audit(self.active, self.exclusions(pointer[0])) if pointer else [])
            with closing(sqlite3.connect(self.control)) as db, db:
                self.save(db, key, event)
        return self.state()

    def build(self, action, stage, folder, excluded, event):
        if action == "prepare":
            for source in SOURCES:
                write(stage / source, PEOPLE)
            backup(stage / SOURCES[0], folder / "backup.sqlite")
            shutil.copyfile(stage / SOURCES[1], folder / "antigo.csv")
            return
        if action in ("partial", "delete"):
            for source in SOURCES:
                rows = read(self.active / source)
                if action != "partial" or source != "cache.json":
                    rows = [row for row in rows if row["id"] not in excluded]
                write(stage / source, rows)
            return
        if action in ("naive", "protect"):
            database = stage / SOURCES[0]
            backup(folder / "backup.sqlite", database)
            if action == "protect":
                with closing(sqlite3.connect(database)) as db, db:
                    db.executemany("DELETE FROM pessoas WHERE id=?", [(key,) for key in excluded])
            rows = read(database)
        else:
            current = {row["id"]: row for row in read(self.active / SOURCES[0]) if row["id"] not in excluded}
            counts = dict(processados=0, bloqueados=0, rejeitados=0)
            with (folder / "antigo.csv").open(encoding="utf-8", newline="") as stream:
                for row in csv_reader(stream):
                    try:
                        validate(row)
                    except ValueError:
                        counts["rejeitados"] += 1
                        continue
                    if row["id"] in excluded:
                        counts["bloqueados"] += 1
                    else:
                        current[row["id"]] = row
                        counts["processados"] += 1
            event["counts"] = counts
            rows = sorted(current.values(), key=lambda row: row["id"])
            write(stage / SOURCES[0], rows)
        for source in SOURCES[1:]:
            write(stage / source, rows)

