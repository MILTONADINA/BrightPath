#!/usr/bin/env python3
"""graph_lifecycle REPEAT-2 closes only on a COMPLETE INV-VERIFY-053 decision.

The repeat count is not a convergence input: REPEAT-1 and ZERO validate recorded
evidence only, while REPEAT-2 also requires the module decision to be COMPLETE.
"""

from __future__ import annotations

import copy
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from scripts.masterpiece import graph_lifecycle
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


class RepeatStateGateTests(unittest.TestCase):
    def _gate(self, operation, decision):
        canonical = graph_lifecycle.canonical
        verdict = {"decision": decision, "head": HEAD, "reasons": [decision]}
        with patch.object(canonical, "validate_masterpiece_state", return_value=clean_state()) as validate, \
             patch.object(canonical.convergence_decision, "module_convergence", return_value=verdict) as decide:
            graph_lifecycle.validate_repeat_state(operation, Path("state.json"), ROOT)
        return validate, decide

    def test_repeat_two_refuses_without_convergence(self):  # INV-VERIFY-053, no repeat count
        canonical = graph_lifecycle.canonical
        for decision in (cd.PENDING_GATE, cd.NOT_COMPLETE):
            verdict = {"decision": decision, "head": HEAD, "reasons": ["gate"]}
            with patch.object(canonical, "validate_masterpiece_state", return_value=clean_state()), \
                 patch.object(canonical.convergence_decision, "module_convergence", return_value=verdict):
                with self.assertRaisesRegex(canonical.ContractError, f"masterpiece convergence is {decision}"):
                    graph_lifecycle.validate_repeat_state("REPEAT-2", Path("state.json"), ROOT)

    def test_repeat_two_closes_on_complete_decision(self):  # positive
        validate, decide = self._gate("REPEAT-2", cd.COMPLETE)
        decide.assert_called()
        validate.assert_called_with(Path("state.json"), ROOT, require_complete=False)

    def test_repeat_one_and_zero_do_not_need_convergence(self):  # REPEAT-1 / ZERO unchanged
        for operation in ("REPEAT-1", "ZERO"):
            validate, decide = self._gate(operation, cd.PENDING_GATE)
            decide.assert_not_called()
            validate.assert_called_once_with(Path("state.json"), ROOT, require_complete=False)


class RepeatAdvanceAfterimageTests(unittest.TestCase):
    """Crash-recovery afterimage: COMPLETE follows the convergence decision, not the repeat count."""

    def _afterimage(self, verdict_decision):
        original = {
            "round": 127, "next_round_plan": {"round": 127, "status": "READY"},
            "masterpiece_control": {
                "active_anchor": {"path": "/fixture/anchor"},
                "r122_reconciliation": {"path": "/fixture/reconciliation"},
                "qualified_repeats": [
                    {"round": 125, "round_dir": "/fixture/125", "qualification_sha256": "a"},
                    {"round": 126, "round_dir": "/fixture/126", "qualification_sha256": "b"}],
                "status": "ANCHOR_ACTIVE"}}
        anchor = {"anchor_id": "anchor", "question_fingerprint": "q"}
        receipt = {"round": 127, "dispatch": {"matrix_fingerprint": "m"}, "source": {"pre_fingerprint": "s"}}
        record = {"request": {"inputs": {"reconciliation": {"path": "/fixture/reconciliation", "sha256": "r"}}}}
        before = {}
        verdict = {"decision": verdict_decision, "head": HEAD, "reasons": [verdict_decision]}
        values = {"REPEAT_QUALIFY": {"qualification": {"path": "/fixture/round/qualification.json", "sha256": "q127"}},
                  "SWEEP_RUN": {"round_dir": "/fixture/round"}}
        captured = {}

        def decide(state, root):
            captured["state"] = copy.deepcopy(state)
            return verdict

        def soft_fail(message):
            # Only the candidate-equality refusal is recorded; the derived state is then returned for inspection.
            if "exact original before-to-after" not in message:
                raise graph_lifecycle.graph.GraphError(message)
            refusals.append(message)

        refusals = []
        patches = [
            patch.object(graph_lifecycle, "_legacy_before_state", return_value=copy.deepcopy(original)),
            patch.object(graph_lifecycle, "previous_value", side_effect=lambda rec, stage: values[stage]),
            patch.object(graph_lifecycle, "verify_pin", side_effect=lambda pin: Path(pin["path"])),
            patch.object(graph_lifecycle, "fail", side_effect=soft_fail),
            patch.object(graph_lifecycle.canonical, "blocking_known_open", return_value=False),
            patch.object(graph_lifecycle.canonical, "validate_anchor", return_value=anchor),
            patch.object(graph_lifecycle.canonical, "validate_historical_qualification_receipt", return_value=receipt),
            patch.object(graph_lifecycle.canonical, "_validate_masterpiece_aggregate"),
            patch.object(graph_lifecycle.canonical.convergence_decision, "module_convergence", side_effect=decide),
        ]
        for item in patches:
            item.start()
        self.addCleanup(lambda: [item.stop() for item in patches])
        expected = graph_lifecycle._legacy_expected_afterimage(record, before, "REPEAT_ADVANCE", {}, current=False)
        self.assertEqual(refusals, ["canonical recovery is not the exact original before-to-after transition"])
        return expected, captured

    def test_decision_reads_the_transition_state_with_the_appended_repeat(self):
        _, captured = self._afterimage(cd.NOT_COMPLETE)
        self.assertEqual(captured["state"]["masterpiece_control"]["qualified_repeats"][-1]["round"], 127)

    def test_third_repeat_is_not_refused_by_count(self):
        expected, _ = self._afterimage(cd.NOT_COMPLETE)
        self.assertEqual(len(expected["masterpiece_control"]["qualified_repeats"]), 3)

    def test_two_repeats_stay_open_without_complete_decision(self):  # INV-VERIFY-053, no repeat count
        expected, _ = self._afterimage(cd.NOT_COMPLETE)
        self.assertEqual(expected["next_round_plan"]["status"], "READY")
        self.assertEqual(expected["masterpiece_control"]["status"], "ANCHOR_ACTIVE")

    def test_complete_decision_completes_the_afterimage(self):
        expected, _ = self._afterimage(cd.COMPLETE)
        self.assertEqual(expected["next_round_plan"]["status"], "COMPLETE")
        self.assertEqual(expected["masterpiece_control"]["status"], "COMPLETE")


if __name__ == "__main__":
    unittest.main()
