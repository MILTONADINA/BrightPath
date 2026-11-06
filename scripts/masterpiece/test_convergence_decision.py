#!/usr/bin/env python3
"""INV-VERIFY-053 module convergence: COMPLETE needs ledger, Tier A and hypotheses.

The retired two-repeat rule is not an input. Each negative names the failing
condition; a Tier A row that is not mechanized fails closed to PENDING-GATE.
"""

from __future__ import annotations

import copy
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

import convergence_decision as cd

HEAD = "a" * 40


def clean_state() -> dict:
    return {
        "ledger": [],
        "cycles": {},
        "redesigns": {},
        "unadjudicated_critical_category_hypotheses": 0,
        "masterpiece_control": None,
    }


def current_tier_a(root, head):
    """Receipt current for HEAD; ci-local-gates record still unmechanized."""
    return {"blocking": [], "pending": [cd.CI_LOCAL_RECORD_PENDING]}


def fully_mechanized_tier_a(root, head):
    return {"blocking": [], "pending": []}


def stale_tier_a(root, head):
    return {"blocking": ["canonical backend receipt is not CURRENT for HEAD aaaaaaaaaaaa: stale"], "pending": []}


class ConvergenceDecisionTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)

    def tearDown(self):
        self._tmp.cleanup()

    def decide(self, state, tier_a=current_tier_a):
        return cd.module_convergence(state, self.root, tier_a=tier_a, head=HEAD)

    def test_all_conditions_met_is_complete(self):  # INV-VERIFY-053 (a)(b)(c) positive
        result = self.decide(clean_state(), tier_a=fully_mechanized_tier_a)
        self.assertEqual(result["decision"], cd.COMPLETE, result)
        self.assertEqual(result["reasons"], [])

    def test_unmechanized_tier_a_row_is_pending_gate_never_complete(self):  # fail closed
        result = self.decide(clean_state())
        self.assertEqual(result["decision"], cd.PENDING_GATE, result)
        self.assertIn("PENDING-GATE", result["reasons"][0])

    def test_two_repeats_alone_do_not_converge(self):  # retired two-repeat rule
        state = clean_state()
        state["masterpiece_control"] = {
            "status": "COMPLETE",
            "qualified_repeats": [{"round": 1}, {"round": 2}],
        }
        self.assertEqual(self.decide(state)["decision"], cd.PENDING_GATE)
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


if __name__ == "__main__":
    unittest.main()

