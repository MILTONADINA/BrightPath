#!/usr/bin/env python3
"""Mutation-sensitive tests for the loop's post-detection learning contract."""

import importlib.util
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path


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


if __name__ == "__main__":
    unittest.main()
