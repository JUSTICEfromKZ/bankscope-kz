"""Replay the public January–November 2026 forms without touching the app's data."""
import io
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import openpyxl

import refresh

fixture = None

class RefreshTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.content = Path(fixture).read_bytes() if fixture else refresh.get("https://nationalbank.kz/file/download/140469")
        cls.source = "https://nationalbank.kz/file/download/140469"
        cls.reference = json.loads((refresh.ROOT / "src/snapshot.json").read_bytes())["months"]

    def base(self, since):
        return {"months": {since: self.reference[since]}, "version": "test"}

    def changed(self, cell, value):
        book = openpyxl.load_workbook(io.BytesIO(self.content))
        sheet = next(s for s in book if s.title.strip() == "01.11.2026")
        sheet[cell] = value
        output = io.BytesIO()
        book.save(output)
        book.close()
        return output.getvalue()

    def test_all_fields_and_second_pass(self):
        data = self.base("2025-12-01")
        result = refresh.append(data, [(self.source, self.content)])
        days = [f"2026-{i:02d}-01" for i in range(1, 12)]
        self.assertEqual(list(result)[:11], days)
        for day in days:
            self.assertEqual(result[day], self.reference[day])
        version = data["version"]
        self.assertEqual(refresh.append(data, [(self.source, self.content)]), {})
        self.assertEqual(data["version"], version)

    def test_missing_month(self):
        with self.assertRaisesRegex(ValueError, "Пропущена дата"):
            refresh.append(self.base("2025-11-01"), [(self.source, self.content)])

    def test_bad_input_preserves_prior_file(self):
        for cell, value, reason in [
            ("C4", "Другая форма", "изменено поле"),
            ("C8", 12, "баланс"),
            ("C31", 12, "итог"),
            ("B9", 'АО "Народный Банк Казахстана"', "дубликат"),
            ("A2", "Отчёт на 01.12.2026", "заголовок"),
        ]:
            with self.subTest(cell=cell), TemporaryDirectory() as directory:
                path = Path(directory) / "snapshot.json"
                before = refresh.encode(self.base("2026-09-01"))
                path.write_bytes(before)
                bad = self.changed(cell, value)
                with patch.object(refresh, "reports", return_value=[(self.source, bad)]):
                    with self.assertRaisesRegex(ValueError, reason):
                        refresh.run(path)
                self.assertEqual(path.read_bytes(), before)

    def test_same_month_does_not_rewrite_file(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "snapshot.json"
            path.write_bytes(refresh.encode(self.base("2026-10-01")))
            with patch.object(refresh, "reports", return_value=[(self.source, self.content)]):
                before = path.read_bytes()
                refresh.run(path, check=True)
                self.assertEqual(path.read_bytes(), before)
                refresh.run(path)
                after = path.read_bytes()
                self.assertNotEqual(after, before)
                refresh.run(path)
                self.assertEqual(path.read_bytes(), after)

    def test_next_year_link(self):
        page = refresh.INDEX + "/rubrics/999"
        doc = "https://nationalbank.kz/file/download/123"
        pages = {
            refresh.INDEX: f'<a href="{page}">2027</a>'.encode(),
            page: f'<a href="{doc}">{refresh.FORM}_2027</a>'.encode(),
            doc: b"test",
        }
        with patch.object(refresh, "get", side_effect=pages.__getitem__):
            self.assertEqual(list(refresh.reports("2027-01-01")), [(doc, b"test")])

if __name__ == "__main__":
    fixture = sys.argv.pop(1) if len(sys.argv) > 1 and not sys.argv[1].startswith("-") else None
    unittest.main()
