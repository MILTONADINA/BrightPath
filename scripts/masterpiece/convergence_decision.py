#!/usr/bin/env python3
"""Module convergence decision: the INV-VERIFY-053 stopping condition.

CTO decision (2026-11-05). A module is COMPLETE / code-converged only when ALL hold:
  (a) the ledger_integrity derivation passes for the module;
  (b) a CURRENT Tier A receipt is bound to the same HEAD: the canonical backend
      check reports CURRENT and a ci-local-gates PASS is recorded for that HEAD;
  (c) zero open critical-category hypotheses and zero open binding medium findings
      that are not enumerated residuals (INV-VERIFY-053(2)).

No LLM verdict and no repeat count is an input. Where a Tier A row is not yet
mechanized the decision is PENDING-GATE, never COMPLETE (fail closed). Stale or
missing receipts and ledger or hypothesis failures are NOT_COMPLETE.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable

try:  # package import in unittest; direct import when invoked as a script
    from . import ledger_integrity
except ImportError:  # pragma: no cover - exercised by CLI invocation
    import ledger_integrity

COMPLETE = "COMPLETE"
PENDING_GATE = "PENDING-GATE"
NOT_COMPLETE = "NOT_COMPLETE"
CANONICAL_RECEIPT_CHECK = ("node", "scripts/canonical-backend-verification.mjs", "check")
CI_LOCAL_RECEIPT_CHECK = ("node", "scripts/ci-local-gates-receipt.mjs", "check")

TierAVerdict = Callable[[Path, str], dict[str, list[str]]]


def _git_head(root: Path) -> str:
    result = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=root, capture_output=True, text=True, check=False
    )
    if result.returncode != 0 or not result.stdout.strip():
        raise ValueError(f"cannot read HEAD: {result.stderr.strip() or 'no output'}")
    return result.stdout.strip()


def _receipt_blocking(root: Path, head: str, check: tuple[str, ...], label: str, tag: str) -> list[str]:
    """Blocking reason unless ``check`` exits 0 and prints ``{tag} CURRENT head={head} ``.

    Fail closed: a non-zero exit, a stale or foreign-HEAD line, or a timeout blocks.
    """
    try:
        run = subprocess.run(list(check), cwd=root, capture_output=True, text=True, timeout=600, check=False)
    except subprocess.TimeoutExpired:
        return [f"{label} check timed out"]
    line = run.stdout.strip()
    if run.returncode != 0 or not line.startswith(f"{tag} CURRENT head={head} "):
        detail = run.stderr.strip() or line or "no output"
        return [f"{label} is not CURRENT for HEAD {head[:12]}: {detail[:200]}"]
    return []


def tier_a_verdict(root: Path, head: str) -> dict[str, list[str]]:
    """Blocking unless both Tier A receipts are CURRENT for HEAD (INV-VERIFY-088).

    The canonical backend receipt and the ci-local-gates PASS receipt must each
    report CURRENT. A CURRENT ci-local-gates receipt leaves no pending row.
    """
    blocking = _receipt_blocking(
        root, head, CANONICAL_RECEIPT_CHECK, "canonical backend receipt", "CANONICAL_BACKEND_RECEIPT"
    )
    blocking += _receipt_blocking(
        root, head, CI_LOCAL_RECEIPT_CHECK, "ci-local-gates receipt", "CI_LOCAL_GATES_RECEIPT"
    )
    return {"blocking": blocking, "pending": []}


def _open_critical_hypotheses(state: dict[str, Any]) -> list[str]:
    reasons: list[str] = []
    count = state.get("unadjudicated_critical_category_hypotheses")
    if isinstance(count, bool) or not isinstance(count, int):
        reasons.append("state.unadjudicated_critical_category_hypotheses must be an integer")
    elif count != 0:
        reasons.append(f"{count} unadjudicated critical-category hypotheses are open")
    ledger = state.get("ledger")
    if isinstance(ledger, list):
        for entry in ledger:
            # INV-VERIFY-067: a hypothesis on any of the four categorical paths blocks.
            if ledger_integrity.is_open_critical_hypothesis(entry):
                reasons.append(
                    f"critical hypothesis {entry.get('id')!r} is open in module {entry.get('module')!r}"
                )
    return reasons


def _open_binding_mediums(state: dict[str, Any]) -> list[str]:
    """INV-VERIFY-053(2): an open binding medium blocks unless it is an enumerated residual."""
    reasons: list[str] = []
    ledger = state.get("ledger")
    if isinstance(ledger, list):
        for entry in ledger:
            if isinstance(entry, dict) and entry.get("status") == "BINDING" and entry.get("severity") == "medium":
                reasons.append(
                    f"open BINDING medium finding {entry.get('id')!r} in module {entry.get('module')!r} "
                    "is not an enumerated residual"
                )
    return reasons


def _unrecorded_budgets(state: dict[str, Any]) -> list[str]:
    """INV-VERIFY-053(3) / -069 / -073: COMPLETE needs a recorded cycle and redesign budget.

    The ledger derivation accepts an empty budget for an empty ledger; a
    convergence claim may not rest on that vacuous state.
    """
    reasons = []
    if not state.get("cycles"):
        reasons.append("no detector cycle is recorded (state.cycles is empty)")
    if not isinstance(state.get("redesigns"), dict) or not state.get("redesigns"):
        reasons.append("no redesign budget is recorded (state.redesigns is empty)")
    return reasons


def module_convergence(
    state: dict[str, Any],
    root: Path | str,
    *,
    tier_a: TierAVerdict = tier_a_verdict,
    head: str | None = None,
) -> dict[str, Any]:
    """Return ``{"decision", "head", "reasons"}`` for INV-VERIFY-053 convergence."""
    root = Path(root)
    blocking = [
        f"ledger integrity: {reason}"
        for reason in ledger_integrity.ledger_integrity(state, root)["reasons"]
    ]
    blocking.extend(_open_critical_hypotheses(state))
    blocking.extend(_open_binding_mediums(state))
    blocking.extend(_unrecorded_budgets(state))
    pending: list[str] = []
    try:
        head = head or _git_head(root)
        verdict = tier_a(root, head)
        blocking.extend(verdict["blocking"])
        pending.extend(verdict["pending"])
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        blocking.append(f"Tier A could not be evaluated: {error}")
    if blocking:
        decision = NOT_COMPLETE
    elif pending:
        decision = PENDING_GATE
    else:
        decision = COMPLETE
    return {"decision": decision, "head": head, "reasons": blocking + pending}


def main(argv: list[str] | None = None) -> int:
    """CLI: print the decision as JSON; exit 0 only when COMPLETE."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--state", required=True, help="path to a masterpiece state.json")
    parser.add_argument("--root", default=".", help="repository root")
    args = parser.parse_args(argv)
    state = json.loads(Path(args.state).read_text(encoding="utf-8"))
    result = module_convergence(state, Path(args.root))
    print(json.dumps(result, sort_keys=True))
    return 0 if result["decision"] == COMPLETE else 1


if __name__ == "__main__":
    sys.exit(main())
