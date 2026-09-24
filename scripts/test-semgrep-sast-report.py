#!/usr/bin/env python3
"""Hostile fixtures for the registry-identity and graph-coverage SAST gates."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True


SCRIPTS = Path(__file__).resolve().parent
FINDINGS = SCRIPTS / "check-semgrep-registry-findings.py"
GRAPH = SCRIPTS / "check-semgrep-graph-report.py"
COVERAGE = SCRIPTS / "check-semgrep-registry-coverage.py"


def invoke(cwd: Path, *args: object) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, *(str(arg) for arg in args)], cwd=cwd,
        text=True, capture_output=True, check=False,
    )


class RegistryFindingIdentity(unittest.TestCase):
    def test_existing_warning_cannot_pay_for_new_warning(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "src/example.ts"
            source.parent.mkdir(parents=True)
            source.write_text("const reviewed = true;\nconst novel = true;\n")
            report_path, baseline_path = root / "report.json", root / "baseline.json"

            def result(line: int, rule: str = "example.warning") -> dict[str, object]:
                return {
                    "check_id": rule, "path": "src/example.ts",
                    "start": {"line": line, "col": 1},
                    "end": {"line": line, "col": 9},
                    "extra": {"severity": "WARNING", "message": "fixture finding"},
                }

            def report(items: list[dict[str, object]]) -> None:
                report_path.write_text(json.dumps({"results": items, "errors": []}))

            report([result(1)])
            proposal = invoke(root, FINDINGS, report_path, baseline_path, "--propose")
            self.assertEqual(proposal.returncode, 0, proposal.stderr)
            baseline_path.write_text(proposal.stdout)
            self.assertEqual(invoke(root, FINDINGS, report_path, baseline_path).returncode, 0)

            report([result(2)])
            self.assertNotEqual(invoke(root, FINDINGS, report_path, baseline_path).returncode, 0)
            report([result(1), result(2)])
            self.assertNotEqual(invoke(root, FINDINGS, report_path, baseline_path).returncode, 0)
            report([result(1, "example.other")])
            self.assertNotEqual(invoke(root, FINDINGS, report_path, baseline_path).returncode, 0)
            source.write_text("const changed = true;\nconst novel = true;\n")
            report([result(1)])
            self.assertNotEqual(invoke(root, FINDINGS, report_path, baseline_path).returncode, 0)

    def test_error_cannot_be_recorded_as_warning_debt(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / "a.py").write_text("print('x')\n")
            report = root / "report.json"
            report.write_text(json.dumps({"results": [{
                "check_id": "example.error", "path": "a.py",
                "start": {"line": 1, "col": 1}, "end": {"line": 1, "col": 5},
                "extra": {"severity": "ERROR", "message": "fixture error"},
            }], "errors": []}))
            self.assertNotEqual(
                invoke(root, FINDINGS, report, root / "baseline.json", "--propose").returncode, 0
            )


class GraphCoverage(unittest.TestCase):
    def test_exact_corpus_and_zero_findings(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            folder = root / "scripts/masterpiece"
            folder.mkdir(parents=True)
            (folder / "a.py").write_text("print('a')\n")
            (folder / "b.mjs").write_text("export const b = 1;\n")
            subprocess.run(["git", "add", "-A"], cwd=root, check=True)
            status, report = root / "status.txt", root / "report.json"
            status.write_text("0\n")

            def write(scanned: list[str], findings: list[object] | None = None,
                      errors: list[object] | None = None) -> None:
                report.write_text(json.dumps({
                    "paths": {"scanned": scanned},
                    "results": findings or [], "errors": errors or [],
                }))

            a = "scripts/masterpiece/a.py"
            b = "scripts/masterpiece/b.mjs"
            write([a, b])
            self.assertEqual(invoke(root, GRAPH, status, report).returncode, 0)
            write([a])
            self.assertNotEqual(invoke(root, GRAPH, status, report).returncode, 0)
            write([a, b], findings=[{"check_id": "fixture", "path": a,
                                      "extra": {"severity": "WARNING"}}])
            self.assertNotEqual(invoke(root, GRAPH, status, report).returncode, 0)
            write([a, b], errors=[{"type": "Timeout"}])
            self.assertNotEqual(invoke(root, GRAPH, status, report).returncode, 0)
            write([a, b])
            status.write_text("2\n")
            self.assertNotEqual(invoke(root, GRAPH, status, report).returncode, 0)

    def test_absent_graph_has_no_coverage_claim(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            status, report = root / "status.txt", root / "report.json"
            status.write_text("absent\n")
            report.write_text('{"status":"graph-source-absent"}')
            passed = invoke(root, GRAPH, status, report)
            self.assertEqual(passed.returncode, 0, passed.stderr)
            self.assertIn("no graph SAST claim", passed.stdout)
            (root / "scripts/masterpiece").mkdir(parents=True)
            self.assertNotEqual(invoke(root, GRAPH, status, report).returncode, 0)


class RegistryCoverage(unittest.TestCase):
    def test_tracked_application_files_cannot_be_skipped(self) -> None:
        spec = importlib.util.spec_from_file_location("registry_coverage", COVERAGE)
        assert spec and spec.loader
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(["git", "init", "-q"], cwd=root, check=True)
            for name in ("backend/src/a.ts", "apps/portal/src/pages/vendor/b.tsx"):
                file = root / name
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_text("export const a = 1;\n")
            subprocess.run(["git", "add", "-A"], cwd=root, check=True)
            report = root / "report.json"
            floors = {"backend/src": 1, "apps/portal/src": 1}

            def write(paths: list[str]) -> None:
                report.write_text(json.dumps({"paths": {"scanned": paths}}))

            backend, portal = "backend/src/a.ts", "apps/portal/src/pages/vendor/b.tsx"
            write([backend, portal])
            module.check(report, root, floors)
            write([backend])
            with self.assertRaises(ValueError):
                module.check(report, root, floors)
            write([backend, "apps/portal/src/fake.tsx"])
            with self.assertRaises(ValueError):
                module.check(report, root, floors)


if __name__ == "__main__":
    unittest.main()
