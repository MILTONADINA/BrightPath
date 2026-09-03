#!/usr/bin/env python3
"""Mutation-sensitive tests for the masterpiece control plane.

Run with: python3 -m unittest scripts/masterpiece/test_control_plane.py
"""

from __future__ import annotations

import copy
import inspect
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
import stat
from pathlib import Path
from unittest import mock


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import control_plane as control  # noqa: E402


MANDATORY_FIXTURE_FILES = {
    "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md": (
        "### INV-VERIFY-026 — Fixture transition invariant\n"
    ),
    "supabase/migrations/001_fixture.sql": "select 1;\n",
    ".github/workflows/ci.yml": "name: fixture\n",
    "scripts/check-fixture.sh": "#!/bin/sh\nexit 0\n",
    "packages/shared/index.ts": "export const fixture = true;\n",
    "apps/flutter/pubspec.yaml": "name: fixture\n",
    "apps/flutter/pubspec.lock": "packages: {}\n",
    "apps/flutter/android/build.gradle.kts": "// android fixture\n",
    "apps/flutter/ios/Runner/Info.plist": "<plist/>\n",
}
FIXTURE_CENTRAL_COMMANDS = (
    ("central", (sys.executable, "-c", "print('central pass')")),
)
FIXTURE_ARTIFACT_PATHS = frozenset({"artifact.txt"})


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


def publish_bootstrap_ledger(root: Path) -> str:
    git(root, "add", "scripts/masterpiece/audited_files.json")
    git(
        root,
        "-c",
        "user.name=Control Test",
        "-c",
        "user.email=control@example.invalid",
        "commit",
        "-qm",
        "publish immutable audit ledger",
    )
    return git(root, "rev-parse", "HEAD")


def publish_control_state(root: Path, message: str) -> str:
    git(root, "add", "scripts/masterpiece/state.json")
    git(
        root,
        "-c",
        "user.name=Control Test",
        "-c",
        "user.email=control@example.invalid",
        "commit",
        "-qm",
        message,
    )
    return git(root, "rev-parse", "HEAD")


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
    reachable = [f"src/file-{number}.txt" for number in range(file_count)]
    if ignored_generated:
        reachable.append("src/generated.g.dart")
    write_json(
        root / "scripts/masterpiece/reachable_files.json", sorted(reachable)
    )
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


class TransitionFixture:
    def __init__(self, base: Path):
        self.lanes = LaneFixture(base)
        self.root = self.lanes.root
        self.reconciliation = base / "r122-reconciliation.json"
        reduce_fixture(self.lanes, self.reconciliation)
        self.origin_sha256 = control.sha256_file(self.reconciliation)
        self.origin_head = git(self.root, "rev-parse", "HEAD")

        changed = self.root / "src/file-1.txt"
        changed.write_text("legitimate repair advance\n")
        git(self.root, "add", "src/file-1.txt")
        git(
            self.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "verified repair advance",
        )
        self.repair_head = git(self.root, "rev-parse", "HEAD")
        finding = {
            "file": "src/file-1.txt",
            "line": 1,
            "severity": "HIGH",
            "mechanism": "the fixture returned the old value",
            "trigger": "the fixture repair path is exercised",
        }
        r123_candidates = base / "r123-candidate-index.json"
        write_json(
            r123_candidates,
            {
                "schema_version": 1,
                "candidates": [{"candidate_id": "c1:1", "finding": finding}],
            },
        )
        clause_recovery = base / "clause-workflow-recovery.json"
        write_json(
            clause_recovery,
            {
                "schema_version": 1,
                "clauses": [{"clause": "INV-VERIFY-026", "sweep": {"candidates": []}}],
            },
        )
        self.candidate_inventory = base / "candidate-inventory.json"
        inventory = control.create_candidate_inventory(
            r123_candidates, clause_recovery, self.candidate_inventory
        )
        candidates = inventory["candidates"]
        dispositions = [
            {
                "candidate_id": candidates[0]["id"],
                "finding_sha256": control.sha256_value(finding),
                "spec_clause": "INV-VERIFY-026",
                "disposition": "FIXED",
                "rationale": "the successor commit contains the verified repair",
                "changed_paths": ["src/file-1.txt"],
                "owner_actions": [],
            }
        ]
        self.findings = base / "transition-findings.json"
        write_json(
            self.findings,
            {
                "schema_version": control.TRANSITION_FINDINGS_VERSION,
                "complete": True,
                "candidate_inventory": {
                    "path": str(self.candidate_inventory.resolve()),
                    "sha256": control.sha256_file(self.candidate_inventory),
                },
                "candidates": candidates,
                "dispositions": dispositions,
                "candidates_sha256": control.sha256_value(candidates),
                "dispositions_sha256": control.sha256_value(dispositions),
            },
        )
        mutation_command = [
            sys.executable,
            "-c",
            "from pathlib import Path; raise SystemExit('MUTANT' in Path('proof.txt').read_text())",
        ]
        self.plan = base / "transition-verification.json"
        write_json(
            self.plan,
            {
                "central": [
                    {
                        "id": "central",
                        "argv": [sys.executable, "-c", "print('central pass')"],
                    }
                ],
                "power": [
                    {
                        "name": "transition",
                        "mutations": [
                            {
                                "id": "deleted-guard",
                                "argv": mutation_command,
                                "target": "proof.txt",
                                "target_sha256": control.sha256_file(self.root / "proof.txt"),
                                "old": "central artifact",
                                "new": "MUTANT deleted guard",
                            },
                            {
                                "id": "neutered-guard",
                                "argv": mutation_command,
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
        self.evidence_dir = base / "transition-evidence"
        self.lock_dir = base / "rounds" / ".run-round.lock"
        self.wrapper = base / "r122-roll-forward.json"

    def roll_forward(self) -> dict[str, object]:
        return control.write_reconciliation_transition(
            self.root,
            self.reconciliation,
            self.findings,
            self.plan,
            self.evidence_dir,
            self.lock_dir,
            self.wrapper,
        )


class PartitionFixture:
    def __init__(
        self,
        base: Path,
        *,
        file_count: int = 3,
        ignored_reachable: bool = False,
        bind_repeat: bool = True,
    ):
        self.root = init_repo(
            base,
            file_count=file_count,
            ignored_generated=ignored_reachable,
        )
        self.ledger_path = (
            self.root / "scripts" / "masterpiece" / "audited_files.json"
        )
        review_target = self.root / "src" / "file-0.txt"
        review_target.write_text(review_target.read_text() + "review target\n")
        git(self.root, "add", "src/file-0.txt")
        git(
            self.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "review target",
        )
        self.self_review_ref = git(self.root, "rev-parse", "HEAD")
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
                        "pinned_ref": self.self_review_ref,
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
        self.reachable = (
            self.root / "scripts" / "masterpiece" / "reachable_files.json"
        )
        reachable = [f"src/file-{number}.txt" for number in range(file_count)]
        if ignored_reachable:
            reachable.append("src/generated.g.dart")
        reachable.sort()
        self.prompt_text = "FROZEN MASTERPIECE QUESTION\nNo round number or streak belongs here.\n"
        self.prompt = base / "prompt.txt"
        self.prompt.write_text(self.prompt_text)
        self.plan_path = base / "bounded-plan.json"
        plan = control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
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
            result = {
                "angle": task_id,
                "examined": paths,
                "findings": [],
                "coverage": {
                    "assigned_file_count": len(paths),
                    "reviewed_file_count": len(paths),
                    "limit_hit": False,
                },
            }
            result_path = self.round_dir / f"{task_id}.json"
            write_json(result_path, result)
            (self.round_dir / f"{task_id}.status").write_text("exit 0\n")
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
                    "source_fingerprint": snapshot["fingerprint"],
                    "status": "completed",
                    "exit_code": 0,
                    "artifact_valid": True,
                    "artifact_path": result_path.name,
                    "artifact_sha256": control.sha256_file(result_path),
                    "artifact_error": None,
                    "status_file": f"{task_id}.status",
                    "resumed": False,
                }
            )
        (self.round_dir / "_common.txt").write_text(self.prompt_text)
        self.dispatch = {
            "schema_version": 2,
            "outcome": "COMPLETE",
            "complete": True,
            "round": 900,
            "round_dir": str(self.round_dir.resolve()),
            "raw_mode": "fresh_sweep",
            "mode": "fresh_sweep",
            "bounded_partition": True,
            "matrix_fingerprint": None,
            "matrix_contract": plan["matrix_contract"],
            "anchor_id": None,
            "question_fingerprint": plan["matrix_id"],
            "qualification": {
                "eligible": False,
                "preconditions_met": False,
                "clean_source": True,
                "anchor_eligible": True,
                "anchor_preconditions_met": True,
                "anchor_reasons": [],
                "active_writers_declared": 0,
                "recovery": False,
                "retirement_forbidden": False,
                "reasons": [
                    "bounded partition establishes an anchor; it is not a repeat qualification",
                    "mode fresh_sweep does not count",
                ],
                "exclusive_lock": {
                    "held": True,
                    "owner": "detector:1",
                    "token": "detector-token",
                    "path": str((self.round_dir.parent / ".run-round.lock").resolve()),
                },
            },
            "expected_tasks": [task["id"] for task in tasks],
            "completed_tasks": [task["id"] for task in tasks],
            "incomplete_tasks": [],
            "task_count": len(tasks),
            "assigned_files": [],
            "source": {
                "repo_root": str(self.root.resolve()),
                "head": snapshot["head"],
                "base_tree": git(self.root, "rev-parse", "HEAD^{tree}"),
                "pre_tree_fingerprint": snapshot["fingerprint"],
                "post_tree_fingerprint": snapshot["fingerprint"],
                "moved": False,
                "manifest": snapshot["manifest"],
            },
            "manifest": {
                "path": str(self.plan_path.resolve()),
                "sha256": control.sha256_file(self.plan_path),
            },
            "tasks": tasks,
            "quota_block": None,
            "phase": "terminal",
        }
        assignment_union = {}
        for task in tasks:
            for item in task["assigned_files"]:
                record = assignment_union.setdefault(
                    item["path"],
                    {"path": item["path"], "sha256": item["sha256"], "tasks": []},
                )
                record["tasks"].append(task["id"])
        self.dispatch["assigned_files"] = [
            assignment_union[path] for path in sorted(assignment_union)
        ]
        self.dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            self.dispatch
        )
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
        if bind_repeat:
            self._publish_ledger_and_rebuild_fresh_dispatch(base)
            control.freeze_anchor(
                self.dispatch_path,
                self.reachable,
                self.prompt,
                self.verification_plan,
                self.anchor,
                expected_root=self.root,
            )
            self.bind_dispatch_to_anchor()

    def _publish_ledger_and_rebuild_fresh_dispatch(self, base: Path) -> None:
        """Model the required bootstrap commit followed by a new fresh run."""
        control.bootstrap_ledger(
            self.dispatch_path,
            self.reachable,
            self.ledger_path,
            expected_root=self.root,
        )
        publish_bootstrap_ledger(self.root)

        old_round_dir = self.round_dir
        old_tasks = {
            task["id"]: copy.deepcopy(task) for task in self.dispatch["tasks"]
        }
        self.plan_path = base / "post-bootstrap-bounded-plan.json"
        plan = control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
            self.prompt,
            self.plan_path,
        )
        reachable = control.load_reachable(self.reachable)
        snapshot = control.require_clean_snapshot(
            self.root, explicit_paths=reachable
        )
        source_digests = {
            item["path"]: item["sha256"] for item in snapshot["manifest"]
        }
        self.round_dir = base / "rounds" / "anchor-r900"
        self.round_dir.mkdir()
        (self.round_dir / "_common.txt").write_bytes(
            (old_round_dir / "_common.txt").read_bytes()
        )
        tasks = []
        for declared in plan["tasks"]:
            task = old_tasks[declared["id"]]
            old_paths = [item["path"] for item in task["assigned_files"]]
            if old_paths != declared["assigned_paths"]:
                raise AssertionError("post-bootstrap fixture matrix unexpectedly changed")
            for key in (
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
            ):
                task[key] = declared[key]
            task["source_fingerprint"] = snapshot["fingerprint"]
            task["assigned_files"] = [
                {"path": path, "sha256": source_digests[path]}
                for path in declared["assigned_paths"]
            ]
            for name in (task["artifact_path"], task["status_file"]):
                (self.round_dir / name).write_bytes((old_round_dir / name).read_bytes())
            task["artifact_sha256"] = control.sha256_file(
                self.round_dir / task["artifact_path"]
            )
            tasks.append(task)

        dispatch = copy.deepcopy(self.dispatch)
        dispatch["round_dir"] = str(self.round_dir.resolve())
        dispatch["question_fingerprint"] = plan["matrix_id"]
        dispatch["matrix_contract"] = plan["matrix_contract"]
        dispatch["source"] = {
            "repo_root": str(self.root.resolve()),
            "head": snapshot["head"],
            "base_tree": git(self.root, "rev-parse", "HEAD^{tree}"),
            "pre_tree_fingerprint": snapshot["fingerprint"],
            "post_tree_fingerprint": snapshot["fingerprint"],
            "moved": False,
            "manifest": snapshot["manifest"],
        }
        dispatch["manifest"] = {
            "path": str(self.plan_path.resolve()),
            "sha256": control.sha256_file(self.plan_path),
        }
        dispatch["tasks"] = tasks
        assignment_union = {}
        for task in tasks:
            for item in task["assigned_files"]:
                record = assignment_union.setdefault(
                    item["path"],
                    {"path": item["path"], "sha256": item["sha256"], "tasks": []},
                )
                record["tasks"].append(task["id"])
        dispatch["assigned_files"] = [
            assignment_union[path] for path in sorted(assignment_union)
        ]
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        self.dispatch = dispatch
        self.dispatch_path = self.round_dir / "_dispatch.json"
        write_json(self.dispatch_path, dispatch)

    def rebind_dispatch_to_current_source(self) -> None:
        reachable = control.load_reachable(self.reachable)
        snapshot = control.require_clean_snapshot(
            self.root, explicit_paths=reachable
        )
        source_digests = {
            item["path"]: item["sha256"] for item in snapshot["manifest"]
        }
        dispatch = json.loads(self.dispatch_path.read_text())
        dispatch["source"] = {
            "repo_root": str(self.root.resolve()),
            "head": snapshot["head"],
            "base_tree": git(self.root, "rev-parse", "HEAD^{tree}"),
            "pre_tree_fingerprint": snapshot["fingerprint"],
            "post_tree_fingerprint": snapshot["fingerprint"],
            "moved": False,
            "manifest": snapshot["manifest"],
        }
        for task in dispatch["tasks"]:
            task["source_fingerprint"] = snapshot["fingerprint"]
            for item in task["assigned_files"]:
                item["sha256"] = source_digests[item["path"]]
        for item in dispatch["assigned_files"]:
            item["sha256"] = source_digests[item["path"]]
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        self.dispatch = dispatch
        write_json(self.dispatch_path, dispatch)

    def bind_dispatch_to_anchor(self) -> None:
        self.rebind_dispatch_to_current_source()
        anchor = json.loads(self.anchor.read_text())
        dispatch = json.loads(self.dispatch_path.read_text())
        dispatch["anchor_id"] = anchor["anchor_id"]
        dispatch["question_fingerprint"] = anchor["question_fingerprint"]
        dispatch["mode"] = "repeat_sweep"
        dispatch["bounded_partition"] = False
        qualification = dispatch["qualification"]
        qualification.update(
            {
                "eligible": True,
                "preconditions_met": True,
                "retirement_forbidden": True,
                "reasons": [],
                "anchor_eligible": False,
                "anchor_preconditions_met": False,
                "anchor_reasons": [
                    "mode repeat_sweep cannot establish an anchor",
                    "anchor establishment requires a bounded partition",
                ],
            }
        )
        dispatch["raw_mode"] = "repeat_sweep"
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        write_json(self.dispatch_path, dispatch)

    def refreeze_anchor(self) -> None:
        dispatch = json.loads(self.dispatch_path.read_text())
        dispatch["mode"] = "fresh_sweep"
        dispatch["bounded_partition"] = True
        dispatch["anchor_id"] = None
        dispatch["question_fingerprint"] = json.loads(
            self.plan_path.read_text()
        )["matrix_id"]
        qualification = dispatch["qualification"]
        qualification.update(
            {
                "eligible": False,
                "preconditions_met": False,
                "retirement_forbidden": False,
                "reasons": [
                    "bounded partition establishes an anchor; it is not a repeat qualification",
                    "mode fresh_sweep does not count",
                ],
                "anchor_eligible": True,
                "anchor_preconditions_met": True,
                "anchor_reasons": [],
            }
        )
        dispatch["raw_mode"] = "fresh_sweep"
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        write_json(self.dispatch_path, dispatch)
        if self.anchor.exists():
            self.anchor.unlink()
        shutil.rmtree(Path(f"{self.anchor}.evidence"), ignore_errors=True)
        control.freeze_anchor(
            self.dispatch_path,
            self.reachable,
            self.prompt,
            self.verification_plan,
            self.anchor,
            expected_root=self.root,
        )
        self.bind_dispatch_to_anchor()


class ControlPlaneTests(unittest.TestCase):
    def test_bound_file_rejects_leaf_and_intermediate_symlinks(self) -> None:
        base = self.base / "bound-root"
        base.mkdir()
        target = self.base / "target.log"
        target.write_text("bound bytes\n")
        binding = {"path": "leaf.log", "sha256": control.sha256_file(target)}
        (base / "leaf.log").symlink_to(target)
        with self.assertRaisesRegex(control.ContractError, "linked or special"):
            control.bound_file(base, binding, "leaf binding")

        (base / "leaf.log").unlink()
        external = self.base / "external-directory"
        external.mkdir()
        (external / "nested.log").write_text("bound bytes\n")
        (base / "linked").symlink_to(external, target_is_directory=True)
        binding = {
            "path": "linked/nested.log",
            "sha256": control.sha256_file(external / "nested.log"),
        }
        with self.assertRaisesRegex(control.ContractError, "linked or special"):
            control.bound_file(base, binding, "intermediate binding")

    def test_replay_rejects_symlinked_anchor_transition_and_qualification_roots(self) -> None:
        anchor_case = self.base / "anchor-root-link"
        anchor_case.mkdir()
        partition = PartitionFixture(anchor_case)
        anchor_root = Path(f"{partition.anchor}.evidence")
        real_anchor_root = anchor_case / "moved-anchor-evidence"
        anchor_root.rename(real_anchor_root)
        anchor_root.symlink_to(real_anchor_root, target_is_directory=True)
        with self.assertRaisesRegex(control.ContractError, "not a real directory"):
            control.validate_anchor(partition.anchor)

        transition_case = self.base / "transition-root-link"
        transition_case.mkdir()
        transition = TransitionFixture(transition_case)
        transition.roll_forward()
        real_transition_root = transition_case / "moved-transition-evidence"
        transition.evidence_dir.rename(real_transition_root)
        transition.evidence_dir.symlink_to(
            real_transition_root, target_is_directory=True
        )
        with self.assertRaisesRegex(control.ContractError, "not a real directory"):
            control.validate_reconciliation(transition.wrapper, transition.root)

        qualification_case = self.base / "qualification-root-link"
        qualification_case.mkdir()
        prior_base = self.base
        self.base = qualification_case
        try:
            qualified, reconciliation, state, lock = self._qualification_fixture()
            control.write_qualification(
                qualified.root,
                qualified.round_dir,
                qualified.anchor,
                reconciliation,
                state,
                lock,
            )
            dispatch_path = qualified.round_dir / "_dispatch.json"
            real_dispatch = qualification_case / "moved-qualification-dispatch.json"
            dispatch_path.rename(real_dispatch)
            dispatch_path.symlink_to(real_dispatch)
            with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
                control.validate_historical_qualification_receipt(
                    qualified.round_dir, qualified.anchor, reconciliation
                )
            dispatch_path.unlink()
            real_dispatch.rename(dispatch_path)
            qualification_root = qualified.round_dir / "_qualification-evidence"
            real_qualification_root = qualification_case / "moved-qualification-evidence"
            qualification_root.rename(real_qualification_root)
            qualification_root.symlink_to(
                real_qualification_root, target_is_directory=True
            )
            with self.assertRaisesRegex(control.ContractError, "not a real directory"):
                control.validate_historical_qualification_receipt(
                    qualified.round_dir, qualified.anchor, reconciliation
                )
        finally:
            self.base = prior_base

    def test_anchor_replay_rejects_undeclared_file_and_empty_directory(self) -> None:
        for mutation in ("extra-file", "empty-directory"):
            with self.subTest(mutation=mutation):
                case = self.base / mutation
                case.mkdir()
                fixture = PartitionFixture(case)
                evidence_root = Path(f"{fixture.anchor}.evidence")
                if mutation == "extra-file":
                    (evidence_root / "undeclared.log").write_text("extra\n")
                else:
                    (evidence_root / "undeclared" / "nested-empty").mkdir(
                        parents=True
                    )
                with self.assertRaisesRegex(
                    control.ContractError, "exact intended manifest"
                ):
                    control.validate_anchor(fixture.anchor)

    def test_all_immutable_replay_boundaries_require_real_top_level_files(self) -> None:
        validators = (
            control.validate_fleet_input,
            control._validate_v2_reconciliation,
            control.validate_partition_plan,
            control.validate_anchor,
            control.validate_origin_correction,
            control.validate_candidate_inventory,
            control._validate_roll_forward_reconciliation,
            control.validate_historical_qualification_receipt,
        )
        for validator in validators:
            self.assertIn("require_real_file(", inspect.getsource(validator))

    def test_entrypoints_reject_substituted_immutable_input_leaves(self) -> None:
        candidate_case = self.base / "candidate-input-link"
        candidate_case.mkdir()
        r123 = candidate_case / "r123.json"
        write_json(
            r123,
            {
                "schema_version": 1,
                "candidates": [
                    {
                        "candidate_id": "c1",
                        "finding": {
                            "file": "src/file-0.txt",
                            "line": 1,
                            "severity": "HIGH",
                            "mechanism": "linked immutable input",
                            "trigger": "candidate inventory creation",
                        },
                    }
                ],
            },
        )
        recovery = candidate_case / "recovery.json"
        write_json(
            recovery,
            {
                "schema_version": 1,
                "clauses": [
                    {"clause": "INV-VERIFY-044", "sweep": {"candidates": []}}
                ],
            },
        )
        real_r123 = candidate_case / "moved-r123.json"
        r123.rename(real_r123)
        r123.symlink_to(real_r123)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control.create_candidate_inventory(
                r123, recovery, candidate_case / "inventory.json"
            )
        self.assertFalse((candidate_case / "inventory.json").exists())

        transition_case = self.base / "transition-input-link"
        transition_case.mkdir()
        transition = TransitionFixture(transition_case)
        real_plan = transition_case / "moved-transition-plan.json"
        transition.plan.rename(real_plan)
        transition.plan.symlink_to(real_plan)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            transition.roll_forward()
        self.assertFalse(transition.evidence_dir.exists())
        self.assertFalse(transition.wrapper.exists())

        qualification_case = self.base / "qualification-round-link"
        qualification_case.mkdir()
        prior_base = self.base
        self.base = qualification_case
        try:
            qualified, reconciliation, state, lock = self._qualification_fixture()
            linked_round = qualification_case / "linked-round"
            linked_round.symlink_to(qualified.round_dir, target_is_directory=True)
            with self.assertRaisesRegex(control.ContractError, "not a real directory"):
                control.write_qualification(
                    qualified.root,
                    linked_round,
                    qualified.anchor,
                    reconciliation,
                    state,
                    lock,
                )
            self.assertFalse(lock.exists())
        finally:
            self.base = prior_base

    def test_identity_entrypoint_matrix_rejects_same_byte_symlink_substitution(self) -> None:
        lane_case = self.base / "lane-identity-link"
        lane_case.mkdir()
        lanes = LaneFixture(lane_case)
        lane_input = lanes.inputs / "lane_L00.json"
        real_lane_input = lane_case / "moved-lane-L00.json"
        lane_input.rename(real_lane_input)
        lane_input.symlink_to(real_lane_input)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control.validate_lane_receipt(
                lane_input,
                lanes.receipts / "lane_L00.receipt.json",
                lanes.root,
            )

        partition_case = self.base / "dispatch-result-link"
        partition_case.mkdir()
        partition = PartitionFixture(partition_case)
        dispatch = json.loads(partition.dispatch_path.read_text())
        task = dispatch["tasks"][0]
        artifact = partition.round_dir / task["artifact_path"]
        real_artifact = partition_case / "moved-task-result.json"
        artifact.rename(real_artifact)
        artifact.symlink_to(real_artifact)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control._dispatch_zero(dispatch)

        target = lanes.root / "proof.txt"
        real_target = lane_case / "moved-proof.txt"
        target.rename(real_target)
        target.symlink_to(real_target)
        mutation = {
            "id": "linked-target",
            "argv": [sys.executable, "-c", "raise SystemExit(1)"],
            "target": "proof.txt",
            "target_sha256": control.sha256_file(real_target),
            "old": "central artifact",
            "new": "MUTANT linked target",
        }
        with self.assertRaisesRegex(control.ContractError, "linked or special"):
            control._run_power_mutation(
                lanes.root, "identity", mutation, lane_case / "mutation-evidence"
            )
        self.assertEqual(real_target.read_text(), "central artifact\n")

    def test_success_first_prompt_common_and_reconciliation_roots_reject_links(self) -> None:
        partition = PartitionFixture(self.base)
        common = partition.round_dir / "_common.txt"
        real_common = self.base / "moved-common.txt"
        common.rename(real_common)
        common.symlink_to(real_common)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control.compare_repeat(partition.dispatch_path, partition.anchor)

        prompt = partition.prompt
        real_prompt = self.base / "moved-prompt.txt"
        prompt.rename(real_prompt)
        prompt.symlink_to(real_prompt)
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control.create_partition_plan(
                partition.root,
                partition.reachable,
                "scripts/masterpiece/angles/manifest.json",
                partition.self_review_ref,
                prompt,
                self.base / "linked-prompt-plan.json",
            )

        lane_case = self.base / "reconciliation-root-link"
        lane_case.mkdir()
        lanes = LaneFixture(lane_case)
        reconciliation = lane_case / "reconciliation.json"
        reduce_fixture(lanes, reconciliation)
        real_inputs = lane_case / "moved-lane-inputs"
        lanes.inputs.rename(real_inputs)
        lanes.inputs.symlink_to(real_inputs, target_is_directory=True)
        with self.assertRaisesRegex(control.ContractError, "not a real directory"):
            control.validate_reconciliation(reconciliation, lanes.root)

    def test_immutable_file_publication_fails_closed_on_raced_collision(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            destination = base / "receipt.json"
            sentinel = b"competing immutable receipt\n"

            def race(staged: Path) -> None:
                self.assertEqual(json.loads(staged.read_text()), {"ours": True})
                destination.write_bytes(sentinel)

            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                control.atomic_json_new(destination, {"ours": True}, race)
            self.assertEqual(destination.read_bytes(), sentinel)
            self.assertEqual(
                list(base.glob(f".{destination.name}.publish.*")), []
            )

    def test_immutable_byte_publication_preserves_existing_file(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            destination = Path(temporary) / "artifact.bin"
            destination.write_bytes(b"competing bytes")
            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                control.atomic_bytes_new(destination, b"our bytes")
            self.assertEqual(destination.read_bytes(), b"competing bytes")

    def test_immutable_primitives_do_not_follow_dangling_leaf_symlinks(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            file_target = base / "attacker-file-target.json"
            file_destination = base / "receipt.json"
            file_destination.symlink_to(file_target)
            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                control.atomic_json_new(file_destination, {"ours": True})
            self.assertTrue(file_destination.is_symlink())
            self.assertEqual(file_destination.readlink(), file_target)
            self.assertFalse(file_target.exists())

            staging = base / ".evidence.staging"
            staging.mkdir()
            (staging / "ours.log").write_text("our evidence\n")
            directory_target = base / "attacker-directory-target"
            directory_destination = base / "evidence"
            directory_destination.symlink_to(directory_target, target_is_directory=True)
            expected = control._intended_directory_manifest(
                {"ours.log": control.sha256_file(staging / "ours.log")}
            )
            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                control.publish_directory_new(
                    staging, directory_destination, expected
                )
            self.assertTrue(directory_destination.is_symlink())
            self.assertEqual(directory_destination.readlink(), directory_target)
            self.assertFalse(directory_target.exists())
            self.assertEqual((staging / "ours.log").read_text(), "our evidence\n")

    def test_high_level_immutable_outputs_do_not_follow_dangling_symlinks(self) -> None:
        r123 = self.base / "r123-candidates.json"
        write_json(
            r123,
            {
                "schema_version": 1,
                "candidates": [
                    {
                        "candidate_id": "candidate:1",
                        "finding": {
                            "file": "src/file-0.txt",
                            "line": 1,
                            "severity": "HIGH",
                            "mechanism": "a dangling output symlink redirects publication",
                            "trigger": "publish the immutable candidate inventory",
                        },
                    }
                ],
            },
        )
        recovery = self.base / "clause-recovery.json"
        write_json(
            recovery,
            {
                "schema_version": 1,
                "clauses": [
                    {"clause": "INV-VERIFY-044", "sweep": {"candidates": []}}
                ],
            },
        )
        attacker_file = self.base / "attacker-inventory.json"
        inventory = self.base / "candidate-inventory.json"
        inventory.symlink_to(attacker_file)
        with self.assertRaisesRegex(
            control.ContractError, "immutable destination already exists"
        ):
            control.create_candidate_inventory(r123, recovery, inventory)
        self.assertTrue(inventory.is_symlink())
        self.assertEqual(inventory.readlink(), attacker_file)
        self.assertFalse(attacker_file.exists())

        lane_case = self.base / "lane-symlink-case"
        lane_case.mkdir()
        lanes = LaneFixture(lane_case)
        attacker_directory = lane_case / "attacker-drafts"
        drafts = lane_case / "drafts"
        drafts.symlink_to(attacker_directory, target_is_directory=True)
        with self.assertRaisesRegex(
            control.ContractError, "immutable destination already exists"
        ):
            control.import_lane_drafts(lanes.inputs, drafts)
        self.assertTrue(drafts.is_symlink())
        self.assertEqual(drafts.readlink(), attacker_directory)
        self.assertFalse(attacker_directory.exists())

    def test_immutable_directory_publication_preserves_every_collision_kind(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            for collision in ("empty-directory", "nonempty-directory", "file", "symlink"):
                with self.subTest(collision=collision):
                    case = base / collision
                    case.mkdir()
                    staging = case / ".evidence.staging"
                    staging.mkdir()
                    (staging / "ours.txt").write_text("our evidence\n")
                    destination = case / "evidence"
                    if collision == "empty-directory":
                        destination.mkdir()
                    elif collision == "nonempty-directory":
                        destination.mkdir()
                        (destination / "sentinel.txt").write_text("competing evidence\n")
                    elif collision == "file":
                        destination.write_text("competing file\n")
                    else:
                        target = case / "symlink-target"
                        target.mkdir()
                        (target / "sentinel.txt").write_text("competing symlink target\n")
                        destination.symlink_to(target, target_is_directory=True)
                    destination_mode = destination.lstat().st_mode
                    destination_bytes = (
                        destination.read_bytes() if stat.S_ISREG(destination_mode) else None
                    )
                    destination_link = (
                        destination.readlink() if stat.S_ISLNK(destination_mode) else None
                    )
                    intended = control._intended_directory_manifest(
                        {"ours.txt": control.sha256_file(staging / "ours.txt")}
                    )
                    with self.assertRaisesRegex(
                        control.ContractError, "immutable destination already exists"
                    ):
                        control.publish_directory_new(staging, destination, intended)
                    self.assertEqual((staging / "ours.txt").read_text(), "our evidence\n")
                    self.assertEqual(destination.lstat().st_mode, destination_mode)
                    if collision == "nonempty-directory":
                        self.assertEqual(
                            (destination / "sentinel.txt").read_text(),
                            "competing evidence\n",
                        )
                    elif collision == "file":
                        self.assertEqual(destination.read_bytes(), destination_bytes)
                    elif collision == "symlink":
                        self.assertEqual(destination.readlink(), destination_link)
                        self.assertEqual(
                            (destination / "sentinel.txt").read_text(),
                            "competing symlink target\n",
                        )

    def test_paired_second_publication_collision_preserves_both_artifacts(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            staging = base / ".qualification-evidence.staging"
            staging.mkdir()
            (staging / "ours.log").write_text("our durable evidence\n")
            evidence = base / "qualification-evidence"
            receipt = base / "qualification.json"
            competitor = b'{"competitor":true}\n'

            intended = control._intended_directory_manifest(
                {"ours.log": control.sha256_file(staging / "ours.log")}
            )
            control.publish_directory_new(staging, evidence, intended)
            receipt.write_bytes(competitor)
            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                control.atomic_json_new(receipt, {"ours": True})
            self.assertEqual(
                (evidence / "ours.log").read_text(), "our durable evidence\n"
            )
            self.assertEqual(receipt.read_bytes(), competitor)

    def test_directory_publication_requires_caller_intended_manifest(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            staging = base / ".evidence.staging"
            staging.mkdir()
            (staging / "valid.log").write_text("valid but undeclared\n")
            destination = base / "evidence"
            with self.assertRaises(TypeError):
                control.publish_directory_new(staging, destination)  # type: ignore[call-arg]
            self.assertFalse(destination.exists())
            self.assertEqual(
                (staging / "valid.log").read_text(), "valid but undeclared\n"
            )

    def test_anchor_second_publication_race_preserves_published_evidence(self) -> None:
        fixture = PartitionFixture(self.base)
        competitor = b'{"competitor":"anchor"}\n'
        original_atomic_json_new = control.atomic_json_new

        def race_anchor(
            path: Path | str,
            value: object,
            validator: object = None,
        ) -> None:
            destination = Path(path)
            if destination.resolve() == fixture.anchor.resolve():
                destination.write_bytes(competitor)
            original_atomic_json_new(destination, value, validator)  # type: ignore[arg-type]

        with mock.patch.object(control, "atomic_json_new", side_effect=race_anchor):
            with self.assertRaisesRegex(
                control.ContractError, "immutable destination already exists"
            ):
                fixture.refreeze_anchor()
        evidence_root = Path(f"{fixture.anchor}.evidence")
        self.assertTrue((evidence_root / "_dispatch.json").is_file())
        self.assertTrue((evidence_root / "_common.txt").is_file())
        self.assertEqual(fixture.anchor.read_bytes(), competitor)

    def test_immutable_json_validation_precedes_publication(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            destination = Path(temporary) / "invalid.json"

            def reject(_staged: Path) -> None:
                raise control.ContractError("hostile staged validation failure")

            with self.assertRaisesRegex(
                control.ContractError, "hostile staged validation failure"
            ):
                control.atomic_json_new(destination, {"complete": True}, reject)
            self.assertFalse(destination.exists())

    def test_immutable_directory_manifest_validation_precedes_publication(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            staging = base / ".evidence.staging"
            staging.mkdir()
            artifact = staging / "proof.log"
            artifact.write_text("validated bytes\n")
            expected = control._staged_directory_manifest(staging)
            artifact.write_text("raced bytes\n")
            destination = base / "evidence"
            with self.assertRaisesRegex(
                control.ContractError, "failed exact manifest validation"
            ):
                control.publish_directory_new(staging, destination, expected)
            self.assertFalse(destination.exists())
            self.assertEqual(artifact.read_text(), "raced bytes\n")

    def test_immutable_directory_manifest_rejects_injected_empty_topology(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            staging = base / ".evidence.staging"
            staging.mkdir()
            (staging / "proof.log").write_text("validated bytes\n")
            expected = control._intended_directory_manifest(
                {"proof.log": control.sha256_file(staging / "proof.log")}
            )
            (staging / "undeclared.log").write_text("undeclared bytes\n")
            (staging / "injected" / "nested-empty").mkdir(parents=True)
            destination = base / "evidence"
            with self.assertRaisesRegex(
                control.ContractError, "failed exact manifest validation"
            ):
                control.publish_directory_new(staging, destination, expected)
            self.assertFalse(destination.exists())
            self.assertTrue((staging / "undeclared.log").is_file())
            self.assertTrue((staging / "injected" / "nested-empty").is_dir())

    def test_lane_draft_publication_rejects_preexisting_undeclared_tree(self) -> None:
        lanes = LaneFixture(self.base)
        drafts = self.base / "drafts-with-injected-tree"
        original_atomic_json = control.atomic_json

        def inject_before_manifest(path: Path | str, value: object) -> None:
            destination = Path(path)
            original_atomic_json(destination, value)
            if destination.name == "_import.json":
                (destination.parent / "undeclared.json").write_text("{}\n")
                (destination.parent / "injected" / "nested-empty").mkdir(
                    parents=True
                )

        with mock.patch.object(
            control, "atomic_json", side_effect=inject_before_manifest
        ):
            with self.assertRaisesRegex(
                control.ContractError, "failed exact manifest validation"
            ):
                control.import_lane_drafts(lanes.inputs, drafts)
        self.assertFalse(drafts.exists())

    def test_publication_source_policy_has_exact_control_separation(self) -> None:
        source = Path(control.__file__).read_text()
        self.assertEqual(
            control.MUTABLE_CONTROL_OUTPUTS,
            {
                "scripts/masterpiece/state.json",
                "scripts/masterpiece/state.json.bak",
                "scripts/masterpiece/audited_files.json",
            },
        )
        self.assertEqual(source.count("atomic_json_new("), 9)
        self.assertEqual(source.count("publish_directory_new("), 5)
        self.assertEqual(source.count("os.replace("), 1)
        immutable_file_publishers = (
            control.import_fleet_candidates,
            control.reduce_lanes,
            control.create_partition_plan,
            control.freeze_anchor,
            control.create_origin_correction,
            control.create_candidate_inventory,
            control.write_reconciliation_transition,
            control.write_qualification,
        )
        for publisher in immutable_file_publishers:
            publisher_source = inspect.getsource(publisher)
            self.assertIn("atomic_json_new(", publisher_source)
            self.assertIn("immutable_destination(", publisher_source)
        immutable_directory_publishers = (
            control.import_lane_drafts,
            control.freeze_anchor,
            control.write_reconciliation_transition,
            control.write_qualification,
        )
        for publisher in immutable_directory_publishers:
            publisher_source = inspect.getsource(publisher)
            self.assertIn("publish_directory_new(", publisher_source)
            self.assertIn("immutable_destination(", publisher_source)
            self.assertIn("_intended_directory_manifest(", publisher_source)
            self.assertNotIn("os.replace(", publisher_source)
        for publisher in (
            control.freeze_anchor,
            control.write_reconciliation_transition,
            control.write_qualification,
        ):
            publisher_source = inspect.getsource(publisher)
            self.assertNotIn("rmtree(evidence", publisher_source)
            self.assertNotIn("output_path.unlink", publisher_source)
            self.assertNotIn("receipt_path.unlink", publisher_source)
        mutable_publishers = (
            control.bootstrap_ledger,
            control.prepare_fresh_state,
            control.activate_anchor,
            control.advance_round,
        )
        for publisher in mutable_publishers:
            self.assertIn("atomic_json(", inspect.getsource(publisher))

    def setUp(self) -> None:
        self.base = Path(tempfile.mkdtemp(prefix="masterpiece-control-"))
        self.original_central_commands = control.MANDATORY_CENTRAL_COMMANDS
        self.original_artifact_paths = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = FIXTURE_ARTIFACT_PATHS

    def tearDown(self) -> None:
        control.MANDATORY_CENTRAL_COMMANDS = self.original_central_commands
        control.MANDATORY_ARTIFACT_PATHS = self.original_artifact_paths
        shutil.rmtree(self.base)

    def test_source_snapshot_ignores_only_mutable_audit_ledger_outputs(self) -> None:
        root = init_repo(self.base)
        for name in ("state.json", "state.json.bak", "audited_files.json"):
            path = root / "scripts" / "masterpiece" / name
            path.write_text('{"changed": true}\n', encoding="utf-8")
        snapshot = control.source_snapshot(root)
        self.assertTrue(snapshot["clean"])
        manifest_paths = {item["path"] for item in snapshot["manifest"]}
        self.assertTrue(
            control.MUTABLE_CONTROL_OUTPUTS.isdisjoint(manifest_paths)
        )

        (root / "src/file-0.txt").write_text("substantive source drift\n")
        self.assertFalse(control.source_snapshot(root)["clean"])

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

    def test_roll_forward_revalidates_v2_only_at_its_historical_origin(self) -> None:
        fixture = TransitionFixture(self.base)
        before = git(fixture.root, "worktree", "list", "--porcelain")
        with self.assertRaisesRegex(control.ContractError, "stale for the current clean source"):
            control.validate_reconciliation(fixture.reconciliation, fixture.root)

        historical = control._validate_v2_at_historical_origin(
            fixture.reconciliation, fixture.root
        )

        self.assertEqual(historical["source"]["head"], fixture.origin_head)
        self.assertEqual(git(fixture.root, "worktree", "list", "--porcelain"), before)
        self.assertEqual(control.sha256_file(fixture.reconciliation), fixture.origin_sha256)

        lane_path = fixture.lanes.receipts / "lane_L00.receipt.json"
        original_lane = lane_path.read_bytes()
        invalid_lane = json.loads(original_lane)
        invalid_lane["source"]["fingerprint"] = "0" * 64
        write_json(lane_path, invalid_lane)
        with self.assertRaises(control.ContractError):
            control._validate_v2_at_historical_origin(
                fixture.reconciliation, fixture.root
            )
        self.assertEqual(git(fixture.root, "worktree", "list", "--porcelain"), before)
        lane_path.write_bytes(original_lane)

    def test_uniform_historical_origin_anomaly_requires_explicit_correction(self) -> None:
        fixture = LaneFixture(self.base)
        reconciliation = self.base / "anomalous-reconciliation.json"
        reduce_fixture(fixture, reconciliation)
        declared_fingerprint = "f" * 64
        receipt_rows = []
        for lane_id in control.LANE_IDS:
            path = fixture.receipts / f"lane_{lane_id}.receipt.json"
            value = json.loads(path.read_text())
            value["source"]["fingerprint"] = declared_fingerprint
            write_json(path, value)
            receipt_rows.append(
                {"lane_id": lane_id, "sha256": control.sha256_file(path)}
            )
        fleet = json.loads(fixture.fleet_receipt.read_text())
        fleet["source"]["fingerprint"] = declared_fingerprint
        write_json(fixture.fleet_receipt, fleet)
        receipt_rows.append(
            {"lane_id": "FLEET", "sha256": control.sha256_file(fixture.fleet_receipt)}
        )
        summary = json.loads(reconciliation.read_text())
        summary["source"]["fingerprint"] = declared_fingerprint
        for lane, row in zip(summary["lanes"], receipt_rows[:-1]):
            lane["source"]["fingerprint"] = declared_fingerprint
            lane["receipt_sha256"] = row["sha256"]
        supplemental = summary["supplemental_candidate_sets"][0]
        supplemental["source"]["fingerprint"] = declared_fingerprint
        supplemental["receipt_sha256"] = receipt_rows[-1]["sha256"]
        summary["supplemental_receipt_sha256"] = receipt_rows[-1]["sha256"]
        summary["receipts_fingerprint"] = control.sha256_value(receipt_rows)
        write_json(reconciliation, summary)

        with self.assertRaisesRegex(control.ContractError, "stale"):
            control._validate_v2_at_historical_origin(reconciliation, fixture.root)
        correction_path = self.base / "origin-correction.json"
        correction = control.create_origin_correction(
            reconciliation, fixture.root, correction_path
        )
        replayed = control._validate_v2_at_historical_origin(
            reconciliation, fixture.root, correction_path
        )
        self.assertEqual(replayed["completed_lanes"], 51)
        self.assertNotEqual(
            correction["declared_source"]["fingerprint"],
            correction["derived_source"]["fingerprint"],
        )
        mutated = copy.deepcopy(correction)
        mutated["derived_source"]["manifest_count"] += 1
        mutated["correction_id"] = control.sha256_value(
            {key: value for key, value in mutated.items() if key != "correction_id"}
        )
        write_json(correction_path, mutated)
        with self.assertRaisesRegex(control.ContractError, "does not match"):
            control.validate_origin_correction(
                correction_path, reconciliation, fixture.root
            )

    def test_legitimate_repair_advance_is_contiguous_and_control_commits_survive(self) -> None:
        fixture = TransitionFixture(self.base)
        wrapper = fixture.roll_forward()
        self.assertEqual(wrapper["kind"], control.RECONCILIATION_ROLL_FORWARD_KIND)
        self.assertEqual(wrapper["endpoint"]["head"], fixture.repair_head)
        self.assertEqual(len(wrapper["transitions"]), 1)
        self.assertEqual(control.sha256_file(fixture.reconciliation), fixture.origin_sha256)
        validated = control.validate_reconciliation(fixture.wrapper, fixture.root)
        self.assertEqual(validated["receipts_fingerprint"], json.loads(
            fixture.reconciliation.read_text()
        )["receipts_fingerprint"])
        logs = sorted(fixture.evidence_dir.glob("*.log"))
        self.assertEqual(len(logs), 5)
        self.assertTrue(all(path.stat().st_size > 0 for path in logs))
        self.assertTrue(all(path.read_text().startswith("MASTERPIECE_TRANSITION ") for path in logs))

        write_json(
            fixture.root / "scripts/masterpiece/state.json",
            {"round": 124, "masterpiece_control": {"status": "ANCHOR_ACTIVE"}},
        )
        git(fixture.root, "add", "scripts/masterpiece/state.json")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "atomic control publication",
        )
        self.assertEqual(
            control.validate_reconciliation(fixture.wrapper, fixture.root)["endpoint"],
            wrapper["endpoint"],
        )

    def test_roll_forward_rejects_a_chain_gap_and_a_fork(self) -> None:
        fixture = TransitionFixture(self.base)
        original = fixture.roll_forward()
        gap = copy.deepcopy(original)
        gap["transitions"][0]["from"] = copy.deepcopy(gap["transitions"][0]["to"])
        gap["chain_sha256"] = control.sha256_value(gap["transitions"])
        write_json(fixture.wrapper, gap)
        with self.assertRaisesRegex(control.ContractError, "gap|stale predecessor"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

        write_json(fixture.wrapper, original)
        git(fixture.root, "checkout", "-qb", "fixture-fork", fixture.origin_head)
        (fixture.root / "src/file-2.txt").write_text("fork-only repair\n")
        git(fixture.root, "add", "src/file-2.txt")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "divergent repair",
        )
        with self.assertRaisesRegex(control.ContractError, "gap or fork"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

    def test_roll_forward_rejects_a_stale_changed_path_manifest(self) -> None:
        fixture = TransitionFixture(self.base)
        wrapper = fixture.roll_forward()
        wrapper["transitions"][0]["changed_paths"][0]["after"]["sha256"] = "0" * 64
        wrapper["transitions"][0]["changed_paths_sha256"] = control.sha256_value(
            wrapper["transitions"][0]["changed_paths"]
        )
        wrapper["chain_sha256"] = control.sha256_value(wrapper["transitions"])
        write_json(fixture.wrapper, wrapper)
        with self.assertRaisesRegex(control.ContractError, "changed-path manifest"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

    def test_roll_forward_rejects_missing_or_green_only_mutation_evidence(self) -> None:
        fixture = TransitionFixture(self.base)
        original = fixture.roll_forward()
        missing = copy.deepcopy(original)
        missing["transitions"][0]["power_results"][0]["mutations"].pop()
        missing["chain_sha256"] = control.sha256_value(missing["transitions"])
        write_json(fixture.wrapper, missing)
        with self.assertRaisesRegex(control.ContractError, "mutation inventory is incomplete"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

        green_only = copy.deepcopy(original)
        green_only["transitions"][0]["power_results"][0]["mutations"][0]["fail"][
            "exit_code"
        ] = 0
        green_only["chain_sha256"] = control.sha256_value(green_only["transitions"])
        write_json(fixture.wrapper, green_only)
        with self.assertRaisesRegex(control.ContractError, "fail then restore-pass"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

        write_json(fixture.wrapper, original)
        failure = original["transitions"][0]["power_results"][0]["mutations"][0]["fail"]
        failure_path = fixture.evidence_dir / failure["log"]["path"]
        failure_bytes = failure_path.read_bytes()
        failure_path.unlink()
        with self.assertRaisesRegex(control.ContractError, "missing"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

        failure_path.write_bytes(failure_bytes)
        copied = copy.deepcopy(original)
        central_log = fixture.evidence_dir / copied["transitions"][0]["central_results"][0][
            "log"
        ]["path"]
        failure_path.write_bytes(central_log.read_bytes())
        copied_failure = copied["transitions"][0]["power_results"][0]["mutations"][0][
            "fail"
        ]
        copied_failure["log"]["sha256"] = control.sha256_file(failure_path)
        copied["chain_sha256"] = control.sha256_value(copied["transitions"])
        write_json(fixture.wrapper, copied)
        with self.assertRaisesRegex(control.ContractError, "copied|execution context"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

    def test_transition_inventory_rejects_duplicate_and_unresolved_dispositions(self) -> None:
        fixture = TransitionFixture(self.base)
        original = json.loads(fixture.findings.read_text())
        duplicate = copy.deepcopy(original)
        duplicate["dispositions"].append(copy.deepcopy(duplicate["dispositions"][0]))
        duplicate["dispositions_sha256"] = control.sha256_value(duplicate["dispositions"])
        with self.assertRaisesRegex(control.ContractError, "duplicated"):
            control.validate_transition_finding_inventory(duplicate, {"src/file-1.txt"})

        unresolved = copy.deepcopy(original)
        unresolved["dispositions"][0]["disposition"] = "OWNER_ACTION"
        unresolved["dispositions_sha256"] = control.sha256_value(unresolved["dispositions"])
        with self.assertRaisesRegex(control.ContractError, "unresolved"):
            control.validate_transition_finding_inventory(unresolved, {"src/file-1.txt"})

        fixed_not_live = copy.deepcopy(original)
        fixed_not_live["dispositions"][0]["disposition"] = "FIXED_NOT_LIVE"
        fixed_not_live["dispositions"][0]["owner_actions"] = [
            "apply the verified repository migration through the production workflow"
        ]
        fixed_not_live["dispositions_sha256"] = control.sha256_value(
            fixed_not_live["dispositions"]
        )
        self.assertEqual(
            control.validate_transition_finding_inventory(
                fixed_not_live, {"src/file-1.txt"}
            )["complete"],
            True,
        )

    def test_transition_inventory_cannot_drop_a_source_candidate(self) -> None:
        fixture = TransitionFixture(self.base)
        inventory = json.loads(fixture.findings.read_text())
        self.assertNotIn(":", inventory["candidates"][0]["id"])
        self.assertEqual(
            inventory["candidates"][0]["source_candidate_id"], "c1:1"
        )
        inventory["candidates"] = []
        inventory["candidates_sha256"] = control.sha256_value([])
        with self.assertRaisesRegex(control.ContractError, "incomplete|exact|stale"):
            control.validate_transition_finding_inventory(
                inventory, {"src/file-1.txt"}
            )

        source_inventory = json.loads(fixture.candidate_inventory.read_text())
        source_inventory["candidates"].pop()
        source_inventory["candidates_sha256"] = control.sha256_value(
            source_inventory["candidates"]
        )
        source_inventory["inventory_id"] = control.sha256_value(
            {
                key: value
                for key, value in source_inventory.items()
                if key != "inventory_id"
            }
        )
        write_json(fixture.candidate_inventory, source_inventory)
        with self.assertRaisesRegex(control.ContractError, "omitted|stale"):
            control.validate_candidate_inventory(fixture.candidate_inventory)

    def test_roll_forward_rejects_post_transition_non_control_edit(self) -> None:
        fixture = TransitionFixture(self.base)
        fixture.roll_forward()
        (fixture.root / "src/file-2.txt").write_text("unverified later edit\n")
        git(fixture.root, "add", "src/file-2.txt")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "unverified post-transition change",
        )
        with self.assertRaisesRegex(control.ContractError, "stale after a non-control source edit"):
            control.validate_reconciliation(fixture.wrapper, fixture.root)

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
        real_outputs = self.base / "moved-fleet-out"
        outputs_dir.rename(real_outputs)
        outputs_dir.symlink_to(real_outputs, target_is_directory=True)
        wrapper_case = self.base / "linked-wrapper-output"
        wrapper_case.mkdir()
        with self.assertRaisesRegex(control.ContractError, "not a real directory"):
            control.import_fleet_candidates(
                outputs_dir, wrapper_case / "r122-fleet-candidates.json"
            )
        outputs_dir.unlink()
        real_outputs.rename(outputs_dir)
        transcript = outputs_dir / "T000A.txt"
        real_transcript = self.base / "moved-T000A.txt"
        transcript.rename(real_transcript)
        transcript.symlink_to(real_transcript)
        leaf_case = self.base / "linked-leaf-output"
        leaf_case.mkdir()
        with self.assertRaisesRegex(control.ContractError, "not a real regular file"):
            control.import_fleet_candidates(
                outputs_dir, leaf_case / "r122-fleet-candidates.json"
            )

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

    def test_zero_finding_partition_bootstraps_v2_digest_ledger(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        self.assertEqual(ledger["version"], 2)
        self.assertEqual(set(ledger["audited"]), set(json.loads(fixture.reachable.read_text())))
        for record in ledger["audited"].values():
            self.assertRegex(record["digest"], r"^[0-9a-f]{64}$")
        with self.assertRaisesRegex(
            control.ContractError, "not been published|differs between HEAD"
        ):
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            )

    def test_nonzero_complete_partition_cannot_bootstrap_digest_ledger(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        task = dispatch["tasks"][0]
        artifact_path = fixture.round_dir / task["artifact_path"]
        artifact = json.loads(artifact_path.read_text())
        artifact["findings"] = [
            {
                "title": "Open audit finding",
                "severity": "high",
                "file": "src/file-0.txt:1",
                "trigger": "bootstrap the ledger from this complete dispatch",
                "wrong_outcome": "the open path is recorded as audited",
                "evidence": "the terminal artifact contains this finding",
                "ruled_out": "the artifact digest and coverage remain valid",
                "fix_sketch": "reject nonzero artifacts before writing the ledger",
            }
        ]
        write_json(artifact_path, artifact)
        task["artifact_sha256"] = control.sha256_file(artifact_path)
        write_json(fixture.dispatch_path, dispatch)

        validated = control.validate_partition_dispatch(
            fixture.dispatch_path,
            fixture.reachable,
            expected_root=fixture.root,
        )
        self.assertEqual(validated["dispatch"]["outcome"], "COMPLETE")
        self.assertEqual(validated["finding_count"], 1)
        original = fixture.ledger_path.read_bytes()
        with self.assertRaisesRegex(control.ContractError, "exactly zero findings"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )
        self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_bootstrap_rejects_noncanonical_finding_fields_before_publication(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        task = dispatch["tasks"][0]
        artifact_path = fixture.round_dir / task["artifact_path"]
        artifact = json.loads(artifact_path.read_text())
        artifact["open_findings"] = [{"title": "hidden from the canonical array"}]
        write_json(artifact_path, artifact)
        task["artifact_sha256"] = control.sha256_file(artifact_path)
        write_json(fixture.dispatch_path, dispatch)

        original = fixture.ledger_path.read_bytes()
        with self.assertRaisesRegex(control.ContractError, "keys differ"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )
        self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_failed_bootstrap_preserves_existing_ledger_bytes(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        task = dispatch["tasks"][0]
        artifact_path = fixture.round_dir / task["artifact_path"]
        artifact = json.loads(artifact_path.read_text())
        artifact["findings"] = [
            {
                "title": "Open finding",
                "severity": "high",
                "file": "src/file-0.txt:1",
                "trigger": "attempt bootstrap",
                "wrong_outcome": "old ledger is overwritten",
                "evidence": "this finding is nonzero",
                "ruled_out": "the output already exists",
                "fix_sketch": "validate before atomic publication",
            }
        ]
        write_json(artifact_path, artifact)
        task["artifact_sha256"] = control.sha256_file(artifact_path)
        write_json(fixture.dispatch_path, dispatch)
        output = fixture.ledger_path
        original = b'{"sentinel":"preserve me"}\n'
        output.write_bytes(original)

        with self.assertRaisesRegex(control.ContractError, "exactly zero"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                output,
                expected_root=fixture.root,
            )
        self.assertEqual(output.read_bytes(), original)

    def test_bootstrap_rejects_inconsistent_terminal_aggregates(self) -> None:
        mutations = {
            "task-count": lambda dispatch: dispatch.update({"task_count": 0}),
            "expected": lambda dispatch: dispatch.update({"expected_tasks": []}),
            "completed": lambda dispatch: dispatch.update({"completed_tasks": []}),
            "incomplete": lambda dispatch: dispatch.update(
                {"incomplete_tasks": [dispatch["tasks"][0]["id"]]}
            ),
            "assigned": lambda dispatch: dispatch.update({"assigned_files": []}),
        }
        for name, mutate in mutations.items():
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = PartitionFixture(case, bind_repeat=False)
                dispatch = json.loads(fixture.dispatch_path.read_text())
                mutate(dispatch)
                write_json(fixture.dispatch_path, dispatch)
                original = fixture.ledger_path.read_bytes()
                with self.assertRaisesRegex(
                    control.ContractError, "aggregates|assigned_files|readiness"
                ):
                    control.bootstrap_ledger(
                        fixture.dispatch_path,
                        fixture.reachable,
                        fixture.ledger_path,
                        expected_root=fixture.root,
                    )
                self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_bootstrap_rejects_malformed_round_task_and_coverage_types(self) -> None:
        for name in ("round", "task-schema", "coverage"):
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = PartitionFixture(case, bind_repeat=False)
                dispatch = json.loads(fixture.dispatch_path.read_text())
                if name == "round":
                    dispatch["round"] = True
                elif name == "task-schema":
                    dispatch["tasks"][0]["unexpected"] = "not runner-authored"
                else:
                    task = dispatch["tasks"][0]
                    artifact_path = fixture.round_dir / task["artifact_path"]
                    artifact = json.loads(artifact_path.read_text())
                    artifact["coverage"]["reviewed_file_count"] = float(
                        artifact["coverage"]["reviewed_file_count"]
                    )
                    write_json(artifact_path, artifact)
                    task["artifact_sha256"] = control.sha256_file(artifact_path)
                write_json(fixture.dispatch_path, dispatch)
                original = fixture.ledger_path.read_bytes()
                with self.assertRaises(control.ContractError):
                    control.bootstrap_ledger(
                        fixture.dispatch_path,
                        fixture.reachable,
                        fixture.ledger_path,
                        expected_root=fixture.root,
                    )
                self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_bootstrap_provenance_replays_dispatch_and_zero_artifacts(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        publish_bootstrap_ledger(fixture.root)
        self.assertEqual(
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            ),
            ledger,
        )
        self.assertEqual(
            ledger["bootstrap"]["provenance_sha256"],
            control.sha256_value(
                {
                    key: value
                    for key, value in ledger["bootstrap"].items()
                    if key != "provenance_sha256"
                }
            ),
        )

        artifact_path = fixture.round_dir / fixture.dispatch["tasks"][0]["artifact_path"]
        artifact_path.write_text("{}\n")
        with self.assertRaisesRegex(control.ContractError, "missing or stale"):
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            )

    def test_bootstrap_is_bound_to_canonical_ledger_in_intended_checkout(self) -> None:
        fake_base = self.base / "fake"
        trusted_base = self.base / "trusted"
        fake_base.mkdir()
        trusted_base.mkdir()
        fake = PartitionFixture(fake_base, bind_repeat=False)
        trusted_root = init_repo(trusted_base)
        trusted_ledger = (
            trusted_root / "scripts" / "masterpiece" / "audited_files.json"
        )
        original = trusted_ledger.read_bytes()

        with self.assertRaisesRegex(control.ContractError, "intended checkout"):
            control.bootstrap_ledger(
                fake.dispatch_path,
                fake.reachable,
                trusted_ledger,
                expected_root=trusted_root,
            )
        self.assertEqual(trusted_ledger.read_bytes(), original)

        with self.assertRaisesRegex(control.ContractError, "canonical path"):
            control.bootstrap_ledger(
                fake.dispatch_path,
                fake.reachable,
                fake_base / "detached-ledger.json",
                expected_root=fake.root,
            )

        reachable_copy = fake_base / "reachable-copy.json"
        shutil.copyfile(fake.reachable, reachable_copy)
        with self.assertRaisesRegex(control.ContractError, "canonical reachable"):
            control.bootstrap_ledger(
                fake.dispatch_path,
                reachable_copy,
                fake.ledger_path,
                expected_root=fake.root,
            )

    def test_bootstrap_ledger_rejects_rehashed_forged_audited_records(self) -> None:
        for name in ("changed-current-digest", "extra-record"):
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = PartitionFixture(case, bind_repeat=False)
                ledger = control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    expected_root=fixture.root,
                )
                if name == "changed-current-digest":
                    relative = ledger["bootstrap"]["reachable_paths"][0]
                    changed = fixture.root / relative
                    changed.write_text("changed after the zero audit\n")
                    ledger["audited"][relative]["digest"] = control.sha256_file(
                        changed
                    )
                else:
                    ledger["audited"]["src/forged-current.txt"] = {
                        "digest": "f" * 64,
                        "round": 901,
                        "task": "forged",
                        "tasks": ["forged"],
                        "source_fingerprint": "e" * 64,
                        "dispatch_sha256": "d" * 64,
                    }
                ledger["bootstrap"]["audited_sha256"] = control.sha256_value(
                    ledger["audited"]
                )
                ledger["bootstrap"]["provenance_sha256"] = control.sha256_value(
                    {
                        key: value
                        for key, value in ledger["bootstrap"].items()
                        if key != "provenance_sha256"
                    }
                )
                with self.assertRaisesRegex(
                    control.ContractError,
                    "provenance differs|immutable bootstrap coverage",
                ):
                    control.validate_audit_ledger_bootstrap(
                        ledger, expected_root=fixture.root
                    )

    def test_bootstrap_provenance_survives_ledger_only_commit(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        origin = ledger["bootstrap"]["source_fingerprint"]
        git(fixture.root, "add", "scripts/masterpiece/audited_files.json")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "publish audit ledger",
        )

        validated = control.validate_audit_ledger_bootstrap(
            json.loads(fixture.ledger_path.read_text()),
            expected_root=fixture.root,
        )
        self.assertEqual(validated["bootstrap"]["source_fingerprint"], origin)

    def test_reverted_later_ledger_commit_cannot_replace_first_publication(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        publish_bootstrap_ledger(fixture.root)
        published = fixture.ledger_path.read_bytes()
        fixture.ledger_path.write_bytes(published + b" \n")
        publish_bootstrap_ledger(fixture.root)
        fixture.ledger_path.write_bytes(published)
        publish_bootstrap_ledger(fixture.root)

        with self.assertRaisesRegex(control.ContractError, "changed after"):
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            )

    def test_first_git_publication_rejects_fully_rehashed_ignored_input(self) -> None:
        fixture = PartitionFixture(
            self.base, ignored_reachable=True, bind_repeat=False
        )
        original = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        publish_bootstrap_ledger(fixture.root)
        published_bytes = fixture.ledger_path.read_bytes()

        generated_relative = "src/generated.g.dart"
        generated = fixture.root / generated_relative
        generated.write_text("attacker-rebound generated bytes\n")
        rebound_digest = control.sha256_file(generated)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        source_item = next(
            item
            for item in dispatch["source"]["manifest"]
            if item["path"] == generated_relative
        )
        source_item["sha256"] = rebound_digest
        rebound_fingerprint = control.sha256_value(
            {
                "head": dispatch["source"]["head"],
                "files": dispatch["source"]["manifest"],
            }
        )
        dispatch["source"]["pre_tree_fingerprint"] = rebound_fingerprint
        dispatch["source"]["post_tree_fingerprint"] = rebound_fingerprint

        plan = json.loads(fixture.plan_path.read_text())
        plan["source"]["fingerprint"] = rebound_fingerprint
        plan["matrix_id"] = control.sha256_value(
            {key: value for key, value in plan.items() if key != "matrix_id"}
        )
        write_json(fixture.plan_path, plan)
        dispatch["question_fingerprint"] = plan["matrix_id"]
        dispatch["manifest"]["sha256"] = control.sha256_file(fixture.plan_path)
        for task in dispatch["tasks"]:
            task["source_fingerprint"] = rebound_fingerprint
            for item in task["assigned_files"]:
                if item["path"] == generated_relative:
                    item["sha256"] = rebound_digest
        for item in dispatch["assigned_files"]:
            if item["path"] == generated_relative:
                item["sha256"] = rebound_digest
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        write_json(fixture.dispatch_path, dispatch)
        dispatch_sha256 = control.sha256_file(fixture.dispatch_path)
        source_digests = {
            item["path"]: item["sha256"]
            for item in dispatch["source"]["manifest"]
        }
        reachable = control.load_reachable(fixture.reachable)
        audited = control._derived_bootstrap_audited(
            dispatch, reachable, source_digests, dispatch_sha256
        )
        forged = {
            "version": control.AUDIT_LEDGER_VERSION,
            "audited": audited,
            "bootstrap": control._build_audit_ledger_bootstrap(
                {
                    "dispatch": dispatch,
                    "dispatch_sha256": dispatch_sha256,
                    "source_digests": source_digests,
                    "reachable": reachable,
                },
                fixture.dispatch_path,
                fixture.reachable,
                audited,
            ),
        }

        # All mutable evidence is internally consistent; only the immutable Git
        # publication distinguishes it from the exact ledger actually published.
        self.assertEqual(
            control._validate_audit_ledger_bootstrap_contents(
                forged, expected_root=fixture.root
            ),
            forged,
        )
        with self.assertRaisesRegex(control.ContractError, "first immutable Git"):
            control.validate_audit_ledger_bootstrap(
                forged, expected_root=fixture.root
            )
        self.assertEqual(fixture.ledger_path.read_bytes(), published_bytes)
        self.assertNotEqual(forged, original)

    def test_historical_replay_rederives_matrix_from_committed_manifest(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        dispatch = json.loads(fixture.dispatch_path.read_text())
        plan = json.loads(fixture.plan_path.read_text())
        contract = copy.deepcopy(dispatch["matrix_contract"])
        sweep = next(angle for angle in contract["angles"] if angle["kind"] == "sweep")
        sweep["include"] = ["not-a-real-source-scope/**"]
        plan["matrix_contract"] = contract
        plan["matrix_id"] = control.sha256_value(
            {key: value for key, value in plan.items() if key != "matrix_id"}
        )
        write_json(fixture.plan_path, plan)
        dispatch["matrix_contract"] = contract
        dispatch["question_fingerprint"] = plan["matrix_id"]
        dispatch["manifest"]["sha256"] = control.sha256_file(fixture.plan_path)
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        write_json(fixture.dispatch_path, dispatch)
        dispatch_sha256 = control.sha256_file(fixture.dispatch_path)
        for record in ledger["audited"].values():
            record["dispatch_sha256"] = dispatch_sha256
        bootstrap = ledger["bootstrap"]
        bootstrap["matrix_fingerprint"] = dispatch["matrix_fingerprint"]
        bootstrap["dispatch"]["sha256"] = dispatch_sha256
        bootstrap["audited_sha256"] = control.sha256_value(ledger["audited"])
        bootstrap["provenance_sha256"] = control.sha256_value(
            {
                key: value
                for key, value in bootstrap.items()
                if key != "provenance_sha256"
            }
        )

        with self.assertRaisesRegex(
            control.ContractError, "resolves zero tracked files|historical source"
        ):
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            )

    def test_historical_matrix_replay_rejects_checkout_transformed_bytes(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        source_digests = {
            item["path"]: item["sha256"]
            for item in dispatch["source"]["manifest"]
        }
        reachable = control.load_reachable(fixture.reachable)
        before = git(fixture.root, "worktree", "list", "--porcelain")
        real_run = control.subprocess.run

        def transform_checkout(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[:4] == ["git", "worktree", "add", "--detach"] and result.returncode == 0:
                checkout = Path(arguments[-2])
                manifest = checkout / "scripts/masterpiece/angles/manifest.json"
                manifest.write_bytes(manifest.read_bytes() + b"\n")
            return result

        with mock.patch.object(
            control.subprocess, "run", side_effect=transform_checkout
        ):
            with self.assertRaisesRegex(
                control.ContractError, "manifest bytes differ from the source binding"
            ):
                control._rebuild_bootstrap_matrix_at_commit(
                    fixture.root,
                    dispatch["source"]["head"],
                    source_digests,
                    reachable,
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

    def test_historical_worktree_cleanup_failures_are_blocking_and_targeted(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        source_digests = {
            item["path"]: item["sha256"]
            for item in dispatch["source"]["manifest"]
        }
        reachable = control.load_reachable(fixture.reachable)
        before = git(fixture.root, "worktree", "list", "--porcelain")
        real_run = control.subprocess.run

        def fail_remove_after_removing(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[:4] == ["git", "worktree", "remove", "--force"]:
                temporary_parent = Path(arguments[-1]).parent
                if temporary_parent.exists():
                    temporary_parent.rmdir()
                return subprocess.CompletedProcess(
                    arguments, 91, result.stdout, b"injected remove failure"
                )
            return result

        with mock.patch.object(
            control.subprocess, "run", side_effect=fail_remove_after_removing
        ):
            with self.assertRaisesRegex(
                control.ContractError,
                "historical bootstrap cleanup failed.*injected remove failure",
            ):
                control._rebuild_bootstrap_matrix_at_commit(
                    fixture.root,
                    dispatch["source"]["head"],
                    source_digests,
                    reachable,
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

        def fail_add_after_registering(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[:4] == ["git", "worktree", "add", "--detach"]:
                return subprocess.CompletedProcess(
                    arguments, 92, result.stdout, b"injected add failure"
                )
            return result

        with mock.patch.object(
            control.subprocess, "run", side_effect=fail_add_after_registering
        ):
            with self.assertRaisesRegex(
                control.ContractError, "cannot create historical bootstrap worktree"
            ):
                control._rebuild_bootstrap_matrix_at_commit(
                    fixture.root,
                    dispatch["source"]["head"],
                    source_digests,
                    reachable,
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

        def fail_primary_and_cleanup(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[:4] == ["git", "worktree", "add", "--detach"] and result.returncode == 0:
                checkout = Path(arguments[-2])
                manifest = checkout / "scripts/masterpiece/angles/manifest.json"
                manifest.write_bytes(manifest.read_bytes() + b"\n")
            if arguments[:4] == ["git", "worktree", "remove", "--force"]:
                temporary_parent = Path(arguments[-1]).parent
                if temporary_parent.exists():
                    temporary_parent.rmdir()
                return subprocess.CompletedProcess(
                    arguments, 93, result.stdout, b"second injected remove failure"
                )
            return result

        with mock.patch.object(
            control.subprocess, "run", side_effect=fail_primary_and_cleanup
        ):
            with self.assertRaisesRegex(
                control.ContractError,
                "manifest bytes differ.*cleanup also failed.*second injected",
            ):
                control._rebuild_bootstrap_matrix_at_commit(
                    fixture.root,
                    dispatch["source"]["head"],
                    source_digests,
                    reachable,
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

    def test_historical_replay_rejects_rehashed_self_review_rebind(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path,
            fixture.reachable,
            fixture.ledger_path,
            expected_root=fixture.root,
        )
        publish_bootstrap_ledger(fixture.root)
        changed = fixture.root / "src/file-0.txt"
        changed.write_text("later one-file review target\n")
        git(fixture.root, "add", "src/file-0.txt")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "later one-file review target",
        )
        later_ref = git(fixture.root, "rev-parse", "HEAD")

        dispatch = json.loads(fixture.dispatch_path.read_text())
        plan = json.loads(fixture.plan_path.read_text())
        contract = copy.deepcopy(dispatch["matrix_contract"])
        review_angle = next(
            angle for angle in contract["angles"] if angle["kind"] == "self_review"
        )
        review_angle["pinned_ref"] = later_ref
        for task in plan["tasks"]:
            if task["kind"] == "self_review":
                task["pinned_ref"] = later_ref
        plan["matrix_contract"] = contract
        plan["matrix_id"] = control.sha256_value(
            {key: value for key, value in plan.items() if key != "matrix_id"}
        )
        write_json(fixture.plan_path, plan)
        dispatch["matrix_contract"] = contract
        dispatch["question_fingerprint"] = plan["matrix_id"]
        dispatch["manifest"]["sha256"] = control.sha256_file(fixture.plan_path)
        for task in dispatch["tasks"]:
            if task["kind"] == "self_review":
                task["pinned_ref"] = later_ref
        dispatch["matrix_fingerprint"] = control._partition_matrix_fingerprint(
            dispatch
        )
        write_json(fixture.dispatch_path, dispatch)
        dispatch_sha256 = control.sha256_file(fixture.dispatch_path)
        forged = copy.deepcopy(ledger)
        for record in forged["audited"].values():
            record["dispatch_sha256"] = dispatch_sha256
        bootstrap = forged["bootstrap"]
        bootstrap["matrix_fingerprint"] = dispatch["matrix_fingerprint"]
        bootstrap["dispatch"]["sha256"] = dispatch_sha256
        bootstrap["audited_sha256"] = control.sha256_value(forged["audited"])
        bootstrap["provenance_sha256"] = control.sha256_value(
            {
                key: value
                for key, value in bootstrap.items()
                if key != "provenance_sha256"
            }
        )

        with self.assertRaisesRegex(
            control.ContractError, "historical source|tracked angles manifest"
        ):
            control._validate_audit_ledger_bootstrap_contents(
                forged, expected_root=fixture.root
            )

    def test_rehashing_tampered_bootstrap_evidence_cannot_forge_provenance(self) -> None:
        for name in ("dispatch-alias", "git-tree", "reachable", "nonzero"):
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = PartitionFixture(case, bind_repeat=False)
                ledger = control.bootstrap_ledger(
                    fixture.dispatch_path,
                    fixture.reachable,
                    fixture.ledger_path,
                    expected_root=fixture.root,
                )
                dispatch = json.loads(fixture.dispatch_path.read_text())
                if name == "dispatch-alias":
                    dispatch["open_findings"] = [{"title": "ignored alias"}]
                elif name == "git-tree":
                    dispatch["source"]["base_tree"] = "0" * 40
                elif name == "reachable":
                    bootstrap = ledger["bootstrap"]
                    bootstrap["reachable_paths"] = bootstrap["reachable_paths"][:-1]
                    bootstrap["reachable_count"] = len(bootstrap["reachable_paths"])
                    bootstrap["reachable_paths_sha256"] = control.sha256_value(
                        bootstrap["reachable_paths"]
                    )
                else:
                    task = dispatch["tasks"][0]
                    artifact_path = fixture.round_dir / task["artifact_path"]
                    artifact = json.loads(artifact_path.read_text())
                    artifact["findings"] = [
                        {
                            "title": "Rehashed open finding",
                            "severity": "high",
                            "file": "src/file-0.txt:1",
                            "trigger": "rebind all mutable receipt digests",
                            "wrong_outcome": "nonzero evidence appears clean",
                            "evidence": "the durable artifact remains nonzero",
                            "ruled_out": "all surrounding SHA fields were recomputed",
                            "fix_sketch": "replay artifact semantics",
                        }
                    ]
                    write_json(artifact_path, artifact)
                    task["artifact_sha256"] = control.sha256_file(artifact_path)
                    ledger["bootstrap"]["artifact_inventory_sha256"] = (
                        control.sha256_value(
                            control._bootstrap_artifact_inventory(dispatch)
                        )
                    )
                write_json(fixture.dispatch_path, dispatch)
                ledger["bootstrap"]["dispatch"]["sha256"] = control.sha256_file(
                    fixture.dispatch_path
                )
                ledger["bootstrap"]["provenance_sha256"] = control.sha256_value(
                    {
                        key: value
                        for key, value in ledger["bootstrap"].items()
                        if key != "provenance_sha256"
                    }
                )
                with self.assertRaises(control.ContractError):
                    control.validate_audit_ledger_bootstrap(
                        ledger, expected_root=fixture.root
                    )

    def test_partition_plan_generator_is_complete_bounded_and_mutation_sensitive(self) -> None:
        fixture = PartitionFixture(self.base, file_count=85)
        plan_path = self.base / "generated-bounded-plan.json"
        plan = control.create_partition_plan(
            fixture.root,
            fixture.reachable,
            "scripts/masterpiece/angles/manifest.json",
            fixture.self_review_ref,
            fixture.prompt,
            plan_path,
        )
        validated = control.validate_partition_plan(plan_path, fixture.root)
        sweep = [task for task in validated["tasks"] if task["kind"] == "sweep"]
        reviews = [task for task in validated["tasks"] if task["kind"] == "self_review"]
        reachable = control.load_reachable(fixture.reachable)
        snapshot = control.require_clean_snapshot(
            fixture.root, explicit_paths=reachable
        )
        source_paths = [item["path"] for item in snapshot["manifest"]]
        sweep_angle = next(
            angle
            for angle in plan["matrix_contract"]["angles"]
            if angle["kind"] == "sweep"
        )
        expected_sweep_paths = control._resolve_patterns(
            source_paths, sweep_angle["include"], "test sweep"
        )
        expected_sizes = [
            len(expected_sweep_paths[start : start + control.MAX_TASK_FILES])
            for start in range(0, len(expected_sweep_paths), control.MAX_TASK_FILES)
        ]
        self.assertEqual(
            [path for task in sweep for path in task["assigned_paths"]],
            expected_sweep_paths,
        )
        self.assertEqual(
            [len(task["assigned_paths"]) for task in sweep], expected_sizes
        )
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

    def test_partition_plan_rejects_an_external_reachable_inventory(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        reachable_copy = self.base / "reachable-subset.json"
        reachable = control.load_reachable(fixture.reachable)
        write_json(reachable_copy, reachable[:-1])
        output = self.base / "doomed-subset-plan.json"
        with self.assertRaisesRegex(control.ContractError, "canonical reachable"):
            control.create_partition_plan(
                fixture.root,
                reachable_copy,
                "scripts/masterpiece/angles/manifest.json",
                fixture.self_review_ref,
                fixture.prompt,
                output,
            )
        self.assertFalse(output.exists())

        copied_full = self.base / "reachable-copy.json"
        shutil.copyfile(fixture.reachable, copied_full)
        plan = json.loads(fixture.plan_path.read_text())
        plan["reachable"]["inventory_path"] = str(copied_full.resolve())
        plan["reachable"]["inventory_sha256"] = control.sha256_file(copied_full)
        plan["matrix_id"] = control.sha256_value(
            {key: value for key, value in plan.items() if key != "matrix_id"}
        )
        forged_plan = self.base / "external-inventory-plan.json"
        write_json(forged_plan, plan)
        with self.assertRaisesRegex(control.ContractError, "canonical reachable"):
            control.validate_partition_plan(forged_plan, fixture.root)

    def test_partition_plan_rejects_uncommitted_canonical_state_before_fanout(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        state = fixture.root / "scripts/masterpiece/state.json"
        state.write_bytes(state.read_bytes() + b" \n")

        doomed = self.base / "doomed-dirty-state-plan.json"
        with self.assertRaisesRegex(control.ContractError, "canonical state differs"):
            control.create_partition_plan(
                fixture.root,
                fixture.reachable,
                "scripts/masterpiece/angles/manifest.json",
                fixture.self_review_ref,
                fixture.prompt,
                doomed,
            )
        self.assertFalse(doomed.exists())

        with self.assertRaisesRegex(control.ContractError, "canonical state differs"):
            control.validate_partition_plan(fixture.plan_path, fixture.root)

    def test_partition_plan_self_review_ref_must_match_tracked_manifest(self) -> None:
        fixture = PartitionFixture(self.base)
        changed = fixture.root / "src/file-0.txt"
        changed.write_text("later review target\n")
        git(fixture.root, "add", "src/file-0.txt")
        git(
            fixture.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "later review target",
        )
        requested_ref = git(fixture.root, "rev-parse", "HEAD")
        with self.assertRaisesRegex(control.ContractError, "tracked angles manifest"):
            control.create_partition_plan(
                fixture.root,
                fixture.reachable,
                "scripts/masterpiece/angles/manifest.json",
                requested_ref,
                fixture.prompt,
                self.base / "rebound-plan.json",
            )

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
        state = fixture.root / "scripts" / "masterpiece" / "state.json"
        write_json(state, {"round": 900, "known_open": []})
        publish_control_state(fixture.root, "prepare ignored-input activation")
        control.prepare_fresh_state(state, fixture.root)
        publish_control_state(fixture.root, "publish ignored-input fresh state")
        (fixture.root / "src/generated.g.dart").write_text("regenerated after freeze\n")
        with self.assertRaisesRegex(
            control.ContractError,
            "active anchor differs from the current audit inputs|audit-input fingerprint differs",
        ):
            control.activate_anchor(
                state, fixture.anchor, reconciliation, fixture.root
            )

    def test_anchor_freeze_rejects_external_inventory_and_checkout(self) -> None:
        trusted_base = self.base / "trusted-freeze"
        foreign_base = self.base / "foreign-freeze"
        trusted_base.mkdir()
        foreign_base.mkdir()
        trusted = PartitionFixture(trusted_base)
        foreign = PartitionFixture(foreign_base)

        reachable_copy = self.base / "freeze-reachable-copy.json"
        shutil.copyfile(trusted.reachable, reachable_copy)
        subset_anchor = self.base / "subset-anchor.json"
        with self.assertRaisesRegex(control.ContractError, "canonical reachable"):
            control.freeze_anchor(
                trusted.dispatch_path,
                reachable_copy,
                trusted.prompt,
                trusted.verification_plan,
                subset_anchor,
                expected_root=trusted.root,
            )
        self.assertFalse(subset_anchor.exists())
        self.assertFalse(Path(f"{subset_anchor}.evidence").exists())

        foreign_anchor = self.base / "foreign-anchor.json"
        with self.assertRaisesRegex(control.ContractError, "intended checkout"):
            control.freeze_anchor(
                foreign.dispatch_path,
                trusted.reachable,
                foreign.prompt,
                foreign.verification_plan,
                foreign_anchor,
                expected_root=trusted.root,
                round_dir=foreign.round_dir,
            )
        self.assertFalse(foreign_anchor.exists())

    def test_anchor_freeze_requires_exact_published_ledger_and_state(self) -> None:
        def frozen(fixture: PartitionFixture, name: str):
            return control.freeze_anchor(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.prompt,
                fixture.verification_plan,
                self.base / f"{name}-anchor.json",
                expected_root=fixture.root,
            )

        for name in ("missing", "working", "staged", "mode", "later"):
            with self.subTest(ledger=name):
                case = self.base / f"ledger-{name}"
                case.mkdir()
                fixture = PartitionFixture(case)
                original = fixture.ledger_path.read_bytes()
                if name == "missing":
                    fixture.ledger_path.unlink()
                    message = "missing"
                elif name == "working":
                    fixture.ledger_path.write_bytes(original + b" \n")
                    message = "differs between HEAD"
                elif name == "staged":
                    fixture.ledger_path.write_bytes(original + b" \n")
                    git(fixture.root, "add", "scripts/masterpiece/audited_files.json")
                    fixture.ledger_path.write_bytes(original)
                    message = "mode/blob identity|differs between HEAD"
                elif name == "mode":
                    if git(fixture.root, "config", "--bool", "core.filemode") != "true":
                        continue
                    fixture.ledger_path.chmod(
                        fixture.ledger_path.stat().st_mode | stat.S_IXUSR
                    )
                    git(fixture.root, "add", "scripts/masterpiece/audited_files.json")
                    message = "mode/blob identity|working-tree mode"
                else:
                    fixture.ledger_path.write_bytes(original + b" \n")
                    publish_bootstrap_ledger(fixture.root)
                    fixture.ledger_path.write_bytes(original)
                    publish_bootstrap_ledger(fixture.root)
                    message = "changed after"
                with self.assertRaisesRegex(control.ContractError, message):
                    frozen(fixture, f"ledger-{name}")

        state_case = self.base / "dirty-state"
        state_case.mkdir()
        state_fixture = PartitionFixture(state_case)
        state_path = state_fixture.root / "scripts/masterpiece/state.json"
        state_path.write_bytes(state_path.read_bytes() + b" \n")
        with self.assertRaisesRegex(control.ContractError, "canonical state differs"):
            frozen(state_fixture, "dirty-state")

        if git(state_fixture.root, "config", "--bool", "core.filemode") == "true":
            git(state_fixture.root, "checkout", "--", "scripts/masterpiece/state.json")
            state_path.chmod(state_path.stat().st_mode | stat.S_IXUSR)
            git(state_fixture.root, "add", "scripts/masterpiece/state.json")
            with self.assertRaisesRegex(
                control.ContractError, "mode/blob identity|working-tree mode"
            ):
                frozen(state_fixture, "mode-state")

    def test_anchor_freeze_rejects_source_changed_after_ledger_publication(self) -> None:
        ignored_case = self.base / "ignored-change"
        ignored_case.mkdir()
        fixture = PartitionFixture(ignored_case, ignored_reachable=True)
        (fixture.root / "src/generated.g.dart").write_text(
            "regenerated after ledger publication\n"
        )
        with self.assertRaisesRegex(
            control.ContractError, "differs from immutable bootstrap coverage"
        ):
            control.freeze_anchor(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.prompt,
                fixture.verification_plan,
                self.base / "stale-coverage-anchor.json",
                expected_root=fixture.root,
            )

        tracked_case = self.base / "tracked-change"
        tracked_case.mkdir()
        tracked = PartitionFixture(tracked_case)
        (tracked.root / "proof.txt").write_text("changed non-reachable audit input\n")
        git(tracked.root, "add", "proof.txt")
        git(
            tracked.root,
            "-c",
            "user.name=Control Test",
            "-c",
            "user.email=control@example.invalid",
            "commit",
            "-qm",
            "change non-reachable audit input",
        )
        with self.assertRaisesRegex(
            control.ContractError, "source commit differs in a tracked audit input"
        ):
            control.freeze_anchor(
                tracked.dispatch_path,
                tracked.reachable,
                tracked.prompt,
                tracked.verification_plan,
                self.base / "changed-input-anchor.json",
                expected_root=tracked.root,
            )

        mode_case = self.base / "tracked-mode-change"
        mode_case.mkdir()
        mode_changed = PartitionFixture(mode_case)
        if git(mode_changed.root, "config", "--bool", "core.filemode") == "true":
            script = mode_changed.root / "scripts/check-fixture.sh"
            script.chmod(script.stat().st_mode | stat.S_IXUSR)
            git(mode_changed.root, "add", "scripts/check-fixture.sh")
            git(
                mode_changed.root,
                "-c",
                "user.name=Control Test",
                "-c",
                "user.email=control@example.invalid",
                "commit",
                "-qm",
                "change audited source mode only",
            )
            with self.assertRaisesRegex(
                control.ContractError, "source commit differs in a tracked audit input"
            ):
                control.freeze_anchor(
                    mode_changed.dispatch_path,
                    mode_changed.reachable,
                    mode_changed.prompt,
                    mode_changed.verification_plan,
                    self.base / "changed-mode-anchor.json",
                    expected_root=mode_changed.root,
                )

    def test_dispatch_rejects_noncanonical_tracked_angles_manifest(self) -> None:
        fixture = PartitionFixture(self.base)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        reachable_binding = next(
            item
            for item in dispatch["source"]["manifest"]
            if item["path"] == "scripts/masterpiece/reachable_files.json"
        )
        dispatch["matrix_contract"]["angle_manifest"] = {
            "path": reachable_binding["path"],
            "sha256": reachable_binding["sha256"],
        }
        forged = self.base / "noncanonical-manifest-dispatch.json"
        write_json(forged, dispatch)
        with self.assertRaisesRegex(
            control.ContractError, "canonical tracked angles manifest"
        ):
            control.validate_partition_dispatch(
                forged,
                fixture.reachable,
                fixture.round_dir,
                expected_root=fixture.root,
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
            control.validate_partition_dispatch(
                fixture.dispatch_path,
                fixture.reachable,
                expected_root=fixture.root,
            )
        duplicate = copy.deepcopy(original)
        duplicate["tasks"].append(copy.deepcopy(duplicate["tasks"][0]))
        duplicate["tasks"][-1]["id"] = "c3"
        write_json(fixture.dispatch_path, duplicate)
        with self.assertRaisesRegex(control.ContractError, "exact partition receipt"):
            control.validate_partition_dispatch(
                fixture.dispatch_path,
                fixture.reachable,
                expected_root=fixture.root,
            )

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
        write_json(
            result_path,
            {
                "angle": "c1",
                "examined": paths,
                "coverage": {
                    "assigned_file_count": len(paths),
                    "reviewed_file_count": len(paths),
                    "limit_hit": False,
                },
                "findings": [],
            },
        )
        large_dispatch["tasks"][0]["artifact_sha256"] = control.sha256_file(result_path)
        write_json(large.dispatch_path, large_dispatch)
        with self.assertRaisesRegex(control.ContractError, "maximum is 40"):
            control.validate_partition_dispatch(
                large.dispatch_path,
                large.reachable,
                expected_root=large.root,
            )

    def test_partition_rejects_stale_artifact_digest(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        (fixture.round_dir / "c1.json").write_text("{}\n")
        with self.assertRaisesRegex(control.ContractError, "artifact is missing or stale"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )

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

        # The atomic state transition is deliberately outside the frozen
        # product-source manifest, so changing its bytes cannot reset the
        # frozen comparison.
        control_only = copy.deepcopy(dispatch)
        self.assertNotIn(
            "scripts/masterpiece/state.json",
            {item["path"] for item in control_only["source"]["manifest"]},
        )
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

    def test_anchor_requires_zero_and_preserves_its_fresh_evidence(self) -> None:
        fixture = PartitionFixture(self.base)
        anchor = control.validate_anchor(fixture.anchor)
        frozen_task = (
            Path(anchor["origin"]["evidence_root"])
            / anchor["origin"]["task_artifacts"][0]["file"]["path"]
        )
        frozen_task.unlink()
        with self.assertRaisesRegex(control.ContractError, "missing"):
            control.validate_anchor(fixture.anchor)

        case = self.base / "nonzero"
        case.mkdir()
        nonzero = PartitionFixture(case)
        dispatch = json.loads(nonzero.dispatch_path.read_text())
        dispatch["mode"] = "fresh_sweep"
        dispatch["bounded_partition"] = True
        dispatch.pop("anchor_id", None)
        dispatch.pop("question_fingerprint", None)
        dispatch["qualification"].update(
            {
                "eligible": False,
                "preconditions_met": False,
                "retirement_forbidden": False,
                "reasons": [
                    "bounded partition establishes an anchor; it is not a repeat qualification",
                    "mode fresh_sweep does not count",
                ],
                "anchor_eligible": True,
                "anchor_preconditions_met": True,
                "anchor_reasons": [],
            }
        )
        task_path = nonzero.round_dir / dispatch["tasks"][0]["artifact_path"]
        result = json.loads(task_path.read_text())
        result["findings"] = [
            {
                "title": "Still open",
                "severity": "high",
                "file": "src/file-0.txt:1",
                "trigger": "freeze this nonzero partition",
                "wrong_outcome": "the nonzero partition becomes an anchor",
                "evidence": "the task artifact contains a finding",
                "ruled_out": "the artifact remains complete and bound",
                "fix_sketch": "reject the anchor while findings remain",
            }
        ]
        write_json(task_path, result)
        dispatch["tasks"][0]["artifact_sha256"] = control.sha256_file(task_path)
        write_json(nonzero.dispatch_path, dispatch)
        nonzero.anchor.unlink()
        shutil.rmtree(Path(f"{nonzero.anchor}.evidence"))
        with self.assertRaisesRegex(control.ContractError, "exactly zero"):
            control.freeze_anchor(
                nonzero.dispatch_path,
                nonzero.reachable,
                nonzero.prompt,
                nonzero.verification_plan,
                nonzero.anchor,
                expected_root=nonzero.root,
            )

    def test_durable_anchor_rejects_repeat_eligibility_and_forged_readiness(self) -> None:
        mutations = {
            "repeat-eligible": lambda qualification: qualification.update(
                {"eligible": True}
            ),
            "preconditions-false": lambda qualification: qualification.update(
                {"anchor_preconditions_met": False}
            ),
            "invented-reason": lambda qualification: qualification.update(
                {"anchor_reasons": ["forged green"]}
            ),
        }
        for name, mutate in mutations.items():
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = PartitionFixture(case)
                anchor = json.loads(fixture.anchor.read_text())
                evidence_root = Path(anchor["origin"]["evidence_root"])
                frozen_dispatch_path = evidence_root / anchor["origin"]["dispatch"]["path"]
                frozen_dispatch = json.loads(frozen_dispatch_path.read_text())
                mutate(frozen_dispatch["qualification"])
                write_json(frozen_dispatch_path, frozen_dispatch)
                anchor["origin"]["dispatch"]["sha256"] = control.sha256_file(
                    frozen_dispatch_path
                )
                anchor["anchor_id"] = control.sha256_value(
                    {key: value for key, value in anchor.items() if key != "anchor_id"}
                )
                write_json(fixture.anchor, anchor)
                with self.assertRaisesRegex(
                    control.ContractError, "anchor-ready and repeat-ineligible"
                ):
                    control.validate_anchor(fixture.anchor)

    def test_canonical_verification_policy_is_exact_and_ordered(self) -> None:
        fixture = PartitionFixture(self.base)
        plan = json.loads(fixture.verification_plan.read_text())
        second = {"id": "second", "argv": [sys.executable, "-c", "print('second')"]}
        plan["central"].append(second)
        control.MANDATORY_CENTRAL_COMMANDS = (
            FIXTURE_CENTRAL_COMMANDS[0],
            (second["id"], tuple(second["argv"])),
        )
        control.validate_verification_plan(plan)
        reordered = copy.deepcopy(plan)
        reordered["central"].append(reordered["central"].pop(0))
        with self.assertRaisesRegex(control.ContractError, "exact ordered"):
            control.validate_verification_plan(reordered)
        missing_artifact = copy.deepcopy(plan)
        missing_artifact["artifacts"] = [{"path": "unrelated.txt"}]
        with self.assertRaisesRegex(control.ContractError, "receipt/log"):
            control.validate_verification_plan(missing_artifact)

    def test_atomic_mutation_preserves_executable_mode(self) -> None:
        root = init_repo(self.base)
        target = root / "executable-check.sh"
        target.write_text(
            "#!/bin/sh\ngrep -q '^# MUTANT' \"$0\" && exit 1\nexit 0\n# central artifact\n"
        )
        target.chmod(0o755)
        mutation = {
            "id": "mode-preservation",
            "argv": [str(target)],
            "target": "executable-check.sh",
            "target_sha256": control.sha256_file(target),
            "old": "central artifact",
            "new": "MUTANT deleted guard",
        }
        result = control._run_power_mutation(
            root, "atomic", mutation, self.base / "mode-evidence"
        )
        self.assertNotEqual(result["fail"]["exit_code"], 0)
        self.assertEqual(result["restore"]["exit_code"], 0)
        self.assertEqual(stat.S_IMODE(target.stat().st_mode), 0o755)

    def test_prepare_fresh_consumes_successor_without_hand_edit_or_mode_loss(self) -> None:
        root = init_repo(self.base)
        state = root / "scripts" / "masterpiece" / "state.json"
        write_json(
            state,
            {
                "round": 123,
                "consecutive_zero_rounds": 1,
                "next_round_plan": {
                    "round": 124,
                    "mode": "clause_complete_sweep",
                    "status": "READY",
                },
            },
        )
        state.chmod(0o644)
        prepared = control.prepare_fresh_state(state, root)
        self.assertEqual(
            prepared["next_round_plan"],
            {"round": 124, "mode": "fresh_sweep", "status": "READY"},
        )
        self.assertEqual(prepared["round"], 123)
        self.assertEqual(prepared["consecutive_zero_rounds"], 0)
        self.assertEqual(stat.S_IMODE(state.stat().st_mode), 0o644)

    def test_prepare_fresh_rejects_arbitrary_mutable_output(self) -> None:
        root = init_repo(self.base)
        state = self.base / "not-one-of-three.json"
        original = b'{"round":123,"sentinel":"preserve me"}\n'
        state.write_bytes(original)
        with self.assertRaisesRegex(
            control.ContractError, "canonical state path|intended checkout"
        ):
            control.prepare_fresh_state(state, root)
        self.assertEqual(state.read_bytes(), original)

    def _qualification_fixture(self) -> tuple[PartitionFixture, Path, Path, Path]:
        partition = PartitionFixture(self.base)
        lanes_base = self.base / "lanes"
        lanes_base.mkdir()
        lane_fixture = LaneFixture(lanes_base, root=partition.root)
        reconciliation = self.base / "r122-reconciliation.json"
        reduce_fixture(lane_fixture, reconciliation)
        # Rebind reconciliation provenance to the qualification repo is not
        # required: it is an immutable reducer receipt with its own source.
        state = partition.root / "scripts" / "masterpiece" / "state.json"
        write_json(state, {"round": 900, "consecutive_zero_rounds": 0, "known_open": []})
        publish_control_state(partition.root, "prepare qualification state")
        control.prepare_fresh_state(state, partition.root)
        publish_control_state(partition.root, "publish fresh state")
        lock = self.base / "rounds" / ".run-round.lock"
        control.activate_anchor(state, partition.anchor, reconciliation, partition.root)
        publish_control_state(partition.root, "activate frozen anchor")
        partition.bind_dispatch_to_anchor()
        return partition, reconciliation, state, lock

    def test_safe_finalize_writes_and_validates_all_bound_evidence(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        receipt = control.write_qualification(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
        )
        self.assertEqual(receipt["schema_version"], control.QUALIFICATION_VERSION)
        self.assertFalse(lock.exists())
        validated = control.validate_qualification_receipt(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state
        )
        self.assertEqual(validated["outcome"], "QUALIFIED")
        self.assertNotEqual(
            validated["finalization_lock"]["token"],
            validated["dispatch"]["detection_lock"]["token"],
        )

        # Historical validation consumes the copied artifact, not the mutable
        # live path that the next repeat's backend run may overwrite.
        (fixture.root / "artifact.txt").unlink()
        self.assertEqual(
            control.validate_historical_qualification_receipt(
                fixture.round_dir, fixture.anchor, reconciliation
            )["outcome"],
            "QUALIFIED",
        )
        receipt_path = fixture.round_dir / "_qualification.json"
        forged = json.loads(receipt_path.read_text())
        central_log = (
            fixture.round_dir
            / "_qualification-evidence"
            / forged["central"][0]["log"]["path"]
        )
        fail = forged["power"][0]["mutations"][0]["fail"]
        fail_log = fixture.round_dir / "_qualification-evidence" / fail["log"]["path"]
        fail_log.write_bytes(central_log.read_bytes())
        fail["log"]["sha256"] = control.sha256_file(fail_log)
        write_json(receipt_path, forged)
        with self.assertRaisesRegex(control.ContractError, "copied|execution context"):
            control.validate_historical_qualification_receipt(
                fixture.round_dir, fixture.anchor, reconciliation
            )

    def test_finalize_rejects_known_open_and_existing_lock(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        value = json.loads(state.read_text())
        value["known_open"] = [{"id": "real-open"}]
        write_json(state, value)
        publish_control_state(fixture.root, "record unresolved known-open item")
        with self.assertRaisesRegex(control.ContractError, "known_open"):
            control.write_qualification(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
            )
        value["known_open"] = []
        write_json(state, value)
        publish_control_state(fixture.root, "resolve known-open item")
        fixture.bind_dispatch_to_anchor()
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
                # Even a fully rebound fresh dispatch cannot move immutable
                # schema-v1 bootstrap coverage to this later source commit.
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
                with self.assertRaisesRegex(
                    control.ContractError,
                    "source commit differs in a tracked audit input",
                ):
                    fixture.refreeze_anchor()
                continue
            lane_base = case / "lanes"
            lane_base.mkdir()
            lane_fixture = LaneFixture(lane_base, root=fixture.root)
            reconciliation = case / "reconciliation.json"
            reduce_fixture(lane_fixture, reconciliation)
            state = fixture.root / "scripts" / "masterpiece" / "state.json"
            write_json(state, {"round": 900, "known_open": []})
            publish_control_state(fixture.root, f"prepare {mutation} state")
            control.prepare_fresh_state(state, fixture.root)
            publish_control_state(fixture.root, f"publish {mutation} fresh state")
            anchor = json.loads(fixture.anchor.read_text())
            if mutation == "central":
                anchor["verification"]["central"][0]["argv"] = [sys.executable, "-c", "raise SystemExit(8)"]
                control.MANDATORY_CENTRAL_COMMANDS = (
                    ("central", tuple(anchor["verification"]["central"][0]["argv"])),
                )
            elif mutation == "power":
                anchor["verification"]["power"][0]["mutations"][0]["argv"] = [sys.executable, "-c", "raise SystemExit(0)"]
            anchor["verification_plan_sha256"] = "unused"  # an unknown key must also be rejected
            anchor.pop("verification_plan_sha256")
            anchor["anchor_id"] = control.sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
            write_json(fixture.anchor, anchor)
            fixture.bind_dispatch_to_anchor()
            control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
            publish_control_state(fixture.root, f"activate {mutation} anchor")
            fixture.bind_dispatch_to_anchor()
            with self.assertRaisesRegex(control.ContractError, message):
                control.write_qualification(
                    fixture.root,
                    fixture.round_dir,
                    fixture.anchor,
                    reconciliation,
                    state,
                    fixture.round_dir.parent / ".run-round.lock",
                )
            control.MANDATORY_CENTRAL_COMMANDS = FIXTURE_CENTRAL_COMMANDS

    def test_finalize_rejects_source_movement_and_validation_rejects_stale_dispatch(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture()
        anchor = json.loads(fixture.anchor.read_text())
        anchor["verification"]["central"][0]["argv"] = [
            sys.executable,
            "-c",
            "from pathlib import Path; Path('src/file-0.txt').write_text('moved\\n')",
        ]
        control.MANDATORY_CENTRAL_COMMANDS = (
            ("central", tuple(anchor["verification"]["central"][0]["argv"])),
        )
        anchor["anchor_id"] = control.sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
        write_json(fixture.anchor, anchor)
        fixture.bind_dispatch_to_anchor()
        state_value = json.loads(state.read_text())
        active = state_value["masterpiece_control"]["active_anchor"]
        active["sha256"] = control.sha256_file(fixture.anchor)
        active["anchor_id"] = anchor["anchor_id"]
        active["question_fingerprint"] = anchor["question_fingerprint"]
        state_value["next_round_plan"]["anchor_id"] = anchor["anchor_id"]
        state_value["next_round_plan"]["question_fingerprint"] = anchor["question_fingerprint"]
        write_json(state, state_value)
        publish_control_state(fixture.root, "bind mutated anchor state")
        fixture.bind_dispatch_to_anchor()
        with self.assertRaisesRegex(control.ContractError, "not clean|moved"):
            control.write_qualification(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
            )

        # Restore the repository and anchor, qualify, then mutate dispatch.
        git(fixture.root, "checkout", "--", "src/file-0.txt")
        control.MANDATORY_CENTRAL_COMMANDS = FIXTURE_CENTRAL_COMMANDS
        control.prepare_fresh_state(state, fixture.root)
        publish_control_state(fixture.root, "restore fresh state after source movement")
        fixture.rebind_dispatch_to_current_source()
        fixture.refreeze_anchor()
        control.activate_anchor(state, fixture.anchor, reconciliation, fixture.root)
        publish_control_state(fixture.root, "reactivate restored anchor")
        fixture.bind_dispatch_to_anchor()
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
        activated = json.loads(state.read_text())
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
        with self.assertRaisesRegex(control.ContractError, "differs between HEAD"):
            control.advance_round(
                state,
                fixture.root,
                fixture.round_dir,
                fixture.anchor,
                reconciliation,
                lock,
            )
        git(fixture.root, "checkout", "--", "scripts/masterpiece/state.json")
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
        publish_control_state(fixture.root, "publish first qualified repeat")
        second_round = fixture.round_dir.parent / "r901"
        shutil.copytree(fixture.round_dir, second_round)
        (second_round / "_qualification.json").unlink()
        shutil.rmtree(second_round / "_qualification-evidence")
        second_dispatch_path = second_round / "_dispatch.json"
        second_dispatch = json.loads(second_dispatch_path.read_text())
        second_dispatch["round"] = 901
        second_dispatch["round_dir"] = str(second_round.resolve())
        reachable = control.load_reachable(fixture.reachable)
        snapshot = control.require_clean_snapshot(
            fixture.root, explicit_paths=reachable
        )
        source_digests = {
            item["path"]: item["sha256"] for item in snapshot["manifest"]
        }
        second_dispatch["source"] = {
            "repo_root": str(fixture.root.resolve()),
            "head": snapshot["head"],
            "base_tree": git(fixture.root, "rev-parse", "HEAD^{tree}"),
            "pre_tree_fingerprint": snapshot["fingerprint"],
            "post_tree_fingerprint": snapshot["fingerprint"],
            "moved": False,
            "manifest": snapshot["manifest"],
        }
        for task in second_dispatch["tasks"]:
            task["source_fingerprint"] = snapshot["fingerprint"]
            for item in task["assigned_files"]:
                item["sha256"] = source_digests[item["path"]]
        for item in second_dispatch["assigned_files"]:
            item["sha256"] = source_digests[item["path"]]
        second_dispatch["matrix_fingerprint"] = (
            control._partition_matrix_fingerprint(second_dispatch)
        )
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
        publish_control_state(fixture.root, "publish complete masterpiece state")
        self.assertEqual(
            control.validate_masterpiece_state(state, fixture.root)[
                "consecutive_zero_rounds"
            ],
            2,
        )
        first_receipt = json.loads(
            (fixture.round_dir / "_qualification.json").read_text()
        )
        first_artifact = (
            fixture.round_dir
            / "_qualification-evidence"
            / first_receipt["artifacts"][0]["file"]["path"]
        )
        first_artifact.unlink()
        with self.assertRaisesRegex(control.ContractError, "missing"):
            control.validate_masterpiece_state(state, fixture.root)
        with self.assertRaisesRegex(
            control.ContractError, "already has two|round does not equal|exact READY repeat"
        ):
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
