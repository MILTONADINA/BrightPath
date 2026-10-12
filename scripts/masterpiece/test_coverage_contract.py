#!/usr/bin/env python3
"""Mutation-oriented tests for the exhaustive coverage contract."""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))

from coverage_contract import (
    CoverageContractError,
    initialize_manifest,
    load_plan,
    validate_sweep,
)


def finding() -> dict[str, str]:
    return {
        "title": "reachable defect",
        "severity": "medium",
        "file": "src/a.ts:1",
        "trigger": "input",
        "wrong_outcome": "wrong",
        "evidence": "line 1",
        "ruled_out": "route exists",
        "fix_sketch": "fix it",
    }


class CoverageContractTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        (self.root / "src").mkdir()
        (self.root / "src/a.ts").write_text("a\n", encoding="utf-8")
        (self.root / "src/b.ts").write_text("b\n", encoding="utf-8")
        self.plan = self.root / "plan.json"
        self.plan.write_text(
            json.dumps(
                [
                    {"id": 2, "area": "src", "files": ["src/a.ts"]},
                    {"id": 7, "area": "src", "files": ["src/b.ts"]},
                ]
            ),
            encoding="utf-8",
        )
        self.results = self.root / "results"
        initialize_manifest(self.root, self.plan, self.results)

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def write_result(self, chunk_id: int, examined: list[str]) -> None:
        (self.results / f"cov_{chunk_id}.json").write_text(
            json.dumps(
                {
                    "angle": f"chunk {chunk_id}",
                    "examined": examined,
                    "findings": [finding()],
                }
            ),
            encoding="utf-8",
        )

    def test_complete_non_contiguous_plan_passes(self) -> None:
        self.write_result(2, ["src/a.ts", "src/context.ts"])
        self.write_result(7, ["src/b.ts"])
        self.assertEqual(2, len(validate_sweep(self.root, self.plan, self.results)))

    def test_missing_chunk_fails(self) -> None:
        self.write_result(2, ["src/a.ts"])
        with self.assertRaisesRegex(CoverageContractError, "missing chunks"):
            validate_sweep(self.root, self.plan, self.results)

    def test_nonempty_non_json_result_fails(self) -> None:
        (self.results / "cov_2.json").write_text("I did not finish.", encoding="utf-8")
        with self.assertRaisesRegex(CoverageContractError, "not strict JSON"):
            validate_sweep(self.root, self.plan, self.results, 2)

    def test_omitted_planned_file_fails(self) -> None:
        self.write_result(2, ["src/context.ts"])
        with self.assertRaisesRegex(CoverageContractError, "omitted 1 planned files"):
            validate_sweep(self.root, self.plan, self.results, 2)

    def test_source_change_invalidates_resume(self) -> None:
        self.write_result(2, ["src/a.ts"])
        (self.root / "src/a.ts").write_text("changed\n", encoding="utf-8")
        with self.assertRaisesRegex(CoverageContractError, "does not match"):
            validate_sweep(self.root, self.plan, self.results, 2)

    def test_existing_results_cannot_receive_retroactive_manifest(self) -> None:
        other = self.root / "old-results"
        other.mkdir()
        (other / "cov_2.json").write_text("{}", encoding="utf-8")
        with self.assertRaisesRegex(CoverageContractError, "retroactively"):
            initialize_manifest(self.root, self.plan, other)

    def test_triage_failure_writes_no_campaign_artifacts(self) -> None:
        empty = self.root / "empty"
        empty.mkdir()
        output = self.root / "campaign"
        completed = subprocess.run(
            [
                sys.executable,
                str(Path(__file__).with_name("triage.py")),
                "--input-dir",
                str(empty),
                "--plan",
                str(self.plan),
                "--output-dir",
                str(output),
            ],
            check=False,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(0, completed.returncode)
        self.assertFalse(output.exists())

    def test_plan_rejects_cross_chunk_duplicate(self) -> None:
        self.plan.write_text(
            json.dumps(
                [
                    {"id": 1, "files": ["src/a.ts"]},
                    {"id": 2, "files": ["src/a.ts"]},
                ]
            ),
            encoding="utf-8",
        )
        with self.assertRaisesRegex(CoverageContractError, "multiple chunks"):
            load_plan(self.plan)


class CoverageSweepScriptTest(unittest.TestCase):
    def test_runner_has_no_checkout_specific_absolute_path(self) -> None:
        source = Path(__file__).with_name("coverage-sweep.sh").read_text(encoding="utf-8")
        self.assertNotIn("/Users/", source)
        self.assertIn('dirname -- "${BASH_SOURCE[0]}"', source)

    def test_runner_checks_children_and_final_exact_contract(self) -> None:
        source = Path(__file__).with_name("coverage-sweep.sh").read_text(encoding="utf-8")
        self.assertIn('if ! wait "${pids[$index]}"', source)
        self.assertIn('if [ "$failures" -ne 0 ]', source)
        self.assertIn('python3 "$CONTRACT" validate', source)


if __name__ == "__main__":
    unittest.main()
