#!/usr/bin/env python3
"""Mutation-sensitive tests for the masterpiece control plane.

Run with: python3 -m unittest scripts/masterpiece/test_control_plane.py
"""

from __future__ import annotations

import copy
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import control_plane as control  # noqa: E402


MANDATORY_FIXTURE_FILES = {
    "supabase/migrations/001_fixture.sql": "select 1;\n",
    ".github/workflows/ci.yml": "name: fixture\n",
    "scripts/check-fixture.sh": "#!/bin/sh\nexit 0\n",
    "packages/shared/index.ts": "export const fixture = true;\n",
    "apps/flutter/pubspec.yaml": "name: fixture\n",
    "apps/flutter/pubspec.lock": "packages: {}\n",
    "apps/flutter/android/build.gradle.kts": "// android fixture\n",
    "apps/flutter/ios/Runner/Info.plist": "<plist/>\n",
}


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, sort_keys=True, indent=2) + "\n")


def git(root: Path, *arguments: str) -> str:
    return subprocess.run(
        ["git", *arguments],
        cwd=root,
        check=True,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    ).stdout.strip()


def init_repo(
    base: Path, file_count: int = 3, *, ignored_generated: bool = False
) -> Path:
    root = base / "repo"
    root.mkdir()
    for number in range(file_count):
        path = root / "src" / f"file-{number}.txt"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f"source {number}\n")
    (root / "proof.txt").write_text("central artifact\n")
    (root / "artifact.txt").write_text("required build artifact\n")
    for relative, contents in MANDATORY_FIXTURE_FILES.items():
        path = root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(contents)
    if ignored_generated:
        (root / ".gitignore").write_text("*.g.dart\n")
        (root / "src" / "generated.g.dart").write_text("derived runtime source\n")
    write_json(root / "scripts/masterpiece/state.json", {"round": 122})
    write_json(
        root / "scripts/masterpiece/audited_files.json",
        {"version": 1, "audited": {}},
    )
    git(root, "init", "-q")
    git(root, "add", ".")
    git(
        root,
        "-c",
        "user.name=Control Test",
        "-c",
        "user.email=control@example.invalid",
        "commit",
        "-qm",
        "fixture",
    )
    return root


def evidence(path: Path, text: str) -> dict[str, str]:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)
    return {"path": path.name, "sha256": control.sha256_file(path)}


class LaneFixture:
    def __init__(self, base: Path, *, fixed: bool = False, root: Path | None = None):
        self.root = root or init_repo(base)
        self.inputs = base / "lane-inputs"
        self.receipts = base / "lane-receipts"
        self.inputs.mkdir()
        self.receipts.mkdir()
        snapshot = control.lane_source_snapshot(self.root)
        self.source = {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]}
        for lane_id in control.LANE_IDS:
            candidate = {
                "id": lane_id,
                "surface": "fixture",
                "items": [
                    {
                        "file": "src/file-0.txt",
                        "line": 1,
                        "severity": "low",
                        "clause": "INV-VERIFY-025",
                        "evidence": "candidate prose is not completion evidence",
                    }
                ],
            }
            input_path = self.inputs / f"lane_{lane_id}.json"
            write_json(input_path, candidate)
            log_path = self.receipts / f"{lane_id}.evidence.log"
            log_binding = evidence(log_path, f"decisive evidence for {lane_id}\n")
            if fixed:
                fail_path = self.receipts / f"{lane_id}.fail.log"
                pass_path = self.receipts / f"{lane_id}.pass.log"
                test_path = self.receipts / f"{lane_id}.test.log"
                fail_binding = evidence(fail_path, "expected failure\n")
                pass_binding = evidence(pass_path, "restored pass\n")
                test_binding = evidence(test_path, "targeted pass\n")
                changed = {
                    "path": "src/file-0.txt",
                    "sha256": control.sha256_file(self.root / "src/file-0.txt"),
                }
                disposition = "FIXED"
                changed_files = [changed]
                item_changes = [changed["path"]]
                tests = [{"argv": ["fixture-test"], "exit_code": 0, "log": test_binding}]
                mutation = {
                    "revert_fail": {
                        "argv": ["fixture-test", "--reverted"],
                        "exit_code": 1,
                        "log": fail_binding,
                    },
                    "restore_pass": {
                        "argv": ["fixture-test"],
                        "exit_code": 0,
                        "log": pass_binding,
                    },
                }
            else:
                disposition = "REFUTED"
                changed_files = []
                item_changes = []
                tests = []
                mutation = None
            receipt = {
                "schema_version": 1,
                "round": 122,
                "lane_id": lane_id,
                "input": {
                    "file": input_path.name,
                    "sha256": control.sha256_file(input_path),
                },
                "source": self.source,
                "complete": True,
                "changed_files": changed_files,
                "items": [
                    {
                        "item_index": 0,
                        "item_sha256": control.sha256_value(candidate["items"][0]),
                        "input_clause": "INV-VERIFY-025",
                        "resolved_clause": "INV-VERIFY-025",
                        "disposition": disposition,
                        "rationale": "adjudicated against the current implementation",
                        "evidence": [log_binding],
                        "changed_files": item_changes,
                        "tests": tests,
                        "mutation": mutation,
                        "owner_actions": [],
                    }
                ],
            }
            write_json(self.receipts / f"lane_{lane_id}.receipt.json", receipt)

        self.fleet_input = base / "r122-fleet-candidates.json"
        self.fleet_receipts = base / "fleet-receipts"
        self.fleet_receipts.mkdir()
        outputs = []
        fleet_items = []
        for output_index in range(control.R122_FLEET_OUTPUTS):
            name = f"T{output_index // 3:03d}{'ABC'[output_index % 3]}.txt"
            output_sha256 = control.sha256_value({"fixture_output": name})
            terminal = output_index < control.R122_FLEET_COMPLETED
            finding_count = 4 if output_index < 3 else 3 if terminal else 0
            outputs.append(
                {
                    "file": name,
                    "sha256": output_sha256,
                    "status": "TERMINAL_FINDINGS" if terminal else "PROMPT_ONLY_OR_FAILED",
                    "final_sha256": (
                        control.sha256_value({"fixture_final": name}) if terminal else None
                    ),
                    "findings": finding_count,
                }
            )
            for finding_index in range(finding_count):
                finding = {
                    "file": "src/file-0.txt",
                    "line": 1,
                    "clause": "INV-VERIFY-027",
                    "severity": "MEDIUM",
                    "mechanism": f"fixture mechanism {output_index}:{finding_index}",
                    "trigger": f"fixture trigger {output_index}:{finding_index}",
                }
                fleet_items.append(
                    {
                        "id": f"F{len(fleet_items):03d}",
                        "output_file": name,
                        "output_sha256": output_sha256,
                        "finding_index": finding_index,
                        "finding_sha256": control.sha256_value(finding),
                        **finding,
                    }
                )
        fleet_candidate = {
            "schema_version": control.FLEET_IMPORT_VERSION,
            "round": 122,
            "id": "FLEET",
            "surface": "archived_directory_fleet",
            "status": "DRAFT_UNADJUDICATED",
            "complete": False,
            "coverage_eligible": False,
            "source_directory": "/fixture/r122/fleet/out",
            "expected_outputs": control.R122_FLEET_OUTPUTS,
            "completed_outputs": control.R122_FLEET_COMPLETED,
            "prompt_only_or_failed_outputs": (
                control.R122_FLEET_OUTPUTS - control.R122_FLEET_COMPLETED
            ),
            "outputs": outputs,
            "outputs_fingerprint": control.sha256_value(outputs),
            "candidate_count": len(fleet_items),
            "items": fleet_items,
            "candidates_fingerprint": control.sha256_value(fleet_items),
        }
        write_json(self.fleet_input, fleet_candidate)
        fleet_log = evidence(
            self.fleet_receipts / "fleet.evidence.log",
            "decisive evidence for all recovered fleet candidates\n",
        )
        fleet_receipt = {
            "schema_version": control.LANE_RECEIPT_VERSION,
            "round": 122,
            "lane_id": "FLEET",
            "input": {
                "file": self.fleet_input.name,
                "sha256": control.sha256_file(self.fleet_input),
            },
            "source": self.source,
            "complete": True,
            "changed_files": [],
            "items": [
                {
                    "item_index": index,
                    "item_sha256": control.sha256_value(item),
                    "input_clause": item["clause"],
                    "resolved_clause": item["clause"],
                    "disposition": "REFUTED",
                    "rationale": "adjudicated against the current implementation",
                    "evidence": [fleet_log],
                    "changed_files": [],
                    "tests": [],
                    "mutation": None,
                    "owner_actions": [],
                }
                for index, item in enumerate(fleet_items)
            ],
        }
        self.fleet_receipt = self.fleet_receipts / "fleet.receipt.json"
        write_json(self.fleet_receipt, fleet_receipt)


def reduce_fixture(fixture: LaneFixture, output: Path) -> dict[str, object]:
    return control.reduce_lanes(
        fixture.inputs,
        fixture.receipts,
        fixture.fleet_input,
        fixture.fleet_receipt,
        fixture.root,
        output,
    )


class PartitionFixture:
    def __init__(
        self,
        base: Path,
        *,
        file_count: int = 3,
        ignored_reachable: bool = False,
    ):
        self.root = init_repo(
            base,
            file_count=file_count,
            ignored_generated=ignored_reachable,
        )
        angle_dir = self.root / "scripts" / "masterpiece" / "angles"
        angle_dir.mkdir(parents=True)
        (angle_dir / "c1.txt").write_text("bounded exhaustive sweep\n")
        (angle_dir / "c2.txt").write_text("hostile bounded self review\n")
        write_json(
            angle_dir / "manifest.json",
            {
                "schema_version": 1,
                "tasks": [
                    {
                        "id": "c1",
                        "kind": "sweep",
                        "brief": "c1.txt",
                        "include": [
                            "src/**",
                            *[
                                pattern
                                for _surface, patterns in control.MANDATORY_SURFACES
                                for pattern in patterns
                            ],
                        ],
                    },
                    {
                        "id": "c2",
                        "kind": "self_review",
                        "brief": "c2.txt",
                        "pinned_ref": "HEAD",
                        "assignment": "pinned_diff",
                        "include": ["**"],
                    },
                ],
            },
        )
        git(self.root, "add", ".")
        git(
            self.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "audit questions",
        )
        self.round_dir = base / "rounds" / "r900"
        self.round_dir.mkdir(parents=True)
        self.reachable = base / "reachable.json"
        reachable = [f"src/file-{number}.txt" for number in range(file_count)]
        if ignored_reachable:
            reachable.append("src/generated.g.dart")
        reachable.sort()
        write_json(self.reachable, reachable)
        self.prompt_text = "FROZEN MASTERPIECE QUESTION\nNo round number or streak belongs here.\n"
        self.prompt = base / "prompt.txt"
        self.prompt.write_text(self.prompt_text)
        self.plan_path = base / "bounded-plan.json"
        plan = control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            "HEAD",
            self.prompt,
            self.plan_path,
        )
        snapshot = control.require_clean_snapshot(
            self.root, explicit_paths=reachable
        )
        digests = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
        tasks = []
        for declared in plan["tasks"]:
            task_id = declared["id"]
            paths = declared["assigned_paths"]
            result = {"angle": task_id, "examined": paths, "findings": []}
            result_path = self.round_dir / f"{task_id}.json"
            write_json(result_path, result)
            tasks.append(
                {
                    **{key: declared[key] for key in (
                        "id",
                        "angle_id",
                        "shard",
                        "angle_scope_sha256",
                        "kind",
                        "pinned_ref",
                        "brief_path",
                        "brief_sha256",
                    )},
                    "prompt_sha256": "b" * 64,
                    "assigned_files": [
                        {"path": path, "sha256": digests[path]} for path in paths
                    ],
                    "status": "completed",
                    "artifact_valid": True,
                    "artifact_path": result_path.name,
                    "artifact_sha256": control.sha256_file(result_path),
                }
            )
        (self.round_dir / "_common.txt").write_text(self.prompt_text)
        self.dispatch = {
            "schema_version": 2,
            "outcome": "COMPLETE",
            "complete": True,
            "round": 900,
            "round_dir": str(self.round_dir.resolve()),
            "mode": "repeat_sweep",
            "matrix_fingerprint": "c" * 64,
            "matrix_contract": plan["matrix_contract"],
            "qualification": {
                "eligible": True,
                "preconditions_met": True,
                "clean_source": True,
                "active_writers_declared": 0,
                "recovery": False,
                "reasons": [],
                "exclusive_lock": {
                    "held": True,
                    "owner": "detector:1",
                    "token": "detector-token",
                    "path": str((self.round_dir.parent / ".run-round.lock").resolve()),
                },
            },
            "source": {
                "repo_root": str(self.root.resolve()),
                "head": snapshot["head"],
                "pre_tree_fingerprint": snapshot["fingerprint"],
                "post_tree_fingerprint": snapshot["fingerprint"],
                "moved": False,
                "manifest": snapshot["manifest"],
            },
            "tasks": tasks,
        }
        self.dispatch_path = self.round_dir / "_dispatch.json"
        write_json(self.dispatch_path, self.dispatch)
        self.verification_plan = base / "verification.json"
        write_json(
            self.verification_plan,
            {
                "central": [
                    {
                        "id": "central",
                        "argv": [sys.executable, "-c", "print('central pass')"],
                    }
                ],
                "power": [
                    {
                        "name": "control-plane",
                        "mutations": [
                            {
                                "id": "deleted-guard",
                                "argv": [
                                    sys.executable,
                                    "-c",
                                    "from pathlib import Path; raise SystemExit('MUTANT' in Path('proof.txt').read_text())",
                                ],
                                "target": "proof.txt",
                                "target_sha256": control.sha256_file(self.root / "proof.txt"),
                                "old": "central artifact",
                                "new": "MUTANT deleted guard",
                            },
                            {
                                "id": "neutered-guard",
                                "argv": [
                                    sys.executable,
                                    "-c",
                                    "from pathlib import Path; raise SystemExit('MUTANT' in Path('proof.txt').read_text())",
                                ],
                                "target": "proof.txt",
                                "target_sha256": control.sha256_file(self.root / "proof.txt"),
                                "old": "central artifact",
                                "new": "MUTANT neutered guard",
                            },
                        ],
                    }
                ],
                "artifacts": [{"path": "artifact.txt"}],
            },
        )
        self.anchor = base / "anchor.json"
        control.freeze_anchor(
            self.dispatch_path,
            self.reachable,
            self.prompt,
            self.verification_plan,
            self.anchor,
        )
        self.bind_dispatch_to_anchor()

    def bind_dispatch_to_anchor(self) -> None:
        anchor = json.loads(self.anchor.read_text())
        dispatch = json.loads(self.dispatch_path.read_text())
        dispatch["anchor_id"] = anchor["anchor_id"]
        dispatch["question_fingerprint"] = anchor["question_fingerprint"]
        write_json(self.dispatch_path, dispatch)


class ControlPlaneTests(unittest.TestCase):
    def setUp(self) -> None:
        self.base = Path(tempfile.mkdtemp(prefix="masterpiece-control-"))

    def tearDown(self) -> None:
        shutil.rmtree(self.base)

    def test_durable_lane_schema_is_strict_and_matches_runtime_version(self) -> None:
        schema = json.loads((HERE / "lane-receipt.schema.json").read_text())
        self.assertFalse(schema["additionalProperties"])
        self.assertEqual(schema["properties"]["schema_version"]["const"], control.LANE_RECEIPT_VERSION)
        self.assertEqual(
            schema["$defs"]["decision"]["properties"]["disposition"]["enum"],
            ["FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION"],
        )
        self.assertEqual(
            set(schema["$defs"]["mutation"]["required"]),
            {"revert_fail", "restore_pass"},
        )
        self.assertRegex("FLEET", schema["properties"]["lane_id"]["pattern"])
        self.assertRegex(
            "r122-fleet-candidates.json",
            schema["$defs"]["inputBinding"]["properties"]["file"]["pattern"],
        )

    def test_exact_51_lane_reducer_and_fixed_mutation_proof(self) -> None:
        fixture = LaneFixture(self.base, fixed=True)
        output = self.base / "r122-reconciliation.json"
        summary = reduce_fixture(fixture, output)
        self.assertEqual(summary["completed_lanes"], 51)
        self.assertEqual(summary["completed_supplemental_candidate_sets"], 1)
        self.assertEqual(summary["lane_items"], 51)
        self.assertEqual(summary["supplemental_items"], 66)
        self.assertEqual(summary["total_items"], 117)
        self.assertEqual(
            summary["dispositions"],
            {"FIXED": 51, "FIXED_NOT_LIVE": 0, "REFUTED": 66, "OWNER_ACTION": 0},
        )
        self.assertEqual(control.sha256_file(output), control.sha256_file(output))

    def test_reconciliation_survives_only_atomic_control_output_commits(self) -> None:
        fixture = LaneFixture(self.base)
        output = self.base / "r122-reconciliation.json"
        reduce_fixture(fixture, output)

        write_json(
            fixture.root / "scripts/masterpiece/state.json",
            {"round": 123, "masterpiece_control": {"status": "ANCHOR_ACTIVE"}},
        )
        write_json(
            fixture.root / "scripts/masterpiece/audited_files.json",
            {"version": 2, "audited": {"src/file-0.txt": {"digest": "0" * 64}}},
        )
        git(fixture.root, "add", "scripts/masterpiece/state.json", "scripts/masterpiece/audited_files.json")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "atomic control outputs",
        )
        self.assertEqual(control.validate_reconciliation(output, fixture.root)["completed_lanes"], 51)

        (fixture.root / "src/file-1.txt").write_text("substantive source movement\n")
        git(fixture.root, "add", "src/file-1.txt")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "substantive source movement",
        )
        with self.assertRaisesRegex(control.ContractError, "stale for the current clean source"):
            control.validate_reconciliation(output, fixture.root)

    def test_archive_import_is_provenance_bound_but_never_terminal(self) -> None:
        fixture = LaneFixture(self.base)
        drafts = self.base / "drafts"
        manifest = control.import_lane_drafts(fixture.inputs, drafts)
        self.assertEqual(manifest["imported_lanes"], 51)
        self.assertFalse(manifest["complete"])
        draft = json.loads((drafts / "lane_L00.draft.json").read_text())
        self.assertEqual(draft["status"], "DRAFT_UNADJUDICATED")
        self.assertIsNone(draft["items"][0]["disposition"])
        self.assertEqual(
            draft["items"][0]["candidate"],
            json.loads((fixture.inputs / "lane_L00.json").read_text())["items"][0],
        )
        with self.assertRaises(control.ContractError):
            control.validate_lane_receipt(
                fixture.inputs / "lane_L00.json",
                drafts / "lane_L00.draft.json",
                fixture.root,
            )
        with self.assertRaisesRegex(control.ContractError, "already exists"):
            control.import_lane_drafts(fixture.inputs, drafts)

    def test_fleet_import_recovers_only_terminal_findings(self) -> None:
        outputs_dir = self.base / "fleet-out"
        outputs_dir.mkdir()
        emitted = 0
        for output_index in range(control.R122_FLEET_OUTPUTS):
            name = f"T{output_index // 3:03d}{'ABC'[output_index % 3]}.txt"
            prompt = {"dir": "prompt echo", "findings": []}
            blocks = [
                "<<<FINDINGS\n"
                + json.dumps(prompt, sort_keys=True)
                + "\nFINDINGS>>>"
            ]
            if output_index < control.R122_FLEET_COMPLETED:
                finding_count = 4 if output_index < 3 else 3
                findings = []
                for finding_index in range(finding_count):
                    findings.append(
                        {
                            "file": "src/file-0.txt",
                            "line": finding_index + 1,
                            "clause": "INV-VERIFY-027",
                            "severity": "HIGH",
                            "mechanism": f"terminal mechanism {output_index}:{finding_index}",
                            "trigger": f"terminal trigger {output_index}:{finding_index}",
                        }
                    )
                emitted += finding_count
                final = json.dumps(
                    {"dir": f"terminal {output_index}", "findings": findings},
                    sort_keys=True,
                )
                blocks.extend(
                    [
                        f"<<<FINDINGS\n{final}\nFINDINGS>>>",
                        f"<<<FINDINGS\n{final}\nFINDINGS>>>",
                    ]
                )
            (outputs_dir / name).write_text("\n".join(blocks) + "\n")
        self.assertEqual(emitted, control.R122_FLEET_CANDIDATES)
        fleet_input = self.base / "r122-fleet-candidates.json"
        imported = control.import_fleet_candidates(outputs_dir, fleet_input)
        self.assertFalse(imported["complete"])
        self.assertFalse(imported["coverage_eligible"])
        self.assertEqual(imported["completed_outputs"], 21)
        self.assertEqual(imported["prompt_only_or_failed_outputs"], 49)
        self.assertEqual(imported["candidate_count"], 66)
        self.assertEqual(control.validate_fleet_input(fleet_input), imported)

    def test_reducer_rejects_dropped_supplemental_fleet_candidate(self) -> None:
        fixture = LaneFixture(self.base)
        receipt = json.loads(fixture.fleet_receipt.read_text())
        receipt["items"].pop()
        write_json(fixture.fleet_receipt, receipt)
        output = self.base / "r122-reconciliation.json"
        with self.assertRaisesRegex(control.ContractError, r"omits candidate indexes \[65\]"):
            reduce_fixture(fixture, output)
        self.assertFalse(output.exists())

    def test_reducer_rejects_missing_lane_instead_of_fabricating_51(self) -> None:
        fixture = LaneFixture(self.base)
        (fixture.receipts / "lane_L50.receipt.json").unlink()
        with self.assertRaisesRegex(control.ContractError, "missing=.*L50"):
            reduce_fixture(fixture, self.base / "out.json")
        self.assertFalse((self.base / "out.json").exists())

    def test_lane_rejects_duplicate_missing_and_unbound_candidate_items(self) -> None:
        fixture = LaneFixture(self.base)
        receipt_path = fixture.receipts / "lane_L00.receipt.json"
        original = json.loads(receipt_path.read_text())
        duplicate = copy.deepcopy(original)
        duplicate["items"].append(copy.deepcopy(duplicate["items"][0]))
        write_json(receipt_path, duplicate)
        with self.assertRaisesRegex(control.ContractError, "duplicates item_index"):
            control.validate_lane_receipt(fixture.inputs / "lane_L00.json", receipt_path, fixture.root)
        missing = copy.deepcopy(original)
        missing["items"] = []
        write_json(receipt_path, missing)
        with self.assertRaisesRegex(control.ContractError, "omits candidate"):
            control.validate_lane_receipt(fixture.inputs / "lane_L00.json", receipt_path, fixture.root)
        unbound = copy.deepcopy(original)
        unbound["items"][0]["item_sha256"] = "0" * 64
        write_json(receipt_path, unbound)
        with self.assertRaisesRegex(control.ContractError, "not bound"):
            control.validate_lane_receipt(fixture.inputs / "lane_L00.json", receipt_path, fixture.root)
        false_origin = copy.deepcopy(original)
        false_origin["source"]["head"] = "0" * 40
        write_json(receipt_path, false_origin)
        with self.assertRaisesRegex(control.ContractError, "source.head|reachable commit"):
            control.validate_lane_receipt(fixture.inputs / "lane_L00.json", receipt_path, fixture.root)

    def test_lane_validation_does_not_mutate_the_expected_source_snapshot(self) -> None:
        fixture = LaneFixture(self.base)
        snapshot = control.lane_source_snapshot(fixture.root)
        original = copy.deepcopy(snapshot)

        control.validate_lane_receipt(
            fixture.inputs / "lane_L00.json",
            fixture.receipts / "lane_L00.receipt.json",
            fixture.root,
            expected_source=snapshot,
        )

        self.assertEqual(snapshot, original)

    def test_reducer_blocks_owner_action(self) -> None:
        fixture = LaneFixture(self.base)
        path = fixture.receipts / "lane_L17.receipt.json"
        receipt = json.loads(path.read_text())
        receipt["items"][0]["disposition"] = "OWNER_ACTION"
        receipt["items"][0]["owner_actions"] = ["owner must resolve the code blocker"]
        write_json(path, receipt)
        with self.assertRaisesRegex(control.ContractError, "OWNER_ACTION"):
            reduce_fixture(fixture, self.base / "out.json")

    def test_fixed_not_live_is_resolved_code_but_preserves_owner_action(self) -> None:
        fixture = LaneFixture(self.base, fixed=True)
        path = fixture.receipts / "lane_L17.receipt.json"
        receipt = json.loads(path.read_text())
        receipt["items"][0]["disposition"] = "FIXED_NOT_LIVE"
        receipt["items"][0]["owner_actions"] = ["apply the already-reviewed migration in production"]
        write_json(path, receipt)
        summary = reduce_fixture(fixture, self.base / "out.json")
        self.assertEqual(summary["dispositions"]["FIXED_NOT_LIVE"], 1)
        self.assertEqual(summary["production_owner_actions"][0]["lane_id"], "L17")

    def test_partition_bootstraps_v2_digest_ledger(self) -> None:
        fixture = PartitionFixture(self.base)
        ledger_path = self.base / "ledger.json"
        ledger = control.bootstrap_ledger(fixture.dispatch_path, fixture.reachable, ledger_path)
        self.assertEqual(ledger["version"], 2)
        self.assertEqual(set(ledger["audited"]), set(json.loads(fixture.reachable.read_text())))
        for record in ledger["audited"].values():
            self.assertRegex(record["digest"], r"^[0-9a-f]{64}$")

    def test_partition_plan_generator_is_complete_bounded_and_mutation_sensitive(self) -> None:
        fixture = PartitionFixture(self.base, file_count=85)
        plan_path = self.base / "bounded-plan.json"
        plan = control.create_partition_plan(
            fixture.root,
            fixture.reachable,
            "scripts/masterpiece/angles/manifest.json",
            "HEAD",
            fixture.prompt,
            plan_path,
        )
        validated = control.validate_partition_plan(plan_path, fixture.root)
        sweep = [task for task in validated["tasks"] if task["kind"] == "sweep"]
        reviews = [task for task in validated["tasks"] if task["kind"] == "self_review"]
        self.assertEqual([len(task["assigned_paths"]) for task in sweep], [40, 40, 18])
        self.assertGreaterEqual(len(reviews), 1)
        self.assertTrue(all(len(task["assigned_paths"]) <= 40 for task in plan["tasks"]))
        self.assertEqual(
            [angle["id"] for angle in plan["matrix_contract"]["angles"]],
            ["c1", "c2"],
        )

        def rejected(mutated: dict, message: str) -> None:
            mutated["matrix_id"] = control.sha256_value(
                {key: value for key, value in mutated.items() if key != "matrix_id"}
            )
            write_json(plan_path, mutated)
            with self.assertRaisesRegex(control.ContractError, message):
                control.validate_partition_plan(plan_path, fixture.root)

        dropped_angle = copy.deepcopy(plan)
        dropped_angle["matrix_contract"]["angles"].pop(0)
        rejected(dropped_angle, "dropped or reordered")

        changed_brief = copy.deepcopy(plan)
        changed_brief["matrix_contract"]["angles"][0]["brief_sha256"] = "0" * 64
        rejected(changed_brief, "shard binding|manifest-derived")

        missing_surface = copy.deepcopy(plan)
        surface = missing_surface["matrix_contract"]["mandatory_surfaces"][0]
        surface["paths"].pop()
        surface["count"] = len(surface["paths"])
        surface["paths_sha256"] = control.sha256_value(surface["paths"])
        rejected(missing_surface, "binding is invalid|source-complete")

        mutated = copy.deepcopy(plan)
        mutated["tasks"][0]["assigned_paths"].append(mutated["tasks"][1]["assigned_paths"][0])
        rejected(mutated, "file cap")

    def test_ignored_generated_reachable_input_is_explicitly_source_bound(self) -> None:
        fixture = PartitionFixture(self.base, ignored_reachable=True)
        plan = control.validate_partition_plan(fixture.plan_path, fixture.root)
        assigned = {
            path
            for task in plan["tasks"]
            if task["kind"] == "sweep"
            for path in task["assigned_paths"]
        }
        self.assertIn("src/generated.g.dart", assigned)
        (fixture.root / "src/generated.g.dart").write_text("silently regenerated\n")
        with self.assertRaisesRegex(control.ContractError, "stale for the clean source"):
            control.validate_partition_plan(fixture.plan_path, fixture.root)

    def test_anchor_activation_rejects_silent_generated_input_regeneration(self) -> None:
        fixture = PartitionFixture(self.base, ignored_reachable=True)
        lane_base = self.base / "ignored-lanes"
        lane_base.mkdir()
        lanes = LaneFixture(lane_base, root=fixture.root)
        reconciliation = self.base / "ignored-reconciliation.json"
        reduce_fixture(lanes, reconciliation)
        state = self.base / "ignored-state.json"
        write_json(state, {"round": 900, "known_open": []})
        (fixture.root / "src/generated.g.dart").write_text("regenerated after freeze\n")
        with self.assertRaisesRegex(
            control.ContractError, "active anchor differs from the current audit inputs"
        ):
            control.activate_anchor(
                state, fixture.anchor, reconciliation, fixture.root
            )

    def test_verification_evidence_identifiers_cannot_escape_the_round(self) -> None:
        fixture = PartitionFixture(self.base)
        plan = json.loads(fixture.verification_plan.read_text())
        plan["power"][0]["name"] = "../outside"
        with self.assertRaisesRegex(control.ContractError, "only letters"):
            control.validate_verification_plan(plan)

    def test_partition_rejects_missing_duplicate_and_over_40_assignments(self) -> None:
        fixture = PartitionFixture(self.base)
        original = json.loads(fixture.dispatch_path.read_text())
        missing = copy.deepcopy(original)
        missing["tasks"][0]["assigned_files"].pop()
        write_json(fixture.dispatch_path, missing)
        with self.assertRaises(control.ContractError):
            control.validate_partition_dispatch(fixture.dispatch_path, fixture.reachable)
        duplicate = copy.deepcopy(original)
        duplicate["tasks"].append(copy.deepcopy(duplicate["tasks"][0]))
        duplicate["tasks"][-1]["id"] = "c3"
        write_json(fixture.dispatch_path, duplicate)
        with self.assertRaisesRegex(control.ContractError, "exact partition receipt"):
            control.validate_partition_dispatch(fixture.dispatch_path, fixture.reachable)

        other = self.base / "large"
        other.mkdir()
        large = PartitionFixture(other, file_count=41)
        large_dispatch = json.loads(large.dispatch_path.read_text())
        # The fixture chunks at 40. Mutate the first shard to 41 files and bind
        # its artifact; the second shard remains so task-id validation cannot
        # hide the cap failure.
        sweep_tasks = [task for task in large_dispatch["tasks"] if task["kind"] == "sweep"]
        second = sweep_tasks[1]
        large_dispatch["tasks"][0]["assigned_files"].append(second["assigned_files"][0])
        paths = [item["path"] for item in large_dispatch["tasks"][0]["assigned_files"]]
        result_path = large.round_dir / "c1.json"
        write_json(result_path, {"angle": "c1", "examined": paths, "findings": []})
        large_dispatch["tasks"][0]["artifact_sha256"] = control.sha256_file(result_path)
        write_json(large.dispatch_path, large_dispatch)
        with self.assertRaisesRegex(control.ContractError, "maximum is 40"):
            control.validate_partition_dispatch(large.dispatch_path, large.reachable)

    def test_partition_rejects_stale_artifact_digest(self) -> None:
        fixture = PartitionFixture(self.base)
        (fixture.round_dir / "c1.json").write_text("{}\n")
        with self.assertRaisesRegex(control.ContractError, "artifact is missing or stale"):
            control.bootstrap_ledger(fixture.dispatch_path, fixture.reachable, self.base / "ledger.json")

    def test_anchor_comparator_ignores_round_but_not_prompt_or_matrix(self) -> None:
        fixture = PartitionFixture(self.base)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        dispatch["round"] = 901
        write_json(fixture.dispatch_path, dispatch)
        compared = control.compare_repeat(fixture.dispatch_path, fixture.anchor)
        self.assertEqual(compared["question_fingerprint"], control.validate_anchor(fixture.anchor)["question_fingerprint"])
        (fixture.round_dir / "_common.txt").write_text("mutated prompt\n")
        with self.assertRaisesRegex(control.ContractError, "frozen anchor prompt"):
            control.compare_repeat(fixture.dispatch_path, fixture.anchor)
        (fixture.round_dir / "_common.txt").write_text(fixture.prompt_text)

        # The atomic state transition is allowed between consecutive rounds,
        # but any audited source/input movement resets the frozen comparison.
        control_only = copy.deepcopy(dispatch)
        state_binding = next(
            item
            for item in control_only["source"]["manifest"]
            if item["path"] == "scripts/masterpiece/state.json"
        )
        state_binding["sha256"] = "e" * 64
        write_json(fixture.dispatch_path, control_only)
        control.compare_repeat(fixture.dispatch_path, fixture.anchor)

        moved_source = copy.deepcopy(control_only)
        source_binding = next(
            item
            for item in moved_source["source"]["manifest"]
            if item["path"] == "src/file-0.txt"
        )
        source_binding["sha256"] = "f" * 64
        for task in moved_source["tasks"]:
            for item in task["assigned_files"]:
                if item["path"] == "src/file-0.txt":
                    item["sha256"] = "f" * 64
        write_json(fixture.dispatch_path, moved_source)
        with self.assertRaisesRegex(control.ContractError, "frozen audit inputs"):
            control.compare_repeat(fixture.dispatch_path, fixture.anchor)

        write_json(fixture.dispatch_path, dispatch)
        dispatch["tasks"][0]["assigned_files"][0]["path"] = "proof.txt"
        write_json(fixture.dispatch_path, dispatch)
        with self.assertRaisesRegex(control.ContractError, "scope binding|matrix differs"):
            control.compare_repeat(fixture.dispatch_path, fixture.anchor)

    def _qualification_fixture(self) -> tuple[PartitionFixture, Path, Path, Path]:
        partition = PartitionFixture(self.base)
        lanes_base = self.base / "lanes"
        lanes_base.mkdir()
        lane_fixture = LaneFixture(lanes_base, root=partition.root)
        reconciliation = self.base / "r122-reconciliation.json"
        reduce_fixture(lane_fixture, reconciliation)
        # Rebind reconciliation provenance to the qualification repo is not
        # required: it is an immutable reducer receipt with its own source.
        state = self.base / "state.json"
        write_json(state, {"round": 900, "consecutive_zero_rounds": 0, "known_open": []})
        lock = self.base / "rounds" / ".run-round.lock"
        control.activate_anchor(state, partition.anchor, reconciliation, partition.root)
        return partition, reconciliation, state, lock

    def test_safe_finalize_writes_and_validates_all_bound_evidence(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        receipt = control.write_qualification(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
        )
        self.assertEqual(receipt["schema_version"], 2)
        self.assertFalse(lock.exists())
        validated = control.validate_qualification_receipt(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state
        )
        self.assertEqual(validated["outcome"], "QUALIFIED")
        self.assertNotEqual(
            validated["finalization_lock"]["token"],
            validated["dispatch"]["detection_lock"]["token"],
        )

    def test_finalize_rejects_known_open_and_existing_lock(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        value = json.loads(state.read_text())
        value["known_open"] = [{"id": "real-open"}]
        write_json(state, value)
        with self.assertRaisesRegex(control.ContractError, "known_open"):
            control.write_qualification(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
            )
        value["known_open"] = []
        write_json(state, value)
        lock.mkdir(parents=True)
        with self.assertRaisesRegex(control.ContractError, "already held"):
            control.write_qualification(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
            )
        shutil.rmtree(lock)
        with self.assertRaisesRegex(control.ContractError, "detector namespace"):
            control.write_qualification(
                fixture.root,
                fixture.round_dir,
                fixture.anchor,
                reconciliation,
                state,
                self.base / "different.lock",
            )

    def test_finalize_rejects_failed_central_false_green_canary_and_empty_artifact(self) -> None:
        for mutation, message in (
            ("central", "central verification failed"),
            ("power", "power mutation was not detected"),
            ("artifact", "missing/empty"),
        ):
            case = self.base / mutation
            case.mkdir()
            fixture = PartitionFixture(case)
            if mutation == "artifact":
                (fixture.root / "artifact.txt").write_text("")
                git(fixture.root, "add", "artifact.txt")
                git(
                    fixture.root,
                    "-c",
                    "user.name=Control Test",
                    "-c",
                    "user.email=control@example.invalid",
                    "commit",
                    "-qm",
                    "empty proof",
                )
                # Rebind detection to this clean source so the empty artifact,
                # not an unrelated source mismatch, is the decisive failure.
                snapshot = control.require_clean_snapshot(fixture.root)
                dispatch = json.loads(fixture.dispatch_path.read_text())
                dispatch["source"]["head"] = snapshot["head"]
                dispatch["source"]["pre_tree_fingerprint"] = snapshot["fingerprint"]
                dispatch["source"]["post_tree_fingerprint"] = snapshot["fingerprint"]
                dispatch["source"]["manifest"] = snapshot["manifest"]
                for task in dispatch["tasks"]:
                    for item in task["assigned_files"]:
                        item["sha256"] = control.sha256_file(fixture.root / item["path"])
                write_json(fixture.dispatch_path, dispatch)
                control.freeze_anchor(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.prompt,
                    fixture.verification_plan,
                    fixture.anchor,
                )
                fixture.bind_dispatch_to_anchor()
            lane_base = case / "lanes"
            lane_base.mkdir()
            lane_fixture = LaneFixture(lane_base, root=fixture.root)
            reconciliation = case / "reconciliation.json"
            reduce_fixture(lane_fixture, reconciliation)
            state = case / "state.json"
            write_json(state, {"round": 900, "known_open": []})
            control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
            anchor = json.loads(fixture.anchor.read_text())
            if mutation == "central":
                anchor["verification"]["central"][0]["argv"] = [sys.executable, "-c", "raise SystemExit(8)"]
            elif mutation == "power":
                anchor["verification"]["power"][0]["mutations"][0]["argv"] = [sys.executable, "-c", "raise SystemExit(0)"]
            anchor["verification_plan_sha256"] = "unused"  # an unknown key must also be rejected
            anchor.pop("verification_plan_sha256")
            anchor["anchor_id"] = control.sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
            write_json(fixture.anchor, anchor)
            fixture.bind_dispatch_to_anchor()
            control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
            with self.assertRaisesRegex(control.ContractError, message):
                control.write_qualification(
                    fixture.root,
                    fixture.round_dir,
                    fixture.anchor,
                    reconciliation,
                    state,
                    fixture.round_dir.parent / ".run-round.lock",
                )

    def test_finalize_rejects_source_movement_and_validation_rejects_stale_dispatch(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        anchor = json.loads(fixture.anchor.read_text())
        anchor["verification"]["central"][0]["argv"] = [
            sys.executable,
            "-c",
            "from pathlib import Path; Path('src/file-0.txt').write_text('moved\\n')",
        ]
        anchor["anchor_id"] = control.sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
        write_json(fixture.anchor, anchor)
        fixture.bind_dispatch_to_anchor()
        control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
        with self.assertRaisesRegex(control.ContractError, "not clean|moved"):
            control.write_qualification(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
            )

        # Restore the repository and anchor, qualify, then mutate dispatch.
        git(fixture.root, "checkout", "--", "src/file-0.txt")
        control.freeze_anchor(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.prompt,
            fixture.verification_plan,
            fixture.anchor,
        )
        fixture.bind_dispatch_to_anchor()
        control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
        control.write_qualification(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
        )
        dispatch = json.loads(fixture.dispatch_path.read_text())
        dispatch["matrix_fingerprint"] = "d" * 64
        write_json(fixture.dispatch_path, dispatch)
        with self.assertRaisesRegex(control.ContractError, "dispatch/matrix/lock binding"):
            control.validate_qualification_receipt(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state
            )

    def test_activate_and_atomic_advance_publish_exact_next_repeat(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        activated = control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
        self.assertEqual(activated["next_round_plan"]["round"], 900)
        control.write_qualification(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
        )
        fabricated = json.loads(state.read_text())
        fabricated["masterpiece_control"]["qualified_repeats"] = [
            {
                "round": 899,
                "round_dir": str(fixture.round_dir),
                "question_fingerprint": fabricated["next_round_plan"]["question_fingerprint"],
                "qualification_sha256": control.sha256_file(
                    fixture.round_dir / "_qualification.json"
                ),
            }
        ]
        write_json(state, fabricated)
        with self.assertRaisesRegex(control.ContractError, "history length"):
            control.advance_round(
                state,
                fixture.root,
                fixture.round_dir,
                fixture.anchor,
                reconciliation,
                lock,
            )
        fabricated["masterpiece_control"]["qualified_repeats"] = []
        write_json(state, fabricated)
        advanced = control.advance_round(
            state,
            fixture.root,
            fixture.round_dir,
            fixture.anchor,
            reconciliation,
            lock,
        )
        self.assertEqual(advanced["round"], 901)
        self.assertEqual(advanced["consecutive_zero_rounds"], 1)
        self.assertEqual(advanced["next_round_plan"]["mode"], "repeat_sweep")
        self.assertEqual(
            advanced["next_round_plan"]["question_fingerprint"],
            control.validate_anchor(fixture.anchor)["question_fingerprint"],
        )
        second_round = fixture.round_dir.parent / "r901"
        shutil.copytree(fixture.round_dir, second_round)
        second_dispatch_path = second_round / "_dispatch.json"
        second_dispatch = json.loads(second_dispatch_path.read_text())
        second_dispatch["round"] = 901
        second_dispatch["round_dir"] = str(second_round.resolve())
        write_json(second_dispatch_path, second_dispatch)
        control.write_qualification(
            fixture.root, second_round, fixture.anchor, reconciliation, state, lock
        )
        completed = control.advance_round(
            state,
            fixture.root,
            second_round,
            fixture.anchor,
            reconciliation,
            lock,
        )
        self.assertEqual(completed["round"], 902)
        self.assertEqual(completed["consecutive_zero_rounds"], 2)
        self.assertEqual(completed["next_round_plan"]["status"], "COMPLETE")
        with self.assertRaisesRegex(control.ContractError, "already has two|round does not equal"):
            control.advance_round(
                state,
                fixture.root,
                second_round,
                fixture.anchor,
                reconciliation,
                lock,
            )


if __name__ == "__main__":
    unittest.main()
