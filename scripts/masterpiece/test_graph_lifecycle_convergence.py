#!/usr/bin/env python3
"""graph_lifecycle REPEAT-2 closes only on a COMPLETE INV-VERIFY-053 decision.

The repeat count is not a convergence input: REPEAT-1 and ZERO validate recorded
evidence only, while REPEAT-2 also requires the module decision to be COMPLETE.
"""

from __future__ import annotations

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


if __name__ == "__main__":
    unittest.main()
