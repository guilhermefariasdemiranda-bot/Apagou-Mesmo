import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from lab.engine import Lab
from lab.storage import PEOPLE, SOURCES


class Experiment(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.lab = Lab(Path(tmp.name))
        self.lab.run("prepare")

    def assert_rows(self, expected):
        for report in self.lab.state()["sources"]:
            self.assertEqual(report["rows"], expected)
            self.assertEqual(report["status"], "Conforme")

    def test_initial(self):
        self.assert_rows(PEOPLE)

    def test_evidence_identifies_changed_field_duplicate_and_missing_person(self):
        from lab.storage import write
        altered = dict(PEOPLE[1], cidade="Outra")
        write(self.lab.active / "cache.json", [PEOPLE[0], altered, PEOPLE[1]])
        cache = self.lab.run("audit")["sources"][-1]
        self.assertEqual(cache["status"], "Divergência")
        self.assertIn("P-002 · cidade · esperado 'Manaus', encontrado 'Outra'", cache["issues"])
        self.assertIn("P-002 duplicado (2 ocorrências)", cache["issues"])
        self.assertIn("P-003 ausente da fonte", cache["issues"])

    def test_forgotten(self):
        self.lab.run("partial")
        sources = self.lab.state()["sources"]
        self.assertEqual([s["source"] for s in sources if s["issues"]], ["cache.json"])
        self.assertEqual(sources[-1]["rows"][0], PEOPLE[0])

    def test_naive_return(self):
        self.lab.run("delete")
        self.lab.run("naive")
        for report in self.lab.state()["history"][0]["after"]:
            self.assertEqual(report["status"], "Divergência")
            self.assertIn(PEOPLE[0], report["rows"])

    def test_repeat_operations(self):
        for action in ("delete", "delete", "protect", "protect", "import", "import"):
            self.lab.run(action)
            self.assert_rows(PEOPLE[1:])
            if action == "import":
                self.assertEqual(self.lab.state()["history"][0]["counts"], dict(processados=2, bloqueados=1, rejeitados=0))

    def test_unknown_sources(self):
        for source in SOURCES:
            (self.lab.active / source).write_bytes(b"invalid")
        for item in self.lab.state()["sources"]:
            self.assertEqual(item["status"], "Não verificada")
            self.assertIsNone(item["rows"])

    def test_failure_then_retry(self):
        old = self.lab.active
        from lab.storage import write
        def fail_on_csv(path, rows):
            if path.suffix == ".csv":
                raise OSError("falha no segundo arquivo")
            write(path, rows)
        with patch("lab.engine.write", side_effect=fail_on_csv):
            self.lab.run("delete")
        state = self.lab.state()
        self.assertEqual(old, self.lab.active)
        self.assertTrue(state["excluded"])
        self.assertEqual(state["history"][0]["status"], "Erro")
        self.lab.run("delete")
        self.assert_rows(PEOPLE[1:])

    def test_missing_file_after_restart(self):
        self.lab.run("delete")
        self.lab = Lab(self.lab.root)
        self.assertTrue(self.lab.state()["excluded"])
        (self.lab.active / "cache.json").unlink()
        result = self.lab.run("audit")
        self.assertEqual(result["history"][0]["status"], "Não verificada")
        self.assertIsNone(result["sources"][-1]["rows"])
        self.lab.run("protect")
        self.assert_rows(PEOPLE[1:])

    def test_protected_rejects_changed_content(self):
        import sqlite3
        from contextlib import closing
        self.lab.run("delete")
        old = self.lab.active
        with closing(sqlite3.connect(self.lab.scenario / "backup.sqlite")) as db, db:
            db.execute("UPDATE pessoas SET cidade='Outra' WHERE id='P-002'")
        self.lab.run("protect")
        self.assertEqual(self.lab.active, old)
        self.assertEqual(self.lab.state()["history"][0]["status"], "Erro")
        self.assert_rows(PEOPLE[1:])

    def test_reset_isolated(self):
        self.lab.run("delete")
        old = self.lab.scenario
        self.lab.run("prepare")
        self.assertNotEqual(old, self.lab.scenario)
        self.assertTrue(old.exists())
        self.assert_rows(PEOPLE)

    def test_import_rejection(self):
        self.lab.run("delete")
        with (self.lab.scenario / "antigo.csv").open("a", encoding="utf-8") as stream:
            stream.write("P-004,Outro,,Outro\n")
        self.lab.run("import")
        self.assertEqual(self.lab.state()["history"][0]["counts"]["rejeitados"], 1)
        self.assert_rows(PEOPLE[1:])

