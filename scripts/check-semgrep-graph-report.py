#!/usr/bin/env python3
"""Fail closed on graph-source scan errors, findings, and skipped code files."""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys


ROOT = Path("scripts/masterpiece")
SUPPORTED = (".py", ".mjs", ".js", ".cjs", ".ts", ".tsx", ".jsx")


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def tracked_source() -> set[str]:
    paths = subprocess.check_output(
        ["git", "ls-files", "-z", "--", ROOT.as_posix()]
    ).decode("utf-8").split("\0")
    return {path for path in paths if path.endswith(SUPPORTED)}


def check(status_path: Path, report_path: Path) -> None:
    status = status_path.read_text(encoding="utf-8").strip()
    expected = tracked_source()
    if not ROOT.is_dir():
        require(not expected and status == "absent", "graph source is absent but scan status disagrees")
        marker = json.loads(report_path.read_text(encoding="utf-8"))
        require(marker == {"status": "graph-source-absent"}, "invalid absent-graph marker")
        print("N/A: this tree has no tracked graph source; no graph SAST claim")
        return

    require(bool(expected), "graph source exists but contains no tracked supported code")
    require(status in {"0", "1"}, f"graph Semgrep did not complete (status {status})")
    report = json.loads(report_path.read_text(encoding="utf-8"))
    require(isinstance(report, dict), "graph Semgrep report is not an object")
    errors, results = report.get("errors"), report.get("results")
    paths = report.get("paths")
    require(isinstance(paths, dict), "graph Semgrep report is missing paths")
    scanned = paths.get("scanned")
    require(isinstance(errors, list) and isinstance(results, list) and isinstance(scanned, list),
            "graph Semgrep report is missing errors[], results[], or paths.scanned[]")
    require(all(isinstance(path, str) for path in scanned), "invalid scanned path")
    observed = set(scanned)
    require(len(observed) == len(scanned), "duplicate scanned path in graph report")
    missing, extra = expected - observed, observed - expected
    require(not missing and not extra,
            f"graph scan coverage mismatch: missing={sorted(missing)[:8]} "
            f"extra={sorted(extra)[:8]} (expected {len(expected)}, scanned {len(observed)})")
    require(not errors, f"graph Semgrep reported {len(errors)} scan error(s)")
    if results:
        for item in results:
            if isinstance(item, dict):
                extra = item.get("extra")
                severity = extra.get("severity") if isinstance(extra, dict) else "unknown"
                print(f"FAIL: {severity} "
                      f"{item.get('path')} {item.get('check_id')}", file=sys.stderr)
        raise ValueError(f"graph Semgrep reported {len(results)} finding(s)")
    print(f"PASS: graph Semgrep scanned all {len(expected)} supported tracked files with zero errors/findings")


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print("usage: check-semgrep-graph-report.py STATUS REPORT", file=sys.stderr)
        return 2
    try:
        check(Path(argv[1]), Path(argv[2]))
    except (OSError, UnicodeError, ValueError, subprocess.CalledProcessError) as error:
        print(f"FAIL: graph SAST gate: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
