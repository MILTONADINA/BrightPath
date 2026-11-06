#!/usr/bin/env python3
"""Ledger-integrity derivation for the masterpiece convergence rule.

Replaces the consecutive-zero-round streak. The derivation is a pure function
of ``state.json`` plus the regression-test files the ledger names; no detector
result (zero or otherwise) enters it. Clauses: INV-VERIFY-066 (artifact
binding), -067 (critical-category hypotheses), -068 (categorical severity),
-069 (cycle cap), -070 (fix-PR cap), -071 (detector config hash), -072 (module
freeze), -073 (one redesign), -074 (residual cap), -075 (test-hash pinning),
-076 (Semgrep corpus), -077 (import invalidation), -078 (wire round trip).
Only the clauses cited next to a check are enforced here.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path, PurePosixPath
from typing import Any

LEDGER_STATUSES = frozenset({"HYPOTHESIS", "BINDING", "CLOSED", "REFUTED", "RESIDUAL"})
LEDGER_SEVERITIES = frozenset({"critical", "high", "medium", "low"})
BLOCKING_SEVERITIES = frozenset({"critical", "high"})  # INV-VERIFY-068 categories
# INV-VERIFY-067/068: the closed ledger category vocabulary. The four categorical
# paths are never rated below high and their hypotheses block convergence.
CRITICAL_CATEGORIES = frozenset({"tenant-isolation", "money", "auth-session", "official-record"})
LEDGER_CATEGORIES = CRITICAL_CATEGORIES | {"general"}
RESIDUAL_LIMIT = 3  # INV-VERIFY-074: <= 3 enumerated residual mediums per module
REDESIGN_LIMIT = 1  # INV-VERIFY-073: one redesign per module per release
CYCLE_LIMIT = 3  # INV-VERIFY-069: M = 3 full cycles per module per release
CYCLE_RUNS = 4  # INV-VERIFY-069: K = 4 fresh-process detector runs per cycle (moves up only)
ENTRY_KEYS = frozenset({
    "id", "module", "category", "severity", "status", "artifact",
    "regression_test", "owner_decision_id",
})
REGRESSION_TEST_KEYS = frozenset({"path", "body_sha256", "revert_proof"})
CYCLE_KEYS = frozenset({
    "count", "K", "detector_config_hash", "per_run_counts", "union", "chapman",
})
_SHA256_RE = re.compile(r"^[0-9a-f]{64}$")


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _nonempty(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def is_open_critical_hypothesis(entry: Any) -> bool:
    """INV-VERIFY-067: a HYPOTHESIS on a categorical path, or rated critical, blocks."""
    return (
        isinstance(entry, dict)
        and entry.get("status") == "HYPOTHESIS"
        and (entry.get("category") in CRITICAL_CATEGORIES or entry.get("severity") == "critical")
    )


def _check_entry(index: int, entry: Any, root: Path | None) -> list[str]:
    label = f"ledger[{index}]"
    if not isinstance(entry, dict):
        return [f"{label} is not an object"]
    reasons: list[str] = []
    if set(entry) != ENTRY_KEYS:
        reasons.append(f"{label} keys differ from the ledger schema")
        return reasons
    status = entry["status"]
    if status not in LEDGER_STATUSES:
        reasons.append(f"{label} status {status!r} is not allowed")
    if entry["severity"] not in LEDGER_SEVERITIES:
        reasons.append(f"{label} severity {entry['severity']!r} is not allowed")
    if entry["category"] not in LEDGER_CATEGORIES:
        reasons.append(f"{label} category {entry['category']!r} is not allowed")
    elif entry["category"] in CRITICAL_CATEGORIES and entry["severity"] not in BLOCKING_SEVERITIES:
        # INV-VERIFY-068: a categorical-path finding is critical or high; no downgrade.
        reasons.append(f"{label} category {entry['category']!r} cannot be rated {entry['severity']!r}")
    if status == "RESIDUAL" and not _nonempty(entry["owner_decision_id"]):
        # INV-VERIFY-074: every residual medium names its owner decision.
        reasons.append(f"{label} is RESIDUAL without owner_decision_id")
    if status == "RESIDUAL" and entry["severity"] != "medium":
        # INV-VERIFY-074 / INV-VERIFY-053(2): only a medium may be carried as a residual.
        reasons.append(f"{label} is RESIDUAL at {entry['severity']!r}; residuals must be medium")
    if status == "CLOSED":
        # INV-VERIFY-075: a CLOSED finding keeps its regression test present
        # and hash-pinned. The revert proof is checked by the test runner.
        reasons.extend(_check_regression_test(label, entry["regression_test"], root))
    return reasons


def _check_regression_test(label: str, test: Any, root: Path | None) -> list[str]:
    if not isinstance(test, dict) or set(test) != REGRESSION_TEST_KEYS:
        return [f"{label} is CLOSED without a regression_test binding"]
    reasons: list[str] = []
    path_text = test["path"]
    if not _nonempty(path_text) or not _is_relative_path(path_text):
        return [f"{label} regression_test path is not a relative path"]
    if not isinstance(test["body_sha256"], str) or not _SHA256_RE.match(test["body_sha256"]):
        reasons.append(f"{label} regression_test body_sha256 is malformed")
    if not _nonempty(test["revert_proof"]):
        reasons.append(f"{label} CLOSED without a revert_proof")
    if root is None:
        reasons.append(f"{label} regression_test cannot be checked without a root")
        return reasons
    target = Path(root) / path_text
    if not target.is_file():
        reasons.append(f"{label} regression_test {path_text} is missing")
    elif _sha256_file(target) != test["body_sha256"]:
        reasons.append(f"{label} regression_test {path_text} changed since CLOSE")
    return reasons


def _is_relative_path(text: str) -> bool:
    path = PurePosixPath(text)
    return not path.is_absolute() and ".." not in path.parts


def ledger_integrity(state: dict[str, Any], root: Path | str | None) -> dict[str, Any]:
    """Return ``{"passed": bool, "reasons": [...]}`` for the ledger in ``state``.

    Passes only when every reason list is empty: no open BINDING finding at
    high or above (INV-VERIFY-066/068), no unadjudicated critical-category
    hypothesis (INV-VERIFY-067), at most RESIDUAL_LIMIT residuals per module
    each with an owner decision (INV-VERIFY-074), at most REDESIGN_LIMIT
    redesigns per module (INV-VERIFY-073), at most CYCLE_LIMIT cycles per
    module (INV-VERIFY-069), and every CLOSED regression test present and
    hash-pinned (INV-VERIFY-075).
    """
    reasons: list[str] = []
    ledger = state.get("ledger")
    cycles = state.get("cycles")
    redesigns = state.get("redesigns")
    hypotheses = state.get("unadjudicated_critical_category_hypotheses")
    if not isinstance(ledger, list):
        reasons.append("state.ledger must be an array")
        ledger = []
    if not isinstance(cycles, dict):
        reasons.append("state.cycles must be an object")
        cycles = {}
    if not isinstance(redesigns, dict):
        reasons.append("state.redesigns must be an object")
        redesigns = {}
    if not _is_int(hypotheses):
        reasons.append("state.unadjudicated_critical_category_hypotheses must be an integer")
    elif hypotheses != 0:
        # INV-VERIFY-067: critical-category hypotheses block until adjudicated.
        reasons.append(f"{hypotheses} unadjudicated critical-category hypotheses")
    open_hypotheses = [entry.get("id") for entry in ledger if is_open_critical_hypothesis(entry)]
    if open_hypotheses:
        # INV-VERIFY-067: the entries block even when the counter says zero.
        reasons.append(f"open critical-category HYPOTHESIS entries {open_hypotheses!r}")
    ledger_modules = sorted(
        {str(entry.get("module")) for entry in ledger if isinstance(entry, dict)}
    )
    for module in ledger_modules:
        # INV-VERIFY-069 / -073: a module that carries ledger entries must record its
        # cycle and redesign budget; an absent record is not evidence of a bounded state.
        # An empty ledger with empty budgets is valid (nothing has been detected yet);
        # convergence_decision separately refuses COMPLETE without a recorded cycle.
        if module not in cycles:
            reasons.append(f"module {module!r} has ledger entries but no recorded cycle budget")
        if module not in redesigns:
            reasons.append(f"module {module!r} has ledger entries but no recorded redesign budget")

    residual_by_module: dict[str, int] = {}
    for index, entry in enumerate(ledger):
        reasons.extend(_check_entry(index, entry, Path(root) if root else None))
        if not isinstance(entry, dict):
            continue
        if entry.get("status") == "BINDING" and entry.get("severity") in BLOCKING_SEVERITIES:
            # INV-VERIFY-066 / -068: a binding high or critical blocks convergence.
            reasons.append(
                f"open BINDING {entry.get('severity')} finding {entry.get('id')!r} "
                f"in module {entry.get('module')!r}"
            )
        if entry.get("status") == "RESIDUAL":
            module = str(entry.get("module"))
            residual_by_module[module] = residual_by_module.get(module, 0) + 1
    for module, count in sorted(residual_by_module.items()):
        if count > RESIDUAL_LIMIT:
            # INV-VERIFY-074
            reasons.append(f"module {module!r} has {count} residuals (limit {RESIDUAL_LIMIT})")

    for module, count in sorted(redesigns.items()):
        if not _is_int(count) or not 0 <= count <= REDESIGN_LIMIT:
            # INV-VERIFY-073
            reasons.append(f"module {module!r} has {count} redesigns (limit {REDESIGN_LIMIT})")

    for module, cycle in sorted(cycles.items()):
        if not isinstance(cycle, dict) or set(cycle) != CYCLE_KEYS:
            reasons.append(f"cycles[{module!r}] keys differ from the cycle schema")
            continue
        reasons.extend(_check_cycle(module, cycle))
    return {"passed": not reasons, "reasons": reasons}


def _check_cycle(module: Any, cycle: dict[str, Any]) -> list[str]:
    """INV-VERIFY-069: a recorded cycle budget is complete, typed and within caps."""
    reasons: list[str] = []
    count = cycle["count"]
    if not _is_int(count) or count < 1:
        reasons.append(f"module {module!r} cycle count {count!r} must be an integer of at least 1")
    elif count > CYCLE_LIMIT:
        # INV-VERIFY-069: M = 3 full cycles per module per release.
        reasons.append(f"module {module!r} has {count} cycles (limit {CYCLE_LIMIT})")
    if not _is_int(cycle["K"]) or cycle["K"] < CYCLE_RUNS:
        # INV-VERIFY-069: K may only move up from the recorded minimum.
        reasons.append(f"module {module!r} runs {cycle['K']} detectors per cycle (minimum {CYCLE_RUNS})")
    union = cycle["union"]
    if not _is_int(union) or union < 0:
        reasons.append(f"module {module!r} union {union!r} must be a non-negative integer")
    per_run = cycle["per_run_counts"]
    if not isinstance(per_run, list) or not all(_is_int(value) and value >= 0 for value in per_run):
        reasons.append(f"module {module!r} per_run_counts must be a list of non-negative integers")
    elif _is_int(cycle["K"]) and len(per_run) != cycle["K"]:
        # INV-VERIFY-069(raw counts): one raw count per detector run of the recorded cycle;
        # an empty or short vector is a cycle recorded without its raw counts.
        reasons.append(
            f"module {module!r} per_run_counts has {len(per_run)} entries for K = {cycle['K']} runs"
        )
    if not _nonempty(cycle["detector_config_hash"]):
        reasons.append(f"module {module!r} detector_config_hash must be recorded")
    chapman = cycle["chapman"]
    if isinstance(chapman, bool) or not isinstance(chapman, (int, float)):
        reasons.append(f"module {module!r} chapman residual {chapman!r} must be a number")
    return reasons


def main(argv: list[str] | None = None) -> int:
    """Gate entry point: exit 0 only when the state file passes the derivation."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--state", required=True, help="path to a masterpiece state.json")
    parser.add_argument("--root", default=".", help="repository root for regression-test hashes")
    args = parser.parse_args(argv)
    state = json.loads(Path(args.state).read_text(encoding="utf-8"))
    verdict = ledger_integrity(state, Path(args.root))
    for reason in verdict["reasons"]:
        print(f"FAIL: {reason}")
    if verdict["passed"]:
        print("PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)")
    return 0 if verdict["passed"] else 1


def detector_precision_from_calibration(history: Any) -> list[dict[str, Any]]:
    """Map retired calibration_history rows to detector-precision records.

    Each legacy row becomes one record that keeps its round, sample size and
    confirm rate. The rows are the first precision evidence, so nothing
    is dropped and no verdict is recomputed.
    """
    if not isinstance(history, list):
        raise ValueError("calibration_history must be an array")
    records: list[dict[str, Any]] = []
    for index, row in enumerate(history):
        if not isinstance(row, dict):
            raise ValueError(f"calibration_history[{index}] must be an object")
        records.append({
            "source": "calibration_history",
            "index": index,
            "round": row.get("round"),
            "n": row.get("n"),
            "confirm_rate": row.get("confirm_rate"),
            "passed": row.get("passed"),
        })
    return records


if __name__ == "__main__":
    sys.exit(main())
