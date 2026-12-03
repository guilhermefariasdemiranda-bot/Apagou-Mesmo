"""Formatos cadastrados no experimento e dados de referência."""
import csv
import json
import sqlite3
from contextlib import closing

FIELDS = ("id", "nome", "cidade", "plano")
PEOPLE = [dict(zip(FIELDS, values)) for values in [
    ("P-001", "Ana", "Recife", "Essencial"),
    ("P-002", "Bruno", "Manaus", "Equipe"),
    ("P-003", "Carla", "Santos", "Individual"),
]]
ANA = PEOPLE[0]["id"]
SOURCES = ("pessoas.sqlite", "exportacao.csv", "cache.json")


def validate(row):
    if not isinstance(row, dict) or set(row) != set(FIELDS):
        raise ValueError("Campos incompatíveis com o cadastro")
    if any(not isinstance(value, str) or not value.strip() for value in row.values()):
        raise ValueError("Registro com campo vazio ou inválido")
    return row


def open_read(path):
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)


def csv_reader(stream):
    reader = csv.DictReader(stream, strict=True)
    if reader.fieldnames != list(FIELDS):
        raise ValueError("Cabeçalho CSV inválido")
    return reader


def read(path):
    if path.suffix == ".sqlite":
        with closing(open_read(path)) as db:
            db.row_factory = sqlite3.Row
            rows = [dict(row) for row in db.execute("SELECT * FROM pessoas ORDER BY id")]
    elif path.suffix == ".csv":
        with path.open(encoding="utf-8", newline="") as stream:
            rows = list(csv_reader(stream))
    else:
        rows = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(rows, list):
            raise ValueError("O cache deve conter uma lista")
    return [validate(row) for row in rows]


def write(path, rows):
    if path.suffix == ".sqlite":
        with closing(sqlite3.connect(path)) as db, db:
            db.execute("CREATE TABLE pessoas(id TEXT PRIMARY KEY, nome TEXT NOT NULL, cidade TEXT NOT NULL, plano TEXT NOT NULL)")
            db.executemany("INSERT INTO pessoas VALUES(:id,:nome,:cidade,:plano)", rows)
    elif path.suffix == ".csv":
        with path.open("w", encoding="utf-8", newline="") as stream:
            writer = csv.DictWriter(stream, FIELDS)
            writer.writeheader()
            writer.writerows(rows)
    else:
        path.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")


def backup(source, destination):
    with closing(open_read(source)) as src, closing(sqlite3.connect(destination)) as dst:
        src.backup(dst)

