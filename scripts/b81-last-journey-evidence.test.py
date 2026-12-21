#!/usr/bin/env python3
"""Unit fixtures for the log-count parser; these are not staging results."""
import contextlib
import importlib.util
import io
import json
import pathlib
import unittest
from unittest.mock import MagicMock, patch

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

    def test_quota_targets_refuse_missing_failed_or_duplicate_success_lines(self):
        text = "✓ BP-LEARNER-ONBOARD-001: one\n✓ BP-ENROLMENT-CREATE-001: two\n"
        with patch.object(pathlib.Path, "read_text", return_value=text), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(module.quota_targets(pathlib.Path("unit.log")), 2)
        for invalid in ["", text.replace("✓ BP-ENROLMENT", "✘ BP-ENROLMENT"), text + text]:
            with patch.object(pathlib.Path, "read_text", return_value=invalid), contextlib.redirect_stdout(io.StringIO()):
                with self.assertRaises(ValueError):
                    module.quota_targets(pathlib.Path("unit.log"))

    def test_quota_and_factor_denials_are_closed_code_and_identifier_normalised(self):
        codes = ["IDENTITY.INVITATION.QUOTA", "AUTH.MFA.VERIFICATION_FAILED",
                 "AUTH.MFA.BUDGET_EXHAUSTED", "UNAPPROVED.CODE"]
        identifier = "00000000-0000-4000-8000-000000000001"
        resources = {}
        network = []
        for index, code in enumerate(codes):
            resource = f"resources/body-{index}"
            resources[resource] = json.dumps({"error": {"code": code, "message": "test refusal"},
                                               "private": "not-for-output"}).encode()
            network.append(json.dumps({"snapshot": {
                "request": {"method": "POST", "url": f"https://example.org/api/v1/example/{identifier}?private=not-for-output"},
                "response": {"status": 429, "content": {"_file": resource}},
            }}))
        resources["trace.network"] = "\n".join(network).encode()
        archive = MagicMock()
        archive.__enter__.return_value = archive
        archive.namelist.return_value = list(resources)
        archive.read.side_effect = resources.__getitem__
        output = io.StringIO()
        with patch.object(pathlib.Path, "glob", return_value=[pathlib.Path("trace.zip")]), \
                patch.object(module.zipfile, "ZipFile", return_value=archive), \
                contextlib.redirect_stdout(output):
            module.trace_denials(pathlib.Path("run-unit.log"))
        lines = output.getvalue()
        for code in codes[:3]:
            self.assertIn(f"status=429 code={code} message=test refusal", lines)
        self.assertEqual(len(lines.splitlines()), 3)
        self.assertIn("endpoint=POST /api/v1/example/:id", lines)
        for value in [identifier, "not-for-output", "UNAPPROVED.CODE", "?private"]:
            self.assertNotIn(value, lines)


if __name__ == "__main__":
    unittest.main()
