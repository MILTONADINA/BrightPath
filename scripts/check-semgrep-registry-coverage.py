#!/usr/bin/env python3
"""Assert Semgrep read the tracked application code claimed by the SAST gate."""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys


FLOORS = {"backend/src": 3000, "apps/portal/src": 2500}
CODE_SUFFIXES = (".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json")


def check(report_path: Path, repo: Path = Path.cwd(),
          floors: dict[str, int] = FLOORS) -> None:
    report = json.loads(report_path.read_text(encoding="utf-8"))
    if not isinstance(report, dict) or not isinstance(report.get("paths"), dict):
        raise ValueError("Semgrep report is missing paths")
    paths = report["paths"].get("scanned")
    if not isinstance(paths, list) or not all(isinstance(path, str) for path in paths):
        raise ValueError("Semgrep report is missing valid paths.scanned[]")
    scanned = set(paths)
    if len(scanned) != len(paths):
        raise ValueError("Semgrep report contains duplicate scanned paths")

    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", *floors], cwd=repo
    ).decode("utf-8").split("\0")
    unexpected = sorted(scanned - set(tracked))
    if unexpected:
        raise ValueError(f"Semgrep report claims untracked paths: {unexpected[:8]}")
    expected = set()
    for path in tracked:
        if not path.endswith(CODE_SUFFIXES):
            continue
        # Portal test fixtures are not the application code claimed by this
        # registry scan. Their behavioral tests run in separate CI jobs.
        if path.startswith("apps/portal/src/") and (
            "/tests/" in path or "/__tests__/" in path
            or ".test." in path or ".spec." in path
        ):
            continue
        expected.add(path)

    missing = sorted(expected - scanned)
    if missing:
        raise ValueError(f"Semgrep skipped {len(missing)} tracked application file(s): {missing[:8]}")
    for root, floor in floors.items():
        count = sum(path.startswith(f"{root}/") for path in scanned)
        if count < floor:
            raise ValueError(f"Semgrep scanned {count} files under {root} (floor {floor})")
        print(f"PASS: {root}: {count} scanned, all {sum(p.startswith(root + '/') for p in expected)} "
              "tracked application files covered")


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("usage: check-semgrep-registry-coverage.py REPORT", file=sys.stderr)
        return 2
    try:
        check(Path(argv[1]))
    except (OSError, UnicodeError, ValueError, subprocess.CalledProcessError) as error:
        print(f"FAIL: Semgrep registry coverage: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
