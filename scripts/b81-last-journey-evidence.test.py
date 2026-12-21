#!/usr/bin/env python3
"""Unit fixtures for the log-count parser; these are not staging results."""
import contextlib
import importlib.util
import io
import pathlib
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("journey_evidence", pathlib.Path(__file__).with_name("b81-last-journey-evidence.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class EvidenceParserTest(unittest.TestCase):
    def parse(self, text):
        output = io.StringIO()
        with patch.object(pathlib.Path, "read_text", return_value=text), contextlib.redirect_stdout(output):
            module.summarise(pathlib.Path("unit-fixture.log"))
        return output.getvalue()

    def test_complete_pass(self):
        self.assertIn("selected=2 passed=2 failed=0 not_run=0 skipped=0 verdict=PASS", self.parse("Running 2 tests using 1 worker\n  2 passed (1s)\n"))

    def test_failure_and_successor_not_run(self):
        self.assertIn("selected=3 passed=1 failed=1 not_run=1 skipped=0 verdict=FAIL", self.parse("Running 3 tests using 1 worker\n  1 failed\n  1 did not run\n  1 passed (1s)\n"))

    def test_missing_or_incomplete_summary_is_never_a_result(self):
        for text in ["", "Running 2 tests using 1 worker\n", "Running 2 tests using 1 worker\n  1 passed (1s)\n"]:
            with self.assertRaises(ValueError):
                self.parse(text)

    def test_duplicate_summary_is_not_a_result(self):
        with self.assertRaises(ValueError):
            self.parse("Running 2 tests using 1 worker\n  2 passed\n  2 passed\n")


if __name__ == "__main__":
    unittest.main()
