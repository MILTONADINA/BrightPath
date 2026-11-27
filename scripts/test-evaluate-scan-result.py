#!/usr/bin/env python3
"""US-81.3 / FR-007 guard cases for scripts/evaluate-scan-result.py.

Each case names the row it proves. Run: python3 scripts/test-evaluate-scan-result.py
"""

from __future__ import annotations

import importlib.util
import json
import sys
import tempfile
from pathlib import Path

SPEC = importlib.util.spec_from_file_location(
    "evaluate_scan_result", Path(__file__).resolve().with_name("evaluate-scan-result.py")
)
assert SPEC and SPEC.loader
MOD = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MOD)

TARGET = "https://staging.example.test"
HOSTS = ["staging.example.test"]
GOOD = {"site": [{"@name": "https://staging.example.test", "alerts": []}]}


def write(tmp: Path, name: str, content: bytes) -> Path:
    path = tmp / name
    path.write_bytes(content)
    return path


def main() -> int:
    failures: list[str] = []

    def case(name: str, reasons: list[str], expected: str | None) -> None:
        ok = (reasons == []) if expected is None else (expected in reasons)
        if not ok:
            failures.append(f"{name}: got {reasons}, expected {expected or 'PASSED'}")

    with tempfile.TemporaryDirectory() as raw:
        tmp = Path(raw)
        good = write(tmp, "good.json", json.dumps(GOOD).encode())
        empty = write(tmp, "empty.json", b"")
        junk = write(tmp, "junk.json", b"<html>crash</html>")
        other = write(tmp, "other.json", json.dumps({"site": [{"@name": "https://elsewhere.test"}]}).encode())
        shapeless = write(tmp, "shapeless.json", b"{}")
        ev = MOD.evaluate
        case("US-81.3 a parsed report for the allowlisted target passes", ev(TARGET, HOSTS, "0", good, "zap-json"), None)
        case("US-81.3 an empty target fails even with a report", ev("", HOSTS, "0", good, "zap-json"), "missing_target")
        case("US-81.3 a missing target fails", ev(None, HOSTS, "0", good, "zap-json"), "missing_target")
        case("US-81.3 a suppressed (missing) exit status fails", ev(TARGET, HOSTS, None, good, "zap-json"), "exit_status_missing")
        case("FR-007 a non-zero exit fails", ev(TARGET, HOSTS, "2", good, "zap-json"), "nonzero_exit")
        case("FR-007 a zero-byte report fails", ev(TARGET, HOSTS, "0", empty, "zap-json"), "report_empty")
        case("FR-007 an unparsable report fails", ev(TARGET, HOSTS, "0", junk, "zap-json"), "report_unparsed")
        case("FR-007 a report without a site list fails", ev(TARGET, HOSTS, "0", shapeless, "zap-json"), "report_unparsed")
        case("FR-007 a report for another origin fails", ev(TARGET, HOSTS, "0", other, "zap-json"), "target_not_scanned")
        case("FR-007 a missing report fails", ev(TARGET, HOSTS, "0", tmp / "absent.json", "zap-json"), "report_missing")
        case("FR-007 a non-allowlisted origin fails", ev("https://prod.example.test", HOSTS, "0", good, "zap-json"), "target_not_allowlisted")
        case("FR-007 an unknown report format fails", ev(TARGET, HOSTS, "0", good, "nuclei-jsonl"), "report_unparsed")
        rc = MOD.main(["--target", TARGET, "--allowed-hosts", "staging.example.test", "--exit-status", "0", "--report", str(empty)])
        if rc != 1:
            failures.append("US-81.3 the CLI must exit 1 on a FAILED verdict")

    if failures:
        print("\n".join(failures))
        return 1
    print("evaluate-scan-result guard cases passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
