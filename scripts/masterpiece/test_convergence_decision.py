#!/usr/bin/env python3
"""INV-VERIFY-053 module convergence: COMPLETE needs ledger, Tier A and hypotheses.

The retired two-repeat rule is not an input. Each negative names the failing
condition; a Tier A row that is not mechanized fails closed to PENDING-GATE.
"""

from __future__ import annotations

import copy
import subprocess
import sys
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

import convergence_decision as cd
import ledger_integrity

HEAD = "a" * 40


def receipt(stdout: str, returncode: int = 0) -> subprocess.CompletedProcess:
    return subprocess.CompletedProcess(args=[], returncode=returncode, stdout=stdout, stderr="")


def recorded_cycle() -> dict:
    return {
        "count": 1, "K": 4, "detector_config_hash": "a" * 64,
        "per_run_counts": [3, 4, 2, 5], "union": 6, "chapman": 7.5,
    }


def clean_state() -> dict:
    return {
        "ledger": [],
        "cycles": {"attendance": recorded_cycle()},
        "redesigns": {"attendance": 0},
        "unadjudicated_critical_category_hypotheses": 0,
        "masterpiece_control": None,
    }


def pending_tier_a(root, head):
    """A Tier A row that is not mechanized: fail closed to PENDING-GATE."""
    return {"blocking": [], "pending": ["a Tier A row is not mechanized (PENDING-GATE)"]}


def fully_mechanized_tier_a(root, head):
    return {"blocking": [], "pending": []}


def dispatch(canonical_line, ci_local_line):
    """subprocess.run stand-in: answers each receipt check by its script name."""

    def run(argv, **kwargs):
        if argv[1] == "scripts/ci-local-gates-receipt.mjs":
            return receipt(ci_local_line)
        return receipt(canonical_line)

    return run


def stale_tier_a(root, head):
    return {"blocking": ["canonical backend receipt is not CURRENT for HEAD aaaaaaaaaaaa: stale"], "pending": []}


class ConvergenceDecisionTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def decide(self, state, tier_a=fully_mechanized_tier_a):
        return cd.module_convergence(state, self.root, tier_a=tier_a, head=HEAD)

    def test_all_conditions_met_is_complete(self):  # INV-VERIFY-053 (a)(b)(c) positive
        result = self.decide(clean_state(), tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.COMPLETE, result)
        self.assertEqual(result["reasons"], [])

    def test_empty_budgets_never_complete(self):  # INV-VERIFY-053(3): vacuous state
        state = clean_state()
        state["cycles"], state["redesigns"] = {}, {}
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE)
        self.assertIn("no detector cycle is recorded (state.cycles is empty)", result["reasons"])
        self.assertIn("no redesign budget is recorded (state.redesigns is empty)", result["reasons"])

    def test_real_state_is_not_complete(self):  # committed state.json records no cycle
        real = json.loads((Path(__file__).resolve().parent / "state.json").read_text())
        result = self.decide(real, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE)

    def test_unmechanized_tier_a_row_is_pending_gate_never_complete(self):  # fail closed
        result = self.decide(clean_state(), tier_a=pending_tier_a)
        self.assertEqual(result["decision"], cd.PENDING_GATE, result)
        self.assertIn("PENDING-GATE", result["reasons"][0])

    def test_two_repeats_alone_do_not_converge(self):  # retired two-repeat rule
        state = clean_state()
        state["masterpiece_control"] = {
            "status": "COMPLETE",
            "qualified_repeats": [{"round": 1}, {"round": 2}],
        }
        self.assertEqual(self.decide(state, tier_a=pending_tier_a)["decision"], cd.PENDING_GATE)
        self.assertEqual(
            self.decide(state, tier_a=fully_mechanized_tier_a)["decision"], cd.COMPLETE
        )

    def test_ledger_binding_critical_fails(self):  # ledger fail
        state = clean_state()
        state["ledger"] = [{
            "id": "F-1", "module": "auth", "category": "auth-session", "severity": "critical",
            "status": "BINDING", "artifact": "x", "regression_test": None,
            "owner_decision_id": None,
        }]
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertTrue(any(r.startswith("ledger integrity:") for r in result["reasons"]))

    def test_stale_tier_a_receipt_fails(self):  # stale receipt
        result = self.decide(clean_state(), tier_a=stale_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("not CURRENT", result["reasons"][0])

    def test_missing_receipt_for_real_root_fails(self):  # stale/missing receipt, real check
        result = cd.module_convergence(clean_state(), self.root, head=HEAD)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("canonical backend receipt is not CURRENT", " ".join(result["reasons"]))

    def test_open_critical_hypothesis_counter_fails(self):  # open critical hypothesis
        state = clean_state()
        state["unadjudicated_critical_category_hypotheses"] = 1
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("1 unadjudicated critical-category hypotheses", " ".join(result["reasons"]))

    def test_open_critical_hypothesis_in_ledger_fails(self):  # open critical hypothesis
        state = clean_state()
        state["ledger"] = [{
            "id": "H-1", "module": "auth", "category": "auth-session", "severity": "high",
            "status": "HYPOTHESIS", "artifact": None, "regression_test": None,
            "owner_decision_id": None,
        }]
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("critical hypothesis 'H-1' is open", " ".join(result["reasons"]))

    def test_tenant_isolation_hypothesis_rated_high_blocks(self):  # INV-VERIFY-067
        # A categorical-path hypothesis blocks whatever its severity label says.
        state = clean_state()
        state["ledger"] = [{
            "id": "H-2", "module": "attendance", "category": "tenant-isolation", "severity": "high",
            "status": "HYPOTHESIS", "artifact": None, "regression_test": None,
            "owner_decision_id": None,
        }]
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("critical hypothesis 'H-2' is open", " ".join(result["reasons"]))

    def test_general_medium_hypothesis_does_not_block(self):
        state = clean_state()
        state["ledger"] = [{
            "id": "H-3", "module": "attendance", "category": "general", "severity": "medium",
            "status": "HYPOTHESIS", "artifact": None, "regression_test": None,
            "owner_decision_id": None,
        }]
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.COMPLETE, result)

    def test_unresolvable_head_fails_closed(self):
        result = cd.module_convergence(clean_state(), self.root, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("cannot read HEAD", " ".join(result["reasons"]))

    def test_decision_ignores_repeat_count_and_zero_rounds(self):  # no repeat count input
        base = clean_state()
        with_history = copy.deepcopy(base)
        with_history["masterpiece_control"] = {"qualified_repeats": [{}] * 9}
        self.assertEqual(
            self.decide(base, tier_a=fully_mechanized_tier_a),
            self.decide(with_history, tier_a=fully_mechanized_tier_a),
        )

    def test_open_binding_medium_blocks_completion(self):  # INV-VERIFY-053(2) binding medium
        state = clean_state()
        state["ledger"] = [{
            "id": "M-1", "module": "attendance", "category": "general", "severity": "medium",
            "status": "BINDING", "artifact": "backend/test/x.spec.ts::fails", "regression_test": None,
            "owner_decision_id": None,
        }]
        result = self.decide(state, tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)
        self.assertIn("open BINDING medium finding 'M-1'", " ".join(result["reasons"]))
        # The ledger derivation alone stays silent on it; the decision is what blocks.
        self.assertEqual(ledger_integrity.ledger_integrity(state, self.root)["reasons"], [])

    def test_enumerated_residual_medium_does_not_block(self):  # INV-VERIFY-074 residual allowed
        state = clean_state()
        state["ledger"] = [{
            "id": "R-1", "module": "attendance", "category": "general", "severity": "medium",
            "status": "RESIDUAL", "artifact": "x", "regression_test": None,
            "owner_decision_id": "D-7",
        }]
        self.assertEqual(
            self.decide(state, tier_a=fully_mechanized_tier_a)["decision"], cd.COMPLETE
        )

    def test_bool_hypothesis_counter_is_not_an_integer(self):  # bool-as-int in the decision
        for value in (False, True):
            with self.subTest(value=value):
                reasons = cd._open_critical_hypotheses({"unadjudicated_critical_category_hypotheses": value})
                self.assertIn("must be an integer", " ".join(reasons))

    def test_receipt_for_other_head_is_refused(self):  # receipt bound to HEAD
        other = "b" * 40
        with patch.object(cd.subprocess, "run", return_value=receipt(f"CANONICAL_BACKEND_RECEIPT CURRENT head={other} x=1")):
            verdict = cd.tier_a_verdict(self.root, HEAD)
        self.assertTrue(any("not CURRENT for HEAD" in reason for reason in verdict["blocking"]), verdict)

    def test_receipt_with_nonzero_exit_is_refused(self):  # receipt return code
        line = f"CANONICAL_BACKEND_RECEIPT CURRENT head={HEAD} x=1"
        with patch.object(cd.subprocess, "run", return_value=receipt(line, returncode=3)):
            verdict = cd.tier_a_verdict(self.root, HEAD)
        self.assertTrue(any("not CURRENT for HEAD" in reason for reason in verdict["blocking"]), verdict)

    def test_receipt_timeout_is_refused(self):  # receipt timeout
        timeout = subprocess.TimeoutExpired(cmd="canonical", timeout=600)
        with patch.object(cd.subprocess, "run", side_effect=timeout):
            verdict = cd.tier_a_verdict(self.root, HEAD)
        self.assertIn("canonical backend receipt check timed out", verdict["blocking"])
        self.assertIn("ci-local-gates receipt check timed out", verdict["blocking"])

    def test_both_current_receipts_leave_no_pending_row(self):  # INV-VERIFY-088: no PENDING-GATE
        canonical = f"CANONICAL_BACKEND_RECEIPT CURRENT head={HEAD} x=1"
        ci_local = f"CI_LOCAL_GATES_RECEIPT CURRENT head={HEAD} tree=x"
        with patch.object(cd.subprocess, "run", side_effect=dispatch(canonical, ci_local)):
            verdict = cd.tier_a_verdict(self.root, HEAD)
            result = cd.module_convergence(clean_state(), self.root, head=HEAD)
        self.assertEqual(verdict, {"blocking": [], "pending": []})
        self.assertEqual(result["decision"], cd.COMPLETE, result)

    def test_ci_local_receipt_for_other_head_is_refused(self):  # INV-VERIFY-088 binding
        canonical = f"CANONICAL_BACKEND_RECEIPT CURRENT head={HEAD} x=1"
        ci_local = f"CI_LOCAL_GATES_RECEIPT CURRENT head={'b' * 40} tree=x"
        with patch.object(cd.subprocess, "run", side_effect=dispatch(canonical, ci_local)):
            verdict = cd.tier_a_verdict(self.root, HEAD)
            result = cd.module_convergence(clean_state(), self.root, head=HEAD)
        self.assertTrue(any(r.startswith("ci-local-gates receipt is not CURRENT") for r in verdict["blocking"]), verdict)
        self.assertEqual(result["decision"], cd.NOT_COMPLETE, result)

    def test_ci_local_receipt_refusal_fails_closed(self):  # INV-VERIFY-088 fail closed
        canonical = f"CANONICAL_BACKEND_RECEIPT CURRENT head={HEAD} x=1"
        with patch.object(cd.subprocess, "run", side_effect=dispatch(canonical, "CI_LOCAL_GATES_RECEIPT STALE")):
            verdict = cd.tier_a_verdict(self.root, HEAD)
        self.assertTrue(any("ci-local-gates receipt is not CURRENT" in r for r in verdict["blocking"]), verdict)


if __name__ == "__main__":
    unittest.main()

