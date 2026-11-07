"""Failing-fixture coverage for the ledger-integrity derivation (INV-VERIFY-066..075)."""

from __future__ import annotations

import contextlib
import hashlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import ledger_integrity as li

HERE = Path(__file__).resolve().parent


def entry(**overrides):
    value = {
        "id": "F-1", "module": "finance", "category": "money", "severity": "high",
        "status": "BINDING", "artifact": "backend/test/money.spec.ts::fails",
        "regression_test": None, "owner_decision_id": None,
    }
    value.update(overrides)
    return value


def state(ledger=(), cycles=None, redesigns=None, hypotheses=0):
    # A default budget is recorded for one module; an empty budget is refused separately.
    return {
        "ledger": list(ledger),
        "cycles": cycles if cycles is not None else {"finance": cycle()},
        "redesigns": redesigns if redesigns is not None else {"finance": 0},
        "unadjudicated_critical_category_hypotheses": hypotheses,
    }


def closed_with_test(root: Path, body: bytes, **overrides):
    target = root / "backend/test/money.spec.ts"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(body)
    test = {
        "path": "backend/test/money.spec.ts",
        "body_sha256": hashlib.sha256(body).hexdigest(),
        "revert_proof": "revert -> FAIL: expected 2 got 1",
    }
    test.update(overrides)
    return entry(status="CLOSED", regression_test=test)


def cycle(count=1):
    return {
        "count": count, "K": 4, "detector_config_hash": "a" * 64,
        "per_run_counts": [3, 4, 2, 5], "union": 6, "chapman": 7.5,
    }


class LedgerIntegrityTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="ledger-integrity-")
        self.root = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def reasons(self, value):
        result = li.ledger_integrity(value, self.root)
        self.assertEqual(result["passed"], not result["reasons"])
        return result["reasons"]

    def assertReason(self, value, fragment):
        reasons = self.reasons(value)
        self.assertTrue(
            any(fragment in reason for reason in reasons),
            f"no reason containing {fragment!r} in {reasons}",
        )

    def test_clean_ledger_passes(self):
        result = li.ledger_integrity(state(), self.root)
        self.assertEqual(result, {"passed": True, "reasons": []})

    def test_open_binding_high_blocks(self):  # INV-VERIFY-066/068
        self.assertReason(state([entry(severity="high")]), "open BINDING high")

    def test_open_binding_critical_blocks(self):  # INV-VERIFY-068
        self.assertReason(state([entry(severity="critical")]), "open BINDING critical")

    def test_open_binding_medium_does_not_block_this_derivation(self):
        # Scope: the derivation stays silent here; module_convergence blocks it
        # (test_convergence_decision.test_open_binding_medium_blocks_completion, INV-VERIFY-053(2)).
        self.assertEqual(self.reasons(state([entry(category="general", severity="medium")])), [])

    def test_unknown_category_rejected(self):  # INV-VERIFY-067/068 closed vocabulary
        self.assertReason(state([entry(category="tenant")]), "category 'tenant' is not allowed")

    def test_categorical_path_cannot_be_downgraded(self):  # INV-VERIFY-068
        self.assertReason(
            state([entry(category="tenant-isolation", severity="medium")]),
            "category 'tenant-isolation' cannot be rated 'medium'",
        )

    def test_residual_over_limit_blocks(self):  # INV-VERIFY-074
        ledger = [
            entry(id=f"R-{i}", category="general", severity="medium", status="RESIDUAL", owner_decision_id="D-1")
            for i in range(4)
        ]
        self.assertReason(state(ledger), "module 'finance' has 4 residuals (limit 3)")

    def test_residual_at_limit_passes(self):  # INV-VERIFY-074
        ledger = [
            entry(id=f"R-{i}", category="general", severity="medium", status="RESIDUAL", owner_decision_id="D-1")
            for i in range(3)
        ]
        self.assertEqual(self.reasons(state(ledger)), [])

    def test_residual_without_owner_decision_blocks(self):  # INV-VERIFY-074
        self.assertReason(
            state([entry(category="general", severity="medium", status="RESIDUAL")]),
            "RESIDUAL without owner_decision_id",
        )

    def test_residual_at_high_or_critical_is_refused(self):  # INV-VERIFY-053(2) / -074
        for severity in ("high", "critical"):
            with self.subTest(severity=severity):
                self.assertReason(
                    state([entry(category="general", severity=severity, status="RESIDUAL", owner_decision_id="D-1")]),
                    f"is RESIDUAL at {severity!r}; residuals must be medium",
                )

    def test_residual_in_categorical_path_is_refused(self):  # INV-VERIFY-068 / -074
        self.assertReason(
            state([entry(category="money", severity="medium", status="RESIDUAL", owner_decision_id="D-1")]),
            "category 'money' cannot be rated 'medium'",
        )

    def test_unadjudicated_critical_hypothesis_blocks(self):  # INV-VERIFY-067
        self.assertReason(state(hypotheses=1), "1 unadjudicated critical-category hypotheses")

    def test_critical_hypothesis_entry_blocks_with_zero_counter(self):  # INV-VERIFY-067
        hypothesis = entry(id="H-9", category="money", severity="high", status="HYPOTHESIS")
        self.assertReason(state([hypothesis], hypotheses=0), "open critical-category HYPOTHESIS entries ['H-9']")

    def test_critical_hypothesis_rated_critical_in_general_blocks(self):  # INV-VERIFY-067
        hypothesis = entry(id="H-10", category="general", severity="critical", status="HYPOTHESIS")
        self.assertReason(state([hypothesis]), "open critical-category HYPOTHESIS entries ['H-10']")

    def test_general_medium_hypothesis_does_not_block(self):  # INV-VERIFY-067 scope
        hypothesis = entry(id="H-11", category="general", severity="medium", status="HYPOTHESIS")
        self.assertEqual(self.reasons(state([hypothesis])), [])

    def test_bool_hypothesis_counter_is_not_an_integer(self):  # INV-VERIFY-067 bool-as-int
        for value in (False, True):
            with self.subTest(value=value):
                self.assertReason(
                    state(hypotheses=value),
                    "unadjudicated_critical_category_hypotheses must be an integer",
                )

    def test_redesign_over_limit_blocks(self):  # INV-VERIFY-073
        self.assertReason(
            state(redesigns={"finance": 2}),
            "module 'finance' has 2 redesigns (limit 1)",
        )

    def test_redesign_negative_or_bool_blocks(self):  # INV-VERIFY-073
        self.assertReason(state(redesigns={"finance": -1}), "module 'finance' has -1 redesigns")
        self.assertReason(state(redesigns={"finance": True}), "module 'finance' has True redesigns")

    def test_module_with_entries_but_no_redesign_record_blocks(self):  # INV-VERIFY-073
        self.assertReason(
            state(ledger=[entry()], redesigns={}),
            "module 'finance' has ledger entries but no recorded redesign budget",
        )

    def test_module_with_entries_but_no_cycle_record_blocks(self):  # INV-VERIFY-069
        self.assertReason(
            state(ledger=[entry()], cycles={}),
            "module 'finance' has ledger entries but no recorded cycle budget",
        )

    def test_empty_ledger_with_empty_budgets_is_valid(self):  # nothing detected yet
        self.assertEqual(li.ledger_integrity(state(cycles={}, redesigns={}), None)["reasons"], [])

    def test_cycle_over_limit_blocks(self):  # INV-VERIFY-069
        self.assertReason(
            state(cycles={"finance": cycle(count=4)}),
            "module 'finance' has 4 cycles (limit 3)",
        )

    def test_cycle_count_zero_negative_bool_or_null_blocks(self):  # INV-VERIFY-069
        for value in (0, -1, True, None):
            with self.subTest(count=value):
                self.assertReason(
                    state(cycles={"finance": {**cycle(), "count": value}}),
                    "cycle count",
                )

    def test_cycle_union_and_per_run_counts_must_be_recorded(self):  # INV-VERIFY-069(raw counts)
        self.assertReason(state(cycles={"finance": {**cycle(), "union": None}}), "union None must be")
        self.assertReason(state(cycles={"finance": {**cycle(), "union": True}}), "union True must be")
        self.assertReason(state(cycles={"finance": {**cycle(), "per_run_counts": None}}), "per_run_counts must be")
        self.assertReason(state(cycles={"finance": {**cycle(), "per_run_counts": [1, True]}}), "per_run_counts must be")

    def test_cycle_per_run_counts_must_hold_one_count_per_run(self):  # INV-VERIFY-069(raw counts)
        self.assertReason(state(cycles={"finance": {**cycle(), "per_run_counts": []}}), "per_run_counts has 0 entries for K = 4")
        self.assertReason(state(cycles={"finance": {**cycle(), "per_run_counts": [3]}}), "per_run_counts has 1 entries for K = 4")
        self.assertReason(state(cycles={"finance": {**cycle(), "K": 5}}), "per_run_counts has 4 entries for K = 5")

    def test_cycle_config_hash_and_chapman_must_be_recorded(self):  # INV-VERIFY-069
        self.assertReason(state(cycles={"finance": {**cycle(), "detector_config_hash": ""}}), "detector_config_hash must be recorded")
        self.assertReason(state(cycles={"finance": {**cycle(), "chapman": None}}), "chapman residual None must be a number")
        self.assertReason(state(cycles={"finance": {**cycle(), "chapman": True}}), "chapman residual True must be a number")

    def test_cycle_with_missing_field_is_refused(self):  # INV-VERIFY-069
        broken = cycle()
        del broken["chapman"]
        self.assertReason(state(cycles={"finance": broken}), "cycles['finance'] keys differ")

    def test_cycle_with_fewer_than_four_detectors_blocks(self):  # INV-VERIFY-069
        self.assertReason(
            state(cycles={"finance": {**cycle(), "K": 3}}),
            "runs 3 detectors per cycle (minimum 4)",
        )

    def test_cli_exit_status_follows_the_derivation(self):  # INV-VERIFY-069/075
        path = self.root / "state.json"
        path.write_text(json.dumps(state(hypotheses=1)), encoding="utf-8")
        with contextlib.redirect_stdout(io.StringIO()):
            failing = li.main(["--state", str(path), "--root", str(self.root)])
        path.write_text(json.dumps(state()), encoding="utf-8")
        with contextlib.redirect_stdout(io.StringIO()):
            passing = li.main(["--state", str(path), "--root", str(self.root)])
        self.assertEqual((failing, passing), (1, 0))

    def test_closed_regression_test_present_and_pinned_passes(self):  # INV-VERIFY-075
        body = b"it('fails before the fix', () => {});\n"
        self.assertEqual(self.reasons(state([closed_with_test(self.root, body)])), [])

    def test_closed_regression_test_missing_blocks(self):  # INV-VERIFY-075
        value = closed_with_test(self.root, b"x")
        (self.root / "backend/test/money.spec.ts").unlink()
        self.assertReason(state([value]), "regression_test backend/test/money.spec.ts is missing")

    def test_closed_regression_test_changed_since_close_blocks(self):  # INV-VERIFY-075
        value = closed_with_test(self.root, b"original body\n")
        (self.root / "backend/test/money.spec.ts").write_bytes(b"edited body\n")
        self.assertReason(state([value]), "changed since CLOSE")

    def test_closed_without_revert_proof_blocks(self):  # INV-VERIFY-075
        value = closed_with_test(self.root, b"body\n", revert_proof="   ")
        self.assertReason(state([value]), "CLOSED without a revert_proof")

    def test_closed_without_regression_binding_blocks(self):  # INV-VERIFY-075
        self.assertReason(
            state([entry(status="CLOSED")]),
            "CLOSED without a regression_test binding",
        )

    def test_regression_test_path_escape_is_refused(self):  # INV-VERIFY-075
        value = closed_with_test(self.root, b"body\n", path="../outside.spec.ts")
        self.assertReason(state([value]), "regression_test path is not a relative path")

    def test_regression_test_absolute_path_is_refused(self):  # INV-VERIFY-075 confinement
        value = closed_with_test(self.root, b"body\n", path="/abs/money.spec.ts")
        self.assertReason(state([value]), "regression_test path is not a relative path")

    def test_closed_entry_without_root_is_refused(self):  # INV-VERIFY-075 root=None
        value = closed_with_test(self.root, b"body\n")
        result = li.ledger_integrity(state([value]), None)
        self.assertFalse(result["passed"])
        self.assertTrue(any("cannot be checked without a root" in reason for reason in result["reasons"]))

    def test_unknown_severity_is_refused(self):  # INV-VERIFY-068 closed severity vocabulary
        self.assertReason(
            state([entry(category="general", severity="urgent", status="HYPOTHESIS")]),
            "severity 'urgent' is not allowed",
        )

    def test_entry_with_extra_key_is_refused(self):  # INV-VERIFY-066 exact schema
        extra = {**entry(), "notes": "not in the ledger schema"}
        self.assertReason(state([extra]), "keys differ from the ledger schema")

    def test_unknown_status_blocks(self):  # INV-VERIFY-066
        self.assertReason(state([entry(status="OPEN")]), "status 'OPEN' is not allowed")

    def test_missing_ledger_key_blocks_shape(self):  # INV-VERIFY-066
        value = state()
        del value["cycles"]
        self.assertReason(value, "state.cycles must be an object")

    def test_real_state_ledger_passes_integrity(self):  # gate [66] runs on this file
        # The committed state.json has an empty ledger and no budgets: valid for the
        # derivation; convergence_decision refuses COMPLETE on it (no recorded cycle).
        real = json.loads((HERE / "state.json").read_text())
        self.assertEqual(li.ledger_integrity(real, HERE.parents[1])["reasons"], [])

    def test_calibration_history_becomes_detector_precision_records(self):
        real = json.loads((HERE / "state.json").read_text())
        records = li.detector_precision_from_calibration(real["calibration_history"])
        self.assertEqual(len(records), len(real["calibration_history"]))
        self.assertEqual(records[0]["source"], "calibration_history")
        self.assertEqual(records[0]["index"], 0)
        self.assertEqual(
            [record["confirm_rate"] for record in records],
            [row["confirm_rate"] for row in real["calibration_history"]],
        )
        self.assertEqual(
            [r["source"] for r in real["detector_precision"]][: len(records)],
            ["calibration_history"] * len(records),
        )

    def test_calibration_history_must_be_an_array(self):
        with self.assertRaisesRegex(ValueError, "calibration_history must be an array"):
            li.detector_precision_from_calibration({"not": "a list"})


if __name__ == "__main__":
    unittest.main()
