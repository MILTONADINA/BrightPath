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
    return {
        "ledger": list(ledger),
        "cycles": cycles or {},
        "redesigns": redesigns or {},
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

    def test_unadjudicated_critical_hypothesis_blocks(self):  # INV-VERIFY-067
        self.assertReason(state(hypotheses=1), "1 unadjudicated critical-category hypotheses")

    def test_redesign_over_limit_blocks(self):  # INV-VERIFY-073
        self.assertReason(
            state(redesigns={"finance": 2}),
            "module 'finance' has 2 redesigns (limit 1)",
        )

    def test_cycle_over_limit_blocks(self):  # INV-VERIFY-069
        self.assertReason(
            state(cycles={"finance": cycle(count=4)}),
            "module 'finance' has 4 cycles (limit 3)",
        )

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

    def test_unknown_status_blocks(self):  # INV-VERIFY-066
        self.assertReason(state([entry(status="OPEN")]), "status 'OPEN' is not allowed")

    def test_missing_ledger_key_blocks_shape(self):  # INV-VERIFY-066
        value = state()
        del value["cycles"]
        self.assertReason(value, "state.cycles must be an object")

    def test_real_state_passes_with_empty_ledger(self):
        real = json.loads((HERE / "state.json").read_text())
        self.assertEqual(li.ledger_integrity(real, HERE.parents[1]), {"passed": True, "reasons": []})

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
