"""Regression for the verifier's missing primary-advisory inventory probe."""

import importlib.util
from pathlib import Path
import subprocess
import sys
import unittest

HERE = Path(__file__).resolve().parent
CHECKER = HERE / "defense-p04-advisory-mapping-20261207.check.py"
DOCUMENT = HERE / "defense-p04-advisory-mapping-20261207.md"


class PrimaryReviewRegression(unittest.TestCase):
    def test_primary_inventory_replaces_incomplete_intake(self):
        result = subprocess.run(
            [sys.executable, "-B", str(CHECKER)],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("PASS: P04 primary: 13 pages authenticated;", result.stdout)

    def test_every_primary_item_has_a_page_answer_and_status(self):
        spec = importlib.util.spec_from_file_location("p04_checker", CHECKER)
        if spec is None or spec.loader is None:
            self.fail("checker module cannot be loaded")
        checker = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(checker)
        text = DOCUMENT.read_text(encoding="utf-8")
        expected = (
            [f"M{i:02d}" for i in range(1, 24)]
            + [f"Q{i:02d}" for i in range(1, 54)]
            + [f"C{i:02d}" for i in range(1, 8)]
            + [f"J{i:02d}" for i in range(1, 13)]
            + [f"E{i:02d}" for i in range(1, 9)]
        )
        rows = checker.table_rows(text, r"^\| [MQCJE]\d{2} \|")
        self.assertEqual([row[0] for row in rows], expected)
        for row in rows:
            with self.subTest(row=row[0]):
                self.assertEqual(len(row), 6)
                self.assertRegex(row[1], r"PRIMARY-SOURCE; p(?:p)?\. \d")
                self.assertRegex(row[3], r"`[^`]+:\d+(?:-\d+)?`")
                self.assertRegex(
                    row[4],
                    r"^(MET|PARTIAL|NOT MET|NOT APPLICABLE BEFORE DEPLOYMENT|OUT OF SCOPE) — .+",
                )


if __name__ == "__main__":
    unittest.main()
