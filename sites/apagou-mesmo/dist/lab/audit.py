"""Cada leitura produz evidência própria. Uma leitura falha tem contagem desconhecida."""
import csv
import sqlite3
from collections import defaultdict

from .storage import FIELDS, PEOPLE, SOURCES, read

ERRORS = (OSError, ValueError, sqlite3.Error, csv.Error)


def audit(directory, excluded):
    expected = {row["id"]: row for row in PEOPLE if row["id"] not in excluded}
    reports = []
    for source in SOURCES:
        try:
            rows = read(directory / source)
        except ERRORS as error:
            reports.append(dict(source=source, status="Não verificada", rows=None, issues=[str(error)]))
            continue
        issues = []
        by_id = defaultdict(list)
        for row in rows:
            by_id[row["id"]].append(row)
        for key in sorted(expected.keys() | by_id.keys()):
            found = by_id[key]
            if key not in expected:
                reason = "exclusão registrada" if key in excluded else "ID desconhecido"
                issues.append(f"{key} presente fora do conjunto esperado ({reason})")
                continue
            if not found:
                issues.append(f"{key} ausente da fonte")
            if len(found) > 1:
                issues.append(f"{key} duplicado ({len(found)} ocorrências)")
            for row in found:
                for field in FIELDS:
                    if row[field] != expected[key][field]:
                        issues.append(f"{key} · {field} · esperado {expected[key][field]!r}, encontrado {row[field]!r}")
        reports.append(dict(source=source, status="Divergência" if issues else "Conforme", rows=rows, issues=issues))
    return reports

