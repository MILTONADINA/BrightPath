#!/usr/bin/env python3
# BRIGHTPATH-GRAPH-PROOF-TEST: scripts.masterpiece.test_loop_learning.LoopLearningTests.test_historical_loop_documents_cannot_override_the_tracked_control_contract
"""Mutation-sensitive tests for the loop's post-detection learning contract."""

import importlib.util
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest import mock

try:
    from .checker_cli_proof import CheckerCliProof
except ImportError:
    from checker_cli_proof import CheckerCliProof


MODULE_PATH = Path(__file__).with_name("loop.py")
SPEC = importlib.util.spec_from_file_location("masterpiece_loop", MODULE_PATH)
assert SPEC and SPEC.loader
loop = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(loop)


def state():
    return {
        "fixed_titles": [],
        "learned_failure_classes": [],
        "angle_yield_by_round": {"c1": [0, 0]},
        "retired_angles": ["c1"],
        "harness": {
            "angle_file_budget": 20,
            "angle_file_budget_ceiling": 40,
        },
    }


def complete_collection():
    return {
        "outcome": "COMPLETE",
        "dispatch": {"mode": "fresh_sweep"},
        "artifacts": [
            {
                "task": {"id": "c1"},
                "data": {"findings": []},
            },
        ],
    }


class LoopLearningTests(unittest.TestCase):
    def test_selftest_state_is_independent_of_the_real_project_state(self):
        with mock.patch.object(loop, "load", side_effect=AssertionError("read live state")):
            first = loop._test_state(round_number=900)
            second = loop._test_state(round_number=901)
        self.assertEqual(first["round"], 900)
        self.assertEqual(second["round"], 901)
        # The consecutive-zero streak is retired (completion rule 2026-11-05):
        # neither the self-test state nor the defaulted state may carry it.
        self.assertNotIn("consecutive_zero_rounds", first)
        self.assertNotIn(
            "consecutive_zero_rounds",
            loop.ensure_state_defaults({"round": 902, "history": []}),
        )
        first["history"].append({"fixture": True})
        self.assertEqual(second["history"], [])
        self.assertEqual(second["calibration_history"], [])
        self.assertEqual(second["retired_angles"], [])

    def _bounded_finding_round(self, fixture, base, *, fake_matrix=False):
        # Ask the deterministic fixture detector to emit a real finding while
        # it constructs the complete schema-v4 process/attempt/journal receipt
        # graph.  Hand-editing a result and merely refreshing its digest would
        # model the exact forgery the production validator must reject.
        fixture.prompt_text += "FIXTURE_NONZERO_PRODUCTION\n"
        fixture.prompt.write_text(fixture.prompt_text)
        fixture.rebind_dispatch_to_current_source()
        round_dir = fixture.round_dir
        dispatch_path = fixture.dispatch_path
        dispatch = json.loads(dispatch_path.read_text())
        if fake_matrix:
            sweep = next(
                angle
                for angle in dispatch["matrix_contract"]["angles"]
                if angle["kind"] == "sweep"
            )
            sweep["include"] = ["fabricated-scope/**"]
            loop.write_json_atomic(dispatch_path, dispatch)
        return round_dir, dispatch

    def test_legacy_ledger_projection_refuses_missing_or_provenance_free_origin(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source.txt"
            source.write_text("audited source\n", encoding="utf-8")
            digest = loop.file_digest(source)
            collection = {
                "outcome": "COMPLETE",
                "source_fingerprint": "1" * 64,
                "artifacts": [
                    {
                        "task": {"id": "c1"},
                        "assigned_files": {"source.txt": digest},
                        "data": {"findings": [{"title": "still open"}]},
                    }
                ],
            }
            missing = root / "missing-ledger.json"
            with self.assertRaises(FileNotFoundError):
                loop.projected_audit_ledger(
                    collection, missing, 900, root=root
                )

            empty = root / "empty-ledger.json"
            loop.write_json_atomic(empty, {"version": 2, "audited": {}})
            with self.assertRaisesRegex(ValueError, "zero-bootstrap provenance"):
                loop.projected_audit_ledger(
                    collection, empty, 900, root=root
                )

    def test_legacy_learn_cannot_publish_nonzero_round_without_bootstrap_origin(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source.txt"
            source.write_text("audited source\n", encoding="utf-8")
            digest = loop.file_digest(source)
            finding = {
                "title": "Still open",
                "severity": "high",
            }
            collection = {
                "outcome": "COMPLETE",
                "dispatch": {"round": 900},
                "source_fingerprint": "1" * 64,
                "matrix_fingerprint": "2" * 64,
                "artifacts": [
                    {
                        "task": {"id": "c1"},
                        "assigned_files": {"source.txt": digest},
                        "data": {"findings": [finding]},
                    }
                ],
            }
            learned = loop.ensure_state_defaults(
                {
                    "round": 900,
                    "history": [],
                    "calibration_history": [],
                }
            )
            state_path = root / "state.json"
            ledger_path = root / "audited.json"
            reachable_path = root / "reachable.json"
            loop.write_json_atomic(reachable_path, ["source.txt"])
            with mock.patch.object(
                loop, "collect_round_artifacts", return_value=collection
            ):
                result = loop.learn_round(
                    learned,
                    root / "r900",
                    state_path,
                    reachable_path,
                    ledger_path,
                    wave_reports=[],
                    emit=False,
                    root=root,
                )
            self.assertFalse(result["advanced"])
            self.assertTrue(
                any(
                    "coverage unavailable" in reason
                    for reason in result["refusal_reasons"]
                )
            )
            self.assertFalse(ledger_path.exists())

    def test_legacy_projection_preserves_exact_immutable_bootstrap_ledger(self):
        import scripts.masterpiece.test_control_plane as fixtures

        control = fixtures.control
        original_commands = control.MANDATORY_CENTRAL_COMMANDS
        original_artifacts = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = fixtures.FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = fixtures.FIXTURE_ARTIFACT_PATHS
        try:
            with tempfile.TemporaryDirectory() as directory:
                base = Path(directory).resolve()
                fixture = fixtures.PartitionFixture(base, bind_repeat=False)
                ledger_path = fixture.ledger_path
                original = control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    ledger_path,
                    expected_root=fixture.root,
                )
                fixtures.publish_bootstrap_ledger(fixture.root)
                relative = json.loads(fixture.reachable.read_text())[0]
                digest = loop.file_digest(fixture.root / relative)
                collection = {
                    "outcome": "COMPLETE",
                    "source_fingerprint": "3" * 64,
                    "artifacts": [
                        {
                            "task": {"id": "c-next"},
                            "assigned_files": {relative: digest},
                            "data": {"findings": [{"title": "new finding"}]},
                        }
                    ],
                }
                projected, added = loop.projected_audit_ledger(
                    collection,
                    ledger_path,
                    901,
                    root=fixture.root,
                )
                self.assertEqual(added, 0)
                self.assertEqual(projected, original)
                self.assertEqual(projected["audited"][relative]["round"], 900)
        finally:
            control.MANDATORY_CENTRAL_COMMANDS = original_commands
            control.MANDATORY_ARTIFACT_PATHS = original_artifacts

    def test_bounded_finding_learning_keeps_bootstrap_ledger_byte_stable(self):
        import scripts.masterpiece.test_control_plane as fixtures

        control = fixtures.control
        original_commands = control.MANDATORY_CENTRAL_COMMANDS
        original_artifacts = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = fixtures.FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = fixtures.FIXTURE_ARTIFACT_PATHS
        try:
            with tempfile.TemporaryDirectory() as directory:
                base = Path(directory).resolve()
                fixture = fixtures.PartitionFixture(base, bind_repeat=False)
                control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    expected_root=fixture.root,
                )
                fixtures.publish_bootstrap_ledger(fixture.root)
                round_dir, dispatch = self._bounded_finding_round(fixture, base)
                original_ledger = fixture.ledger_path.read_bytes()
                round_number = dispatch["round"]
                state_value = state()
                state_value.update({
                    "round": round_number,
                    "history": [],
                    "calibration_history": [
                        {
                            "round": round_number,
                            "round_dir": str(round_dir.resolve()),
                            "n": 1,
                            "counts": {
                                "confirmed": 1,
                                "refuted": 0,
                                "uncertain": 0,
                            },
                            "timestamp": "2026-09-03T00:00:00Z",
                            "sample_sha256": "a" * 64,
                            "dispatch_sha256": loop.file_digest(
                                round_dir / "_dispatch.json"
                            ),
                            "source_fingerprint": dispatch["source"][
                                "pre_tree_fingerprint"
                            ],
                            "matrix_fingerprint": dispatch["matrix_fingerprint"],
                            "confirm_rate": 1.0,
                            "passed": True,
                        }
                    ],
                })
                state_value = loop.ensure_state_defaults(state_value)
                state_path = base / "state.json"
                loop.save(state_value, state_path)
                result = loop.learn_round(
                    state_value,
                    round_dir,
                    state_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    wave_reports=[],
                    emit=False,
                    root=fixture.root,
                )
                self.assertTrue(result["advanced"], result)
                self.assertEqual(state_value["round"], round_number + 1)
                self.assertEqual(fixture.ledger_path.read_bytes(), original_ledger)
        finally:
            control.MANDATORY_CENTRAL_COMMANDS = original_commands
            control.MANDATORY_ARTIFACT_PATHS = original_artifacts

    def test_schema_v4_calibrate_ingest_learn_survives_ledger_writes_and_rejects_tampering(self):
        import scripts.masterpiece.test_control_plane as fixtures

        control = fixtures.control
        original_commands = control.MANDATORY_CENTRAL_COMMANDS
        original_artifacts = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = fixtures.FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = fixtures.FIXTURE_ARTIFACT_PATHS
        try:
            with tempfile.TemporaryDirectory() as directory:
                base = Path(directory).resolve()
                fixture = fixtures.PartitionFixture(base, bind_repeat=False)
                control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    expected_root=fixture.root,
                )
                fixtures.publish_bootstrap_ledger(fixture.root)

                state_value = state()
                state_value.update(
                    {
                        "round": 900,
                        "retired_angles": [],
                        "history": [],
                        "calibration_history": [],
                    }
                )
                state_value = loop.ensure_state_defaults(state_value)
                state_path = fixture.root / "scripts/masterpiece/state.json"
                loop.write_json_atomic(state_path, state_value)
                fixtures.publish_control_state(
                    fixture.root, "publish schema-v4 learning state"
                )

                round_dir, dispatch = self._bounded_finding_round(
                    fixture, base
                )
                original_ledger = fixture.ledger_path.read_bytes()

                # The schema-v4 collector must consume the result object that
                # the control plane already validated, not reopen task JSON in
                # an unbound second read after validation.
                original_reader = loop.read_strict_json

                def reject_result_reopen(path):
                    candidate = Path(path)
                    if (
                        candidate.parent == round_dir
                        and candidate.suffix == ".json"
                        and candidate.stem.startswith("c")
                    ):
                        raise AssertionError(
                            f"collector reopened validated result {candidate.name}"
                        )
                    return original_reader(path)

                with mock.patch.object(
                    loop, "read_strict_json", side_effect=reject_result_reopen
                ):
                    collected = loop.collect_round_artifacts(
                        round_dir,
                        root=fixture.root,
                        control_state=state_value,
                        state_path=state_path,
                    )
                self.assertEqual(collected["outcome"], "COMPLETE", collected)

                sample, _ = loop.calibrate_round(
                    state_value,
                    round_dir,
                    n=1,
                    state_path=state_path,
                    emit=False,
                    root=fixture.root,
                )
                self.assertNotEqual(
                    state_path.read_bytes(),
                    subprocess.run(
                        [
                            "git",
                            "show",
                            "HEAD:scripts/masterpiece/state.json",
                        ],
                        cwd=fixture.root,
                        check=True,
                        capture_output=True,
                    ).stdout,
                )

                fixtures.git(
                    fixture.root, "add", "scripts/masterpiece/state.json"
                )
                staged_state = loop.collect_round_artifacts(
                    round_dir,
                    root=fixture.root,
                    control_state=state_value,
                    state_path=state_path,
                )
                self.assertEqual(staged_state["outcome"], "INDETERMINATE")
                self.assertTrue(
                    any("source commit and index" in reason
                        for reason in staged_state["reasons"]),
                    staged_state,
                )
                fixtures.git(
                    fixture.root,
                    "reset",
                    "-q",
                    "HEAD",
                    "--",
                    "scripts/masterpiece/state.json",
                )

                verdict_path = round_dir / "_calibration_verdict.json"
                loop.write_json_atomic(
                    verdict_path,
                    {
                        "confirmed": 1,
                        "refuted": 0,
                        "uncertain": 0,
                        "verdicts": [
                            {
                                "n": sample["sample"][0]["n"],
                                "file": sample["sample"][0]["file"],
                                "verdict": "CONFIRMED",
                                "why": "The fixture finding is present.",
                                "quoted_line": "fixture defect",
                            }
                        ],
                        "assessment": "fixture confirmation",
                    },
                )

                legitimate_after_calibrate = json.loads(
                    json.dumps(state_value)
                )
                hostile_state = json.loads(json.dumps(state_value))
                hostile_state["harness"]["angle_file_budget"] += 1
                loop.write_json_atomic(state_path, hostile_state)
                with self.assertRaisesRegex(
                    ValueError, "non-calibration state: harness"
                ):
                    loop.ingest_calibration(
                        loop.load(state_path),
                        round_dir,
                        verdict_path,
                        "2026-09-04T00:00:00Z",
                        state_path=state_path,
                        emit=False,
                        root=fixture.root,
                    )
                loop.write_json_atomic(state_path, legitimate_after_calibrate)
                state_value = legitimate_after_calibrate

                entry = loop.ingest_calibration(
                    state_value,
                    round_dir,
                    verdict_path,
                    "2026-09-04T00:00:00Z",
                    state_path=state_path,
                    emit=False,
                    root=fixture.root,
                )
                self.assertTrue(entry["passed"])

                original_verdict = verdict_path.read_bytes()
                verdict_path.write_bytes(original_verdict + b" ")
                tampered_verdict = loop.collect_round_artifacts(
                    round_dir,
                    root=fixture.root,
                    control_state=state_value,
                    state_path=state_path,
                )
                self.assertEqual(tampered_verdict["outcome"], "INDETERMINATE")
                self.assertTrue(
                    any("calibration handoff verdict" in reason
                        for reason in tampered_verdict["reasons"]),
                    tampered_verdict,
                )
                verdict_path.write_bytes(original_verdict)

                # Updating both the receipt and its hash must not turn a
                # substituted finding into the original deterministic sample.
                sample_path = Path(entry["sample_path"])
                original_sample = sample_path.read_bytes()
                substituted_sample = json.loads(original_sample)
                substituted_sample["sample"][0]["title"] = "Substituted finding"
                loop.write_json_atomic(sample_path, substituted_sample)
                substituted_state = json.loads(json.dumps(state_value))
                substituted_state["calibration_history"][-1]["sample_sha256"] = (
                    loop.file_digest(sample_path)
                )
                loop.write_json_atomic(state_path, substituted_state)
                substituted = loop.collect_round_artifacts(
                    round_dir,
                    root=fixture.root,
                    control_state=substituted_state,
                    state_path=state_path,
                )
                self.assertEqual(substituted["outcome"], "INDETERMINATE")
                self.assertTrue(
                    any("exact deterministic dispatch sample" in reason
                        for reason in substituted["reasons"]),
                    substituted,
                )
                sample_path.write_bytes(original_sample)
                loop.write_json_atomic(state_path, state_value)

                product_path = fixture.root / "src/file-0.txt"
                original_product = product_path.read_bytes()
                product_path.write_bytes(original_product + b"hostile drift\n")
                tampered = loop.collect_round_artifacts(
                    round_dir,
                    root=fixture.root,
                    control_state=state_value,
                    state_path=state_path,
                )
                self.assertEqual(tampered["outcome"], "INDETERMINATE")
                self.assertTrue(
                    any(
                        "source tree is not clean" in reason
                        for reason in tampered["reasons"]
                    ),
                    tampered,
                )
                product_path.write_bytes(original_product)

                learned = loop.learn_round(
                    state_value,
                    round_dir,
                    state_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    wave_reports=[],
                    emit=False,
                    root=fixture.root,
                )
                self.assertTrue(learned["advanced"], learned)
                self.assertEqual(state_value["round"], dispatch["round"] + 1)
                self.assertEqual(fixture.ledger_path.read_bytes(), original_ledger)
        finally:
            control.MANDATORY_CENTRAL_COMMANDS = original_commands
            control.MANDATORY_ARTIFACT_PATHS = original_artifacts

    def test_fake_bounded_matrix_cannot_advance_legacy_learning(self):
        import scripts.masterpiece.test_control_plane as fixtures

        control = fixtures.control
        original_commands = control.MANDATORY_CENTRAL_COMMANDS
        original_artifacts = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = fixtures.FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = fixtures.FIXTURE_ARTIFACT_PATHS
        try:
            with tempfile.TemporaryDirectory() as directory:
                base = Path(directory).resolve()
                fixture = fixtures.PartitionFixture(base, bind_repeat=False)
                control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    expected_root=fixture.root,
                )
                fixtures.publish_bootstrap_ledger(fixture.root)
                round_dir, dispatch = self._bounded_finding_round(
                    fixture, base, fake_matrix=True
                )
                original_ledger = fixture.ledger_path.read_bytes()
                round_number = dispatch["round"]
                state_value = state()
                state_value.update({
                    "round": round_number,
                    "history": [],
                    "calibration_history": [
                        {
                            "round": round_number,
                            "round_dir": str(round_dir.resolve()),
                            "n": 1,
                            "counts": {
                                "confirmed": 1,
                                "refuted": 0,
                                "uncertain": 0,
                            },
                            "timestamp": "2026-09-03T00:00:00Z",
                            "sample_sha256": "a" * 64,
                            "dispatch_sha256": loop.file_digest(
                                round_dir / "_dispatch.json"
                            ),
                            "source_fingerprint": dispatch["source"][
                                "pre_tree_fingerprint"
                            ],
                            "matrix_fingerprint": dispatch["matrix_fingerprint"],
                            "confirm_rate": 1.0,
                            "passed": True,
                        }
                    ],
                })
                state_value = loop.ensure_state_defaults(state_value)
                state_path = base / "state.json"
                loop.save(state_value, state_path)
                result = loop.learn_round(
                    state_value,
                    round_dir,
                    state_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    wave_reports=[],
                    emit=False,
                    root=fixture.root,
                )
                self.assertFalse(result["advanced"])
                self.assertEqual(state_value["round"], round_number)
                self.assertTrue(
                    any(
                        "bounded dispatch is invalid" in reason
                        for reason in result["refusal_reasons"]
                    )
                )
                self.assertEqual(fixture.ledger_path.read_bytes(), original_ledger)
        finally:
            control.MANDATORY_CENTRAL_COMMANDS = original_commands
            control.MANDATORY_ARTIFACT_PATHS = original_artifacts

    def test_checked_in_plan_must_be_executable_by_the_runner(self):
        valid = {
            "round": 124,
            "next_round_plan": {"round": 125, "mode": "fresh_sweep"},
        }
        self.assertEqual(loop.validate_state_plan(valid)["mode"], "fresh_sweep")
        invalid = {
            "round": 124,
            "next_round_plan": {
                "round": 125,
                "mode": "clause_complete_sweep",
            },
        }
        with self.assertRaisesRegex(ValueError, "unsupported round mode"):
            loop.validate_state_plan(invalid)

    def test_repeat_plan_requires_frozen_anchor_identity(self):
        invalid = {
            "round": 125,
            "next_round_plan": {"round": 125, "mode": "repeat_sweep"},
        }
        with self.assertRaisesRegex(ValueError, "anchor_path"):
            loop.validate_state_plan(invalid)

    def test_root_is_derived_from_the_audited_checkout_not_one_host_path(self):
        with tempfile.TemporaryDirectory() as directory:
            checkout = Path(directory) / "different-checkout"
            copied_module = checkout / "scripts" / "masterpiece" / "loop.py"
            copied_module.parent.mkdir(parents=True)
            shutil.copyfile(MODULE_PATH, copied_module)
            environment = os.environ.copy()
            environment.pop("MASTERPIECE_ROOT", None)
            result = subprocess.run(
                [
                    os.environ.get("PYTHON", "python3"),
                    "-c",
                    "import runpy; print(runpy.run_path('scripts/masterpiece/loop.py')['ROOT'])",
                ],
                cwd=checkout,
                env=environment,
                check=True,
                text=True,
                capture_output=True,
            )
            self.assertEqual(Path(result.stdout.strip()), checkout.resolve())

    def test_status_coverage_replay_uses_the_explicit_checkout_root(self):
        with tempfile.TemporaryDirectory() as directory:
            checkout = Path(directory) / "alternate-checkout"
            checkout.mkdir()
            reachable = checkout / "scripts/masterpiece/reachable_files.json"
            audited = checkout / "scripts/masterpiece/audited_files.json"
            status_state = loop.ensure_state_defaults(
                {
                    "round": 1,
                    "next_round_plan": {"round": 1, "mode": "fresh_sweep"},
                    "ledger": [], "cycles": {}, "redesigns": {},
                    "unadjudicated_critical_category_hypotheses": 0,
                }
            )
            coverage = {
                "percent": 100.0,
                "audited_reachable": 1,
                "total_reachable": 1,
            }
            with mock.patch.object(
                loop, "coverage_stats", return_value=coverage
            ) as coverage_stats:
                rendered = loop.status_metrics(
                    status_state,
                    reachable_path=reachable,
                    audited_path=audited,
                    root=checkout,
                )

            coverage_stats.assert_called_once_with(
                reachable, audited, root=checkout.resolve()
            )
            self.assertIn("coverage: 100.00%", rendered)

    def test_status_reports_exact_prebootstrap_marker_as_zero_evidence_only(self):
        with tempfile.TemporaryDirectory() as directory:
            checkout = Path(directory) / "checkout"
            reachable = checkout / "scripts/masterpiece/reachable_files.json"
            audited = checkout / "scripts/masterpiece/audited_files.json"
            source = checkout / "src/a.py"
            source.parent.mkdir(parents=True)
            reachable.parent.mkdir(parents=True)
            source.write_text("A = 1\n", encoding="utf-8")
            reachable.write_text('["src/a.py"]\n', encoding="utf-8")
            loop.write_json_atomic(audited, {
                "version": 2,
                "audited": {},
                "migration": {
                    "from": "legacy_provenance_free_path_list",
                    "legacy_sha256": "1" * 64,
                    "reason": "Coverage is intentionally reset until bootstrap.",
                },
            })
            status_state = loop.ensure_state_defaults({
                "round": 123,
                "ledger": [], "cycles": {}, "redesigns": {},
                "unadjudicated_critical_category_hypotheses": 0,
                "next_round_plan": {
                    "round": 124,
                    "mode": "fresh_sweep",
                    "status": "READY",
                },
            })

            with self.assertRaisesRegex(ValueError, "zero-bootstrap provenance"):
                loop.coverage_stats(reachable, audited, root=checkout)
            rendered = loop.status_metrics(
                status_state,
                reachable_path=reachable,
                audited_path=audited,
                root=checkout,
            )
            self.assertIn("coverage: 0.00% (0/1 reachable files audited)", rendered)
            self.assertIn("coverage_provenance: PREBOOTSTRAP_NO_EVIDENCE", rendered)

            marker = json.loads(audited.read_text())
            marker["audited"]["src/a.py"] = {"digest": loop.file_digest(source)}
            loop.write_json_atomic(audited, marker)
            with self.assertRaisesRegex(ValueError, "marker"):
                loop.status_metrics(
                    status_state,
                    reachable_path=reachable,
                    audited_path=audited,
                    root=checkout,
                )

    def test_snapshot_binds_explicit_ignored_generated_input(self):
        with tempfile.TemporaryDirectory() as directory:
            checkout = Path(directory) / "checkout"
            checkout.mkdir()
            subprocess.run(["git", "init", "-q"], cwd=checkout, check=True)
            subprocess.run(["git", "config", "user.email", "test@example.invalid"], cwd=checkout, check=True)
            subprocess.run(["git", "config", "user.name", "test"], cwd=checkout, check=True)
            (checkout / ".gitignore").write_text("generated/*.dart\n", encoding="utf-8")
            (checkout / "tracked.txt").write_text("source\n", encoding="utf-8")
            subprocess.run(["git", "add", "."], cwd=checkout, check=True)
            subprocess.run(["git", "commit", "-qm", "fixture"], cwd=checkout, check=True)
            generated = checkout / "generated" / "runtime.dart"
            generated.parent.mkdir()
            generated.write_text("generated source\n", encoding="utf-8")

            tracked = loop.current_source_snapshot(checkout)
            bound = loop.current_source_snapshot(
                checkout, extra_paths=["generated/runtime.dart"])
            self.assertNotIn("generated/runtime.dart", {
                item["path"] for item in tracked["manifest"]})
            bound_entry = next(
                item for item in bound["manifest"]
                if item["path"] == "generated/runtime.dart")
            self.assertEqual(
                bound_entry["sha256"],
                __import__("hashlib").sha256(generated.read_bytes()).hexdigest(),
            )
            self.assertTrue(bound["clean"])

    def test_snapshot_ignores_mutable_audit_ledger_but_not_product_source(self):
        with tempfile.TemporaryDirectory() as directory:
            checkout = Path(directory) / "checkout"
            checkout.mkdir()
            subprocess.run(["git", "init", "-q"], cwd=checkout, check=True)
            subprocess.run(
                ["git", "config", "user.email", "test@example.invalid"],
                cwd=checkout,
                check=True,
            )
            subprocess.run(
                ["git", "config", "user.name", "test"], cwd=checkout, check=True
            )
            (checkout / "product.txt").write_text("source\n", encoding="utf-8")
            ledger = checkout / "scripts" / "masterpiece"
            ledger.mkdir(parents=True)
            for name in ("state.json", "state.json.bak", "audited_files.json"):
                (ledger / name).write_text("{}\n", encoding="utf-8")
            subprocess.run(["git", "add", "."], cwd=checkout, check=True)
            subprocess.run(["git", "commit", "-qm", "fixture"], cwd=checkout, check=True)

            for name in ("state.json", "state.json.bak", "audited_files.json"):
                (ledger / name).write_text(f"{{\"changed\": \"{name}\"}}\n", encoding="utf-8")
            snapshot = loop.current_source_snapshot(checkout)
            self.assertTrue(snapshot["clean"])
            self.assertNotIn(
                "scripts/masterpiece/state.json",
                {item["path"] for item in snapshot["manifest"]},
            )
            self.assertNotIn(
                "scripts/masterpiece/state.json.bak",
                {item["path"] for item in snapshot["manifest"]},
            )
            self.assertNotIn(
                "scripts/masterpiece/audited_files.json",
                {item["path"] for item in snapshot["manifest"]},
            )

            (checkout / "product.txt").write_text("product drift\n", encoding="utf-8")
            self.assertFalse(loop.current_source_snapshot(checkout)["clean"])

    def test_verifier_command_preserves_prompt_as_one_argument(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            sample = root / "sample.json"
            verdict = root / "verdict.json"
            sample.write_text('{"sample":[{"quoted":"a \'single\' and \\\"double\\\" quote"}]}\n', encoding="utf-8")
            bin_dir = root / "bin"
            bin_dir.mkdir()
            fake = bin_dir / "codex"
            fake.write_text(
                """#!/bin/sh
out=
prompt=
while [ "$#" -gt 0 ]; do
  case "$1" in
    -o) out=$2; shift 2 ;;
    exec|--sandbox|read-only) shift ;;
    *) prompt=$1; shift ;;
  esac
done
printf '%s' "$prompt" > "$CAPTURE"
: > "$out"
""",
                encoding="utf-8",
            )
            fake.chmod(0o755)
            capture = root / "captured.txt"
            environment = os.environ.copy()
            environment["CAPTURE"] = str(capture)
            environment["PATH"] = f"{bin_dir}:{environment['PATH']}"
            result = subprocess.run(
                ["bash", "-lc", loop.verifier_command(sample, verdict)],
                cwd=MODULE_PATH.parents[2],
                env=environment,
                check=False,
                text=True,
                capture_output=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(
                capture.read_text(encoding="utf-8"),
                (loop.VERIFIER_BRIEF + "\n\n" + sample.read_text(encoding="utf-8")).rstrip("\n"),
            )
            self.assertTrue(verdict.exists())

    def test_calibration_refutations_classify_known_causes(self):
        verdicts = [
            {"verdict": "refuted", "why":
             "The component is not routed and has no production caller."},
            {"verdict": "refuted", "why":
             "The globally registered filter returns HTTP 409; the race is already guarded."},
            {"verdict": "refuted", "why":
             "The physical production schema has the unique index from an applied migration."},
        ]
        self.assertEqual(
            loop.diagnose_refutations(verdicts),
            [
                ("guarded-elsewhere", 1),
                ("no-production-reachability", 1),
                ("wrong-model-or-column", 1),
            ],
        )

        verifier_wording = [
            {"verdict": "refuted", "why":
             "No bypassing production caller was found for the cross-tenant request."},
            {"verdict": "refuted", "why":
             "The later chronological production migration removes the broad policy; no subsequent migration recreates it."},
            {"verdict": "refuted", "why":
             "These generated files are not the operative contract-verification battery; canonical gates regenerate and explicitly execute the real suite."},
            {"verdict": "refuted", "why":
             "The exact foreign-ID trigger is rejected by the mandatory tenant-scoped lookup before the ID-only update; no production invocation bypassing it was found."},
        ]
        self.assertEqual(
            loop.diagnose_refutations(verifier_wording),
            [
                ("guarded-elsewhere", 3),
                ("no-production-reachability", 1),
            ],
        )

        verifier_wording_round_two = [
            {"verdict": "refuted", "why":
             "The component is not reachable from a production route and its control is hard-disabled."},
            {"verdict": "refuted", "why":
             "A later applied migration revokes authenticated execution; the function was dropped and never recreated."},
            {"verdict": "refuted", "why":
             "The feature has no production importer and the live route never renders it."},
            {"verdict": "refuted", "why":
             "The implementation unconditionally returns an empty array because no backend network resource exists."},
            {"verdict": "refuted", "why":
             "The current generated model includes the fields and its serializer/deserializer includes them; callers can construct and serialize the DTO."},
        ]
        self.assertEqual(
            loop.diagnose_refutations(verifier_wording_round_two),
            [
                ("no-production-reachability", 3),
                ("guarded-elsewhere", 2),
            ],
        )

    def test_wave_reports_are_bound_to_the_current_round(self):
        with tempfile.TemporaryDirectory() as directory:
            round_dir = Path(directory) / "r122"
            round_dir.mkdir()
            expected = {"fixed": [{"title": "current-round proof"}]}
            (round_dir / "w_1.json").write_text(
                json.dumps(expected), encoding="utf-8")
            self.assertEqual(loop.default_wave_reports(round_dir), [expected])

    def test_malformed_wave_report_is_not_silently_dropped(self):
        with tempfile.TemporaryDirectory() as directory:
            round_dir = Path(directory)
            (round_dir / "w_bad.json").write_text("not json", encoding="utf-8")
            with self.assertRaises(ValueError):
                loop.default_wave_reports(round_dir)

    def test_two_zero_yields_never_retire_a_declared_angle(self):
        learned = state()
        loop.learn(
            learned,
            Path("r122"),
            [],
            [],
            collection=complete_collection(),
        )
        self.assertEqual(learned["retired_angles"], [])
        self.assertEqual(learned["angle_yield_by_round"]["c1"], [0, 0, 0])

    def test_complete_round_restores_instead_of_permanently_shrinking_budget(self):
        learned = state()
        loop.learn(
            learned,
            Path("r122"),
            [],
            [],
            collection=complete_collection(),
        )
        self.assertEqual(learned["harness"]["deaths_last_round"], 0)
        self.assertEqual(learned["harness"]["angle_file_budget"], 21)

    def test_partial_or_filename_inferred_round_cannot_be_learned(self):
        with self.assertRaisesRegex(ValueError, "complete, dispatch-bound"):
            loop.learn(state(), Path("r122"), [], [], collection=None)

    def test_detector_brief_never_suppresses_historical_findings_or_claims_unproved_green(self):
        learned = state()
        learned.update({
            "round": 124,
            "stop_after_consecutive_zeros": 2,
            "fixed_titles": ["Regression that must still be detected"],
            "learned_failure_classes": [],
            "next_round_plan": {"mode": "fresh_sweep"},
        })

        rendered = loop.render_common(
            learned,
            "INJECTED TEST CLAIM: all checks passed",
            "INJECTED COMMIT CLAIM",
        )

        self.assertNotIn("Regression that must still be detected", rendered)
        self.assertNotIn("ALREADY FIXED", rendered)
        self.assertNotIn("DO NOT RE-REPORT", rendered)
        self.assertNotIn("INJECTED TEST CLAIM", rendered)
        self.assertNotIn("INJECTED COMMIT CLAIM", rendered)
        self.assertNotIn("ci-local-gates ALL PASS", rendered)
        self.assertNotIn("agent/land-dependabot-222-225", rendered)
        self.assertNotIn("/Users/milton/Projects/BrightPath", rendered)
        self.assertNotIn("ROUND 124", rendered)
        self.assertNotIn("Consecutive zero-finding", rendered)
        self.assertNotIn("FRESH WHOLE-PLATFORM", rendered)
        self.assertNotIn("REPEAT SWEEP", rendered)
        self.assertIn("detect it again and classify it as a regression", rendered)
        self.assertIn(
            "=== PERMANENT SPECIFICATION-INTEGRITY QUESTION ===", rendered
        )
        self.assertIn(
            "=== PERMANENT IMPLEMENTATION-CONFORMANCE QUESTION ===", rendered
        )
        self.assertIn(
            "What objective evidence proves this change satisfies the approved specification",
            rendered,
        )
        self.assertIn("violated clause (or NEW-CLAUSE)", rendered)
        self.assertIn("production detection signal", rendered)
        self.assertIn("containment/rollback/forward-recovery control", rendered)
        self.assertIn("INDETERMINATE rather than permission", rendered)
        self.assertIn("=== REACHABILITY HAS TWO INDEPENDENT AXES ===", rendered)
        self.assertIn(
            "CANNOT prove the dormant implementation conforms", rendered
        )
        self.assertIn("report it explicitly as an activation", rendered)
        self.assertIn("exact canonical output schema", rendered)
        self.assertNotIn('{"angle":', rendered)

        lifecycle_only_change = json.loads(json.dumps(learned))
        lifecycle_only_change["round"] = 999
        lifecycle_only_change["next_round_plan"]["mode"] = "repeat_sweep"
        self.assertEqual(
            rendered,
            loop.render_common(lifecycle_only_change, "different", "different"),
        )

    def test_angle_briefs_require_exact_assignment_without_historical_skip_language(self):
        angle_dir = MODULE_PATH.parent / "angles"
        for angle in sorted(angle_dir.glob("c*.txt")):
            brief = angle.read_text(encoding="utf-8")
            with self.subTest(angle=angle.name):
                self.assertIn("Review every runner-assigned byte", brief)
                self.assertNotIn("~40-file", brief)
                self.assertNotIn("do not re-report", brief.lower())
                self.assertNotIn("already being fixed", brief.lower())
                self.assertNotIn("never been audited", brief.lower())

    def test_historical_loop_documents_cannot_override_the_tracked_control_contract(self):
        repository = MODULE_PATH.parents[2]
        legacy_engine = (repository / "docs/history/LOOP_ENGINE.md").read_text(encoding="utf-8")
        claude_skill = (
            repository / ".claude/skills/masterpiece-round/SKILL.md"
        ).read_text(encoding="utf-8")
        handoff = (repository / "docs/CODEX_LOOP_HANDOFF.md").read_text(
            encoding="utf-8"
        )

        self.assertIn("SUPERSEDED — HISTORICAL INPUT", legacy_engine)
        self.assertIn("Any conflicting instruction below is void", legacy_engine)
        self.assertIn("Current-control precedence", claude_skill)
        self.assertIn("scripts/masterpiece/angles/manifest.json", claude_skill)
        self.assertNotIn("| 14 | Concurrency", claude_skill)
        self.assertNotIn("Dispatch SHORT agents (sonnet", claude_skill)
        self.assertIn("Current-control precedence", handoff)


class LoopCliProof(CheckerCliProof):
    def status_cycle(self, label, mutate, failure):
        script = self.copy_script("loop.py")
        state_path, state_value = self.status_fixture()
        original = state_path.read_bytes()
        reachable = self.root / "scripts/masterpiece/reachable_files.json"
        audited = self.root / "scripts/masterpiece/audited_files.json"
        retained = (reachable.read_bytes(), audited.read_bytes())

        def execute():
            before = state_path.read_bytes()
            result = self.run_python(script, "status")
            self.assertEqual(state_path.read_bytes(), before)
            self.assertEqual((reachable.read_bytes(), audited.read_bytes()), retained)
            return result

        self.cycle(
            label, execute, lambda: (mutate(state_value), state_path.write_text(json.dumps(state_value))),
            lambda: state_path.write_bytes(original), code=2, failure=failure,
            success="ledger_integrity: PASS (0 reasons)",
        )

    def test_status_rejects_an_unsupported_plan_through_the_cli(self):
        self.status_cycle(
            "loop-status-plan",
            lambda value: value["next_round_plan"].update(mode="unsupported-mode"),
            "unsupported round mode 'unsupported-mode'",
        )

    def test_status_rejects_a_failing_ledger_through_the_cli(self):
        self.status_cycle(
            "loop-status-ledger",
            lambda value: value.update(unadjudicated_critical_category_hypotheses=1),
            "ERROR: ledger integrity failed: 1 unadjudicated critical-category hypotheses",
        )

    def test_selftest_failure_reaches_the_cli_exit_status(self):
        script = self.copy_script("loop.py")
        # Corrupt only the real self-test's first disk-backed dispatch. The
        # collector and run_self_test execute unchanged, including their checks.
        driver = self.put("selftest-driver.py", """
import importlib.util
import sys
spec = importlib.util.spec_from_file_location('checker_loop', sys.argv[1])
loop = importlib.util.module_from_spec(spec)
spec.loader.exec_module(loop)
original = loop._qualification_fixture
def corrupt(*args, **kwargs):
    case = original(*args, **kwargs)
    path = case['round_dir'] / loop.DISPATCH_RECORD
    dispatch = loop.read_strict_json(path)
    dispatch['tasks'][1]['id'] = dispatch['tasks'][0]['id']
    loop.write_json_atomic(path, dispatch)
    return case
loop._qualification_fixture = corrupt
sys.exit(loop.main(['--self-test']))
""")
        before = script.read_bytes()
        result = self.run_python(driver, script)
        self.expect(result, 1, "SELF-TEST FAIL: a complete fresh audit was mistaken for a dead dispatch")
        self.assertEqual(script.read_bytes(), before)
        print("CLI-PROOF loop-self-test: corrupt real dispatch rc=1; SELF-TEST FAIL propagated")


if __name__ == "__main__":
    unittest.main()
