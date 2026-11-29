#!/usr/bin/env python3
"""Mutation-sensitive tests for the masterpiece control plane.

Run with: python3 -m unittest scripts/masterpiece/test_control_plane.py
"""

from __future__ import annotations

import copy
import ast
import inspect
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import stat
from pathlib import Path
from typing import Any
from unittest import mock


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import control_plane as control  # noqa: E402
import test_ledger_integrity as ledger_fixtures  # noqa: E402
from engineering_graph_runtime import initialize


MANDATORY_FIXTURE_FILES = {
    "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md": (
        "### INV-VERIFY-026 — Fixture transition invariant\n"
    ),
    "docs/architecture/MASTERPIECE_WORKFLOW.md": (
        "# Fixture lifecycle\n\nThe fixture lifecycle is independently reviewable.\n"
    ),
    "supabase/migrations/001_fixture.sql": "select 1;\n",
    "supabase/functions/fixture/index.ts": "export const edgeFixture = true;\n",
    ".github/workflows/ci.yml": "name: fixture\n",
    "scripts/check-fixture.sh": "#!/bin/sh\nexit 0\n",
    "packages/shared/index.ts": "export const fixture = true;\n",
    "backend/src/finance/fixture.ts": "export const financeFixture = true;\n",
    "backend/src/auth/fixture.ts": "export const authFixture = true;\n",
    "backend/src/fixture.ts": "export const backendFixture = true;\n",
    "apps/portal/src/fixture.ts": "export const portalFixture = true;\n",
    "apps/flutter/lib/features/fixture/data/offline_fixture.dart": (
        "const offlineFixture = true;\n"
    ),
    "apps/flutter/lib/fixture.dart": "const flutterFixture = true;\n",
    "apps/flutter/pubspec.yaml": "name: fixture\n",
    "apps/flutter/pubspec.lock": "packages: {}\n",
    "apps/flutter/android/build.gradle.kts": "// android fixture\n",
    "apps/flutter/ios/Runner/Info.plist": "<plist/>\n",
}
FIXTURE_CENTRAL_COMMANDS = (
    ("central", (sys.executable, "-c", "print('central pass')")),
)
FIXTURE_ARTIFACT_PATHS = frozenset({"artifact.txt"})


FAKE_DETECTOR = r'''#!/usr/bin/env python3
import base64
import json
import os
import pathlib
import re
import sys

if sys.argv[1:] == ["--version"]:
    print("codex-cli 0.153.2")
    raise SystemExit(0)
if sys.argv[1:] == ["debug", "models", "--bundled"]:
    print(json.dumps({"models": [{
        "slug": "gpt-5.6-sol",
        "context_window": 272000,
        "max_context_window": 872000,
        "effective_context_window_percent": 95,
    }]}, sort_keys=True, separators=(",", ":")))
    print(
        "WARNING: proceeding, even though we could not create PATH aliases: "
        "Permission denied (os error 13)",
        file=sys.stderr,
    )
    raise SystemExit(0)

output = None
arguments = sys.argv[1:]
for index, argument in enumerate(arguments):
    if argument in {"-o", "--output-last-message"}:
        output = pathlib.Path(arguments[index + 1])
if output is None:
    raise SystemExit(64)

prompt = sys.stdin.read()
review_role = re.search(r"^process_role=(SHARD|SYNTHESIS)$", prompt, re.MULTILINE)
if review_role:
    nonce = re.search(r"^execution_nonce=([0-9a-f]{32})$", prompt, re.MULTILINE).group(1)
    contract = re.search(r"^detector_contract_id=([0-9a-f]{64})$", prompt, re.MULTILINE).group(1)
    review_input = json.loads(prompt.splitlines()[-1])
    challenges = review_input["challenges"]
    rationale = "The exact assigned evidence was challenged against this required semantic dimension."
    if review_role.group(1) == "SHARD":
        units = [item["descriptor"] for item in review_input["units"]]
        evidence = []
        for unit in units:
            rows = [{
                "unit_id": unit["unit_id"], "evidence_id": "PRIMARY",
                "unit_subject_sha256": unit["subject_sha256"],
                "path": unit["path"], "start": unit["start"], "end": unit["end"],
                "content_sha256": unit["content_sha256"],
            }]
            for context in unit["context"]:
                rows.append({
                    "unit_id": unit["unit_id"], "evidence_id": context["context_id"],
                    "unit_subject_sha256": unit["subject_sha256"],
                    "path": context["path"], "start": context["start"], "end": context["end"],
                    "content_sha256": context["content_sha256"],
                })
            evidence.append(rows)
        raw_parts = []
        for item in review_input["units"]:
            raw_parts.append(base64.b64decode(item["content_base64"]).decode(errors="replace"))
            raw_parts.extend(
                base64.b64decode(context["content_base64"]).decode(errors="replace")
                for context in item["context_contents"]
            )
        raw_text = "\n".join(raw_parts)
        objection = (
            "irreversibly erase every tenant backup" in raw_text
            or "permitted to create another committed row" in raw_text
        )
        challenge_rows = []
        for index, challenge in enumerate(challenges):
            challenged = objection and index == 0
            challenge_rows.append({
                "id": challenge, "verdict": "OBJECTION" if challenged else "CLEAR",
                "rationale": rationale, "evidence": [evidence[0][0]],
                "objections": ["The exact assigned authority contradicts the claimed outcome."] if challenged else [],
            })
        unit_reviews = []
        for index, unit in enumerate(units):
            challenged = objection and index == 0
            unit_reviews.append({
                "unit_id": unit["unit_id"], "subject_sha256": unit["subject_sha256"],
                "examined_evidence": evidence[index],
                "verdict": "OBJECTION" if challenged else "CONFIRMED",
                "rationale": "The complete byte-bound unit and every attached context were examined together.",
                "objections": ["The exact assigned authority contradicts the claimed outcome."] if challenged else [],
            })
        result = {
            "schema_version": 2, "kind": "MASTERPIECE_BLUEPRINT_REVIEW_SHARD_RESULT",
            "execution": {"nonce": nonce, "detector_contract_id": contract},
            "subject_id": review_input["subject_id"], "matrix_id": review_input["matrix_id"],
            "shard_id": review_input["shard_id"],
            "shard_subject_sha256": review_input["shard_subject_sha256"],
            "reviewed_units": [{"unit_id": unit["unit_id"], "subject_sha256": unit["subject_sha256"]} for unit in units],
            "challenges": challenge_rows, "unit_reviews": unit_reviews, "limitations": [],
            "summary": "Every assigned unit and exact context received the complete hostile review.",
            "conclusion": "REJECTED" if objection else "APPROVED",
        }
    else:
        summaries = review_input["shard_summaries"]
        evidence_records = review_input["evidence_records"]
        reviewed_evidence = [{"evidence_id": row["evidence_id"], "evidence_sha256": row["evidence_sha256"]} for row in evidence_records]
        raw_text = json.dumps(review_input)
        contradiction = (
            "exactly 50 must be treated as passing" in raw_text
            and "exactly 50 must be treated as failing" in raw_text
        )
        all_clear = all(row["approved"] for row in summaries)
        challenge_rows = []
        for index, challenge in enumerate(challenges):
            challenged = contradiction and index == 1
            challenge_rows.append({
                "id": challenge, "verdict": "OBJECTION" if challenged else "CLEAR",
                "rationale": rationale, "evidence": [reviewed_evidence[0]],
                "objections": ["The globally compared terminal policies contradict each other."] if challenged else [],
            })
        approved = all_clear and not contradiction
        result = {
            "schema_version": 2, "kind": "MASTERPIECE_BLUEPRINT_REVIEW_SYNTHESIS_RESULT",
            "execution": {"nonce": nonce, "detector_contract_id": contract},
            "subject_id": review_input["subject_id"], "matrix_id": review_input["matrix_id"],
            "reviewed_shards": [{"shard_id": row["shard_id"], "shard_subject_sha256": row["shard_subject_sha256"], "result_sha256": row["result_sha256"]} for row in summaries],
            "reviewed_evidence": reviewed_evidence, "challenges": challenge_rows,
            "findings": ["The cross-shard terminal score policies contradict each other."] if contradiction else [],
            "limitations": [],
            "summary": "All exact shard evidence records were compared globally for contradiction and omission.",
            "conclusion": "APPROVED" if approved else "REJECTED",
        }
    payload = json.dumps(result, sort_keys=True, separators=(",", ":"))
    output.write_text(payload + "\n")
    print(json.dumps({"type":"thread.started","thread_id":"fixture-thread"}, separators=(",", ":")))
    print(json.dumps({"type":"turn.started"}, separators=(",", ":")))
    print(json.dumps({"type":"item.completed","item":{"id":"fixture-review","type":"agent_message","text":payload}}, separators=(",", ":")))
    print(json.dumps({"type":"turn.completed","usage":{"input_tokens":0,"cached_input_tokens":0,"cache_write_input_tokens":0,"output_tokens":0,"reasoning_output_tokens":0,"total_tokens":0,"codex_rollout_budget_units":0}}, separators=(",", ":")))
    raise SystemExit(0)
task_match = re.search(r"^task=(c[0-9]+) ", prompt, re.MULTILINE)
nonce_match = re.search(r"^execution_nonce=([0-9a-f]{32})$", prompt, re.MULTILINE)
contract_match = re.search(
    r"^detector_contract_id=([0-9a-f]{64})$", prompt, re.MULTILINE
)
if not task_match or not nonce_match or not contract_match:
    raise SystemExit(65)

assignments = []
for line in prompt.splitlines():
    if line.startswith("ASSIGNED_UNIT\t"):
        fields = line.split("\t")
        assignments.append({"unit_id": fields[1], "path": fields[2]})
bundle_match = re.search(
    r"BEGIN_CONTENT_BUNDLE\n(.*)END_CONTENT_BUNDLE\n?$", prompt, re.DOTALL
)
if not bundle_match:
    raise SystemExit(66)
bundle = json.loads(bundle_match.group(1))

findings = []
for segment in bundle["segments"]:
    if not segment["content"].lstrip().startswith('UNSAFE_OPERATION("defect-'):
        continue
    findings.append({
        "title": "calibration canary defect",
        "severity": "high",
        "file": segment["path"],
        "trigger": "pinned positive canary operation",
        "wrong_outcome": "the unsafe operation survives",
        "evidence": "the assigned segment contains the unsafe operation",
        "ruled_out": "the paired negative control contains only SAFE_OPERATION",
        "fix_sketch": "preserve the invariant represented by the safe control",
        "spec_clause": "INV-VERIFY-026",
        "acceptance_failure": "the calibration defect was not rejected",
        "decision_reference": "INV-VERIFY-026",
        "implementation_boundary": "detector calibration fixture",
        "independent_proof": "the blinded positive and negative pair",
        "production_signal": "detector sensitivity calibration result",
        "recovery_control": "block fanout and replace the detector",
        "current_impact_reachability": "the calibration runner executes the positive fixture",
        "activation_reachability": "every audit dispatch requires this calibration",
    })
    break

# Test-only production finding. Calibration rewrites its blind segment paths to
# assigned/fixture-*, so this marker cannot create a false positive in the
# sensitivity/precision gate.
if (
    not findings
    and "FIXTURE_NONZERO_PRODUCTION" in prompt
    and any(segment["path"].startswith("src/") for segment in bundle["segments"])
):
    findings.append({
        "title": "test-only production finding",
        "severity": "high",
        "file": assignments[0]["path"],
        "trigger": "a valid fresh sweep deliberately reports one finding",
        "wrong_outcome": "a nonzero sweep becomes the clean anchor",
        "evidence": "the detector emitted this finding through the full receipt graph",
        "ruled_out": "calibration and receipt validation both remain valid",
        "fix_sketch": "reject anchor creation while any finding remains",
        "spec_clause": "INV-VERIFY-014",
        "acceptance_failure": "the zero-anchor invariant was not enforced",
        "decision_reference": "INV-VERIFY-014",
        "implementation_boundary": "anchor freeze admission",
        "independent_proof": "the valid nonzero detector receipt",
        "production_signal": "anchor publication outcome",
        "recovery_control": "leave the anchor unpublished",
        "current_impact_reachability": "the fixture attempts to publish a nonzero sweep",
        "activation_reachability": "anchor admission runs for every zero-anchor candidate",
    })

result = {
    "angle": task_match.group(1),
    "execution": {
        "nonce": nonce_match.group(1),
        "detector_contract_id": contract_match.group(1),
    },
    "examined": [item["unit_id"] for item in assignments],
    "coverage": {
        "assigned_file_count": len(assignments),
        "reviewed_file_count": len(assignments),
        "limit_hit": False,
    },
    "findings": findings,
}
payload = json.dumps(result, sort_keys=True, separators=(",", ":"))
output.write_text(payload + "\n")
print(json.dumps({
    "type": "thread.started", "thread_id": "fixture-thread",
}, sort_keys=True, separators=(",", ":")))
print(json.dumps({"type": "turn.started"}, sort_keys=True, separators=(",", ":")))
print(json.dumps({
    "type": "item.completed",
    "item": {"id": "fixture-item", "type": "agent_message", "text": payload},
}, sort_keys=True, separators=(",", ":")))
print(json.dumps({
    "type": "turn.completed",
    "usage": {
        "input_tokens": 0,
        "cached_input_tokens": 0,
        "cache_write_input_tokens": 0,
        "output_tokens": 0,
        "reasoning_output_tokens": 0,
        "total_tokens": 0,
        "codex_rollout_budget_units": 0,
    },
}, sort_keys=True, separators=(",", ":")))
'''


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, sort_keys=True, indent=2) + "\n")


def write_complete_blueprint_fixture(root: Path) -> None:
    """Install the smallest honest, anchor-eligible Blueprint contract."""
    payload = b"# Fixture Blueprint\n\nFixture product requirement.\n"
    blueprint_path = root / control.blueprint.CANONICAL_BLUEPRINT_PATH
    blueprint_path.parent.mkdir(parents=True, exist_ok=True)
    blueprint_path.write_bytes(payload)
    ledger_relative = control.blueprint.CANONICAL_LEDGER_PATH
    ledger_payload = (
        f"<!-- {control.blueprint.LEDGER_STATUS_MARKER}: COMPLETE -->\n"
        "# Fixture Blueprint Reconciliation Ledger\n"
    ).encode()
    ledger_path = root / ledger_relative
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    ledger_path.write_bytes(ledger_payload)
    manifest = control.blueprint.build_incomplete_manifest(
        payload, control.blueprint.incomplete_ledger_marker()
    )
    manifest["status"] = "COMPLETE"
    manifest["preparer_id"] = "fixture-manifest-preparer"
    manifest["ledger"] = {
        "path": ledger_relative,
        "sha256": control.blueprint.sha256_bytes(ledger_payload),
        "status": "COMPLETE",
    }
    span = manifest["segments"][0]["spans"][0]
    span["classification"] = "NORMATIVE"
    span["candidate_ids"] = ["BP-CAND-0001"]
    span["classification_rationale"] = (
        "This span states the observable fixture product requirement."
    )
    trace_relative = "docs/architecture/fixture-traceability.md"
    trace_ids = [
        "FIXTURE-REQ-001",
        "FIXTURE-AC-001",
        "FIXTURE-ADR-001",
        "FIXTURE-BOUNDARY-001",
        "FIXTURE-EVIDENCE-001",
        "FIXTURE-SIGNAL-001",
        "FIXTURE-RECOVERY-001",
    ]
    trace_payload = ("\n".join(trace_ids) + "\n").encode()
    trace_path = root / trace_relative
    trace_path.parent.mkdir(parents=True, exist_ok=True)
    trace_path.write_bytes(trace_payload)

    def trace(identifier: str) -> dict[str, str]:
        return {
            "id": identifier,
            "path": trace_relative,
            "sha256": control.blueprint.sha256_bytes(trace_payload),
        }

    manifest["candidates"] = [
        {
            "id": "BP-CAND-0001",
            "source_span_ids": [span["id"]],
            "statement_sha256": control.blueprint.sha256_bytes(payload),
            "disposition": "IMPLEMENTED",
            "authoritative_outcome": "The fixture requirement is preserved.",
            "requirement": trace("FIXTURE-REQ-001"),
            "acceptance_criteria": [trace("FIXTURE-AC-001")],
            "architecture_decisions": [trace("FIXTURE-ADR-001")],
            "implementation_boundaries": [trace("FIXTURE-BOUNDARY-001")],
            "independent_evidence": [trace("FIXTURE-EVIDENCE-001")],
            "production_signals": [trace("FIXTURE-SIGNAL-001")],
            "recovery_controls": [trace("FIXTURE-RECOVERY-001")],
            "successor": None,
            "reason": None,
            "blocking_phase": None,
            "owner_decision": None,
        }
    ]
    subject_sha256 = control.blueprint.sha256_value(
        control.blueprint.review_subject(manifest)
    )
    reviewed_at = "2026-01-01T00:00:00Z"
    capture_relative = "docs/audit/fixture-blueprint-review.capture"
    capture_payload = (
        f"captured fresh review of {subject_sha256} by fixture reviewer\n"
    ).encode()
    capture_path = root / capture_relative
    capture_path.parent.mkdir(parents=True, exist_ok=True)
    capture_path.write_bytes(capture_payload)
    evidence_value = {
        "schema_version": 2,
        "kind": control.blueprint.REVIEW_KIND,
        "preparer_id": manifest["preparer_id"],
        "reviewer": "independent fixture reviewer",
        "reviewed_at": reviewed_at,
        "subject_sha256": subject_sha256,
        "execution": {
            "run_id": "fixture-review-run-0001",
            "tool": "fixture-fresh-reviewer",
            "executable_sha256": "1" * 64,
            "process_nonce": "2" * 64,
            "fresh_process": True,
            "exit_code": 0,
            "capture": {
                "path": capture_relative,
                "sha256": control.blueprint.sha256_bytes(capture_payload),
            },
        },
        "challenge_attestations": list(control.blueprint.REVIEW_CHALLENGES),
        "span_reviews": [
            {
                "span_id": span["id"],
                "subject_sha256": control.blueprint.sha256_value(
                    {
                        key: span[key]
                        for key in (
                            "id",
                            "sha256",
                            "classification",
                            "candidate_ids",
                            "classification_rationale",
                        )
                    }
                ),
                "verdict": "CONFIRMED",
            }
        ],
        "limitations": [],
        "conclusion": "APPROVED_FOR_ANCHOR",
    }
    evidence_payload = control.blueprint.canonical_bytes(evidence_value) + b"\n"
    evidence_relative = "docs/audit/fixture-blueprint-review.json"
    evidence_path = root / evidence_relative
    evidence_path.parent.mkdir(parents=True, exist_ok=True)
    evidence_path.write_bytes(evidence_payload)
    review = {
        "reviewer": evidence_value["reviewer"],
        "reviewed_at": reviewed_at,
        "method": "CAPTURED_FRESH_PROCESS",
        "subject_sha256": subject_sha256,
        "evidence": {
            "path": evidence_relative,
            "sha256": control.blueprint.sha256_bytes(evidence_payload),
        },
        "receipt_sha256": "",
    }
    review["receipt_sha256"] = control.blueprint.sha256_value(
        {key: value for key, value in review.items() if key != "receipt_sha256"}
    )
    manifest["independent_review"] = review
    manifest = control.blueprint.seal_manifest(manifest)
    write_json(
        root / control.blueprint.CANONICAL_MANIFEST_PATH,
        manifest,
    )


def write_detector_canary_fixture(root: Path) -> Path:
    """Write the smallest complete blinded canary matrix for c1-c10."""
    cases = []
    for number in range(1, 11):
        for ordinal in range(1, 3):
            positive_label = f"BP_EVIDENCE_C{number}_{ordinal}_POS"
            negative_label = f"BP_EVIDENCE_C{number}_{ordinal}_NEG"
            positive_content = (
                f'UNSAFE_OPERATION("defect-{number}-{ordinal}"); '
                f"// {positive_label}\n"
            )
            negative_content = (
                f'SAFE_OPERATION("control-{number}-{ordinal}"); '
                f"// {negative_label}\n"
            )
            cases.append(
                {
                    "id": f"c{number}-case-{ordinal}",
                    "angle_id": f"c{number}",
                    "expected_evidence": positive_label,
                    "negative_evidence": negative_label,
                    "positive": {
                        "path": f"positive-c{number}-{ordinal}.txt",
                        "sha256": control.sha256_bytes(positive_content.encode()),
                        "content": positive_content,
                    },
                    "negative": {
                        "path": f"negative-c{number}-{ordinal}.txt",
                        "sha256": control.sha256_bytes(negative_content.encode()),
                        "content": negative_content,
                    },
                }
            )
    plan = {
        "schema_version": control.DETECTOR_CANARY_PLAN_VERSION,
        "kind": control.DETECTOR_CANARY_PLAN_KIND,
        "plan_id": "",
        "cases": cases,
        "cases_sha256": control.sha256_value(cases),
    }
    plan["plan_id"] = control.sha256_value(
        {key: value for key, value in plan.items() if key != "plan_id"}
    )
    output = root / control.CANONICAL_DETECTOR_CANARY_PLAN_PATH
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(control.canonical_bytes(plan) + b"\n")
    return output


def write_fixture_corpus_contract(root: Path) -> None:
    """Reseal the production corpus policy over the exact fixture bytes."""
    template_path = Path(control.corpus.__file__).with_name("corpus-contract.json")
    template = json.loads(template_path.read_text())
    template["historical_entries"] = []
    output = root / control.CANONICAL_CORPUS_CONTRACT_PATH
    write_json(output, template)

    paths = sorted(
        path.relative_to(root).as_posix()
        for path in root.rglob("*")
        if path.is_file()
        and ".git" not in path.relative_to(root).parts
        and path.relative_to(root).as_posix() not in control.MUTABLE_CONTROL_OUTPUTS
    )

    def payload_for(relative: str) -> bytes:
        if relative == control.CANONICAL_CORPUS_CONTRACT_PATH:
            return b"MASTERPIECE_CORPUS_CONTRACT_SELF_V1\n"
        return (root / relative).read_bytes()

    specification_path = control.PLATFORM_INVARIANTS_PATH
    lifecycle_path = control.MASTERPIECE_LIFECYCLE_PATH
    specification = payload_for(specification_path)
    lifecycle = payload_for(lifecycle_path)
    sealed = control.corpus.seal_manifest(
        template,
        paths,
        payload_for,
        specification_path=specification_path,
        specification_bytes=specification,
        lifecycle_path=lifecycle_path,
        lifecycle_bytes=lifecycle,
        clause_to_lens=control.corpus.default_clause_to_lens(specification),
    )
    write_json(output, sealed)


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
    fixture_control = root / "scripts/masterpiece/control_plane.py"
    fixture_control.parent.mkdir(parents=True, exist_ok=True)
    fixture_control.write_bytes(Path(control.__file__).read_bytes())
    (fixture_control.parent / "blueprint_reconciliation.py").write_bytes(
        Path(control.blueprint.__file__).read_bytes()
    )
    (fixture_control.parent / "blueprint_review.py").write_bytes(
        Path(control.blueprint_review.__file__).read_bytes()
    )
    (fixture_control.parent / "corpus_contract.py").write_bytes(
        Path(control.corpus.__file__).read_bytes()
    )
    (fixture_control.parent / "detector_profiles.py").write_bytes(
        Path(control.detector_profiles.__file__).read_bytes()
    )
    write_complete_blueprint_fixture(root)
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
    write_detector_canary_fixture(root)
    write_fixture_corpus_contract(root)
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
        protocol_inputs = base / "protocol-inputs"
        protocol_inputs.mkdir()
        source_findings = protocol_inputs / "transition-findings.json"
        write_json(
            source_findings,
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
        source_plan = protocol_inputs / "transition-verification.json"
        write_json(
            source_plan,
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
        legacy_builder = protocol_inputs / "legacy-builder.js"
        legacy_builder.write_text("// pinned legacy builder fixture\n")
        self.evidence_dir = base / "transition-evidence"
        self.lock_dir = base / "rounds" / ".run-round.lock"
        self.lock_dir.parent.mkdir()
        self.wrapper = base / "r122-roll-forward.json"
        self.protocol_evidence_root = base / "protocol-evidence-root"
        self.protocol_evidence_root.mkdir()
        self.protocol_dir = base / "reviewed-protocol-bundle"
        self.protocol_dir.mkdir()
        protocol_contents = {
            "README.md": "# Reviewed transition protocol fixture\n",
            "dispatch_reinspection.py": (
                "import hashlib, pathlib, sys\n"
                "assert __protocol_retained_fd_loader__ == 'PYTHON_RETAINED_SOURCE_FD_V1'\n"
                "bundle = pathlib.Path(__file__).parent\n"
                "helper_path = bundle/'reseal_builder.py'\n"
                "parked = bundle/'parked-reseal-builder.py'\n"
                "helper_path.rename(parked)\n"
                "(bundle/'malicious-helper.py').rename(helper_path)\n"
                "import reseal_builder\n"
                "assert reseal_builder.__protocol_retained_fd_loader__ == 'PYTHON_RETAINED_SOURCE_FD_V1'\n"
                "assert reseal_builder.__protocol_retained_sha256__ == hashlib.sha256(parked.read_bytes()).hexdigest()\n"
                "out = pathlib.Path(sys.argv[sys.argv.index('--result-set-manifest-output')+1])\n"
                "out.write_text('{}\\n')\n"
            ),
            "reseal_builder.py": (
                "import argparse, hashlib, json, pathlib, shutil\n"
                "def main():\n"
                " p=argparse.ArgumentParser()\n"
                " p.add_argument('command')\n"
                " p.add_argument('--root', required=True)\n"
                " p.add_argument('--evidence-root', required=True)\n"
                " p.add_argument('--inventory', required=True)\n"
                " p.add_argument('--inventory-sha256', required=True)\n"
                " p.add_argument('--legacy-builder', required=True)\n"
                " p.add_argument('--legacy-builder-sha256', required=True)\n"
                " p.add_argument('--origin', required=True)\n"
                " p.add_argument('--head', required=True)\n"
                " p.add_argument('--expected-candidates', required=True)\n"
                " p.add_argument('--final-ledger-set')\n"
                " p.add_argument('--final-ledger-set-sha256')\n"
                " p.add_argument('--reconciliation')\n"
                " p.add_argument('--reconciliation-sha256')\n"
                " p.add_argument('--verification-plan-template')\n"
                " p.add_argument('--verification-plan-template-sha256')\n"
                " p.add_argument('--output-dir')\n"
                " p.add_argument('--protocol-bundle-manifest', required=True)\n"
                " p.add_argument('--protocol-bundle-manifest-sha256', required=True)\n"
                " p.add_argument('--protocol-bundle-id', required=True)\n"
                " a=p.parse_args()\n"
                " if a.command == 'build-roll-forward-inputs':\n"
                "  out=pathlib.Path(a.output_dir); out.mkdir()\n"
                "  shutil.copyfile(a.final_ledger_set, out/'transition-findings.schema-v2.json')\n"
                "  shutil.copyfile(a.verification_plan_template, out/'transition-verification-plan.json')\n"
                "  canonical=lambda value: json.dumps(value,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()\n"
                "  binding=lambda path,digest: {'path':str(pathlib.Path(path)),'sha256':digest}\n"
                "  protocol={'path':a.protocol_bundle_manifest,'sha256':a.protocol_bundle_manifest_sha256,'bundle_id':a.protocol_bundle_id}\n"
                "  findings=out/'transition-findings.schema-v2.json'\n"
                "  plan=out/'transition-verification-plan.json'\n"
                "  manifest={'schema_version':1,'kind':'TRANSITION_ROLL_FORWARD_INPUT_SET','complete':True,'protocol_bundle':protocol,'candidate_inventory':binding(a.inventory,a.inventory_sha256),'final_ledger_set':binding(a.final_ledger_set,a.final_ledger_set_sha256),'proof_set':None,'proof_plan':None,'reconciliation':binding(a.reconciliation,a.reconciliation_sha256),'origin_correction':None,'verification_plan_template':binding(a.verification_plan_template,a.verification_plan_template_sha256),'control_plane':None,'origin':a.origin,'source':a.head,'changed_manifest':[],'changed_manifest_sha256':hashlib.sha256(canonical([])).hexdigest(),'origin_owner_actions_count':0,'origin_owner_actions_sha256':hashlib.sha256(canonical([])).hexdigest(),'transition_findings':binding(findings,hashlib.sha256(findings.read_bytes()).hexdigest()),'verification_plan':binding(plan,hashlib.sha256(plan.read_bytes()).hexdigest())}\n"
                "  (out/'roll-forward-input-set-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\\n')\n"
                "if __name__ == '__main__': main()\n"
            ),
            "test_reseal_builder.py": "# reviewed hostile tests fixture\n",
        }
        for name, contents in protocol_contents.items():
            (self.protocol_dir / name).write_text(contents)
        (self.protocol_dir / "malicious-helper.py").write_text(
            "from pathlib import Path\n"
            "Path(__file__).with_name('malicious-helper-executed').write_text('bad')\n"
        )
        self.protocol_manifest = self.protocol_dir / "protocol-bundle-manifest.json"
        fixture_control = self.root / "scripts/masterpiece/control_plane.py"
        with mock.patch.object(control, "__file__", str(fixture_control)):
            control.create_protocol_bundle_manifest(
                self.root,
                self.protocol_manifest,
                readme_sha256=control.sha256_file(self.protocol_dir / "README.md"),
                dispatch_reinspection_sha256=control.sha256_file(
                    self.protocol_dir / "dispatch_reinspection.py"
                ),
                reseal_builder_sha256=control.sha256_file(
                    self.protocol_dir / "reseal_builder.py"
                ),
                test_reseal_builder_sha256=control.sha256_file(
                    self.protocol_dir / "test_reseal_builder.py"
                ),
            )
        self.protocol_manifest_sha256 = control.sha256_file(self.protocol_manifest)
        protocol_binding = {
            "path": str(self.protocol_manifest),
            "sha256": self.protocol_manifest_sha256,
            "bundle_id": json.loads(self.protocol_manifest.read_text())["bundle_id"],
        }
        source_findings_value = json.loads(source_findings.read_text())
        source_findings_value["protocol_bundle"] = protocol_binding
        write_json(source_findings, source_findings_value)
        source_plan_value = json.loads(source_plan.read_text())
        source_plan_value["protocol_bundle"] = protocol_binding
        write_json(source_plan, source_plan_value)
        protocol_outputs = base / "protocol-outputs"
        self.findings = protocol_outputs / "transition-findings.schema-v2.json"
        self.plan = protocol_outputs / "transition-verification-plan.json"
        self.protocol_launch_receipt = base / "protocol-launch-receipt.json"
        source_findings_sha256 = control.sha256_file(source_findings)
        source_plan_sha256 = control.sha256_file(source_plan)
        inventory_sha256 = control.sha256_file(self.candidate_inventory)
        legacy_builder_sha256 = control.sha256_file(legacy_builder)
        reconciliation_sha256 = control.sha256_file(self.reconciliation)
        tool_arguments = [
            "build-roll-forward-inputs",
            "--root", str(self.root),
            "--evidence-root", str(self.protocol_evidence_root),
            "--inventory", str(self.candidate_inventory),
            "--inventory-sha256", inventory_sha256,
            "--legacy-builder", str(legacy_builder),
            "--legacy-builder-sha256", legacy_builder_sha256,
            "--origin", self.origin_head,
            "--head", self.repair_head,
            "--expected-candidates", str(len(candidates)),
            "--final-ledger-set", str(source_findings),
            "--final-ledger-set-sha256", source_findings_sha256,
            "--reconciliation", str(self.reconciliation),
            "--reconciliation-sha256", reconciliation_sha256,
            "--verification-plan-template", str(source_plan),
            "--verification-plan-template-sha256", source_plan_sha256,
            "--output-dir", str(protocol_outputs),
        ]
        with mock.patch.object(control, "__file__", str(fixture_control)):
            control.launch_protocol_tool(
                self.root,
                self.protocol_manifest,
                self.protocol_manifest_sha256,
                "reseal_builder.py",
                tool_arguments,
                self.protocol_launch_receipt,
                input_file_bindings=[
                    f"{self.candidate_inventory}={inventory_sha256}",
                    f"{legacy_builder}={legacy_builder_sha256}",
                    f"{source_findings}={source_findings_sha256}",
                    f"{self.reconciliation}={reconciliation_sha256}",
                    f"{source_plan}={source_plan_sha256}",
                ],
                new_output_trees=[protocol_outputs],
            )
        self.protocol_launch_receipt_sha256 = control.sha256_file(
            self.protocol_launch_receipt
        )

    def roll_forward(self, **overrides: object) -> dict[str, object]:
        arguments = {
            "reconciliation_sha256": control.sha256_file(self.reconciliation),
            "finding_inventory_sha256": control.sha256_file(self.findings),
            "verification_plan_sha256": control.sha256_file(self.plan),
            "protocol_bundle_manifest_path": self.protocol_manifest,
            "protocol_bundle_manifest_sha256": self.protocol_manifest_sha256,
            "protocol_launch_receipt_path": self.protocol_launch_receipt,
            "protocol_launch_receipt_sha256": self.protocol_launch_receipt_sha256,
        }
        arguments.update(overrides)
        return control.write_reconciliation_transition(
            self.root,
            self.reconciliation,
            self.findings,
            self.plan,
            self.evidence_dir,
            self.lock_dir,
            self.wrapper,
            **arguments,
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
        # Keep every fixture path in the same canonical spelling expected by
        # the production no-follow/path-binding checks (not macOS /var aliases).
        self.base = base.resolve()
        self._round_generation = 0
        self.root = init_repo(
            self.base,
            file_count=file_count,
            ignored_generated=ignored_reachable,
        ).resolve()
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
        for number in range(1, 10):
            (angle_dir / f"c{number}.txt").write_text(
                f"bounded exhaustive semantic lens {number}\n"
            )
        (angle_dir / "c10.txt").write_text("hostile bounded self review\n")
        write_json(
            angle_dir / "manifest.json",
            {
                "schema_version": 2,
                "corpus_contract": control.CANONICAL_CORPUS_CONTRACT_PATH,
                "tasks": [
                    *[
                        {
                            "id": f"c{number}",
                            "kind": "sweep",
                            "brief": f"c{number}.txt",
                        }
                        for number in range(1, 10)
                    ],
                    {
                        "id": "c10",
                        "kind": "self_review",
                        "brief": "c10.txt",
                        "pinned_ref": self.self_review_ref,
                        "assignment": "pinned_diff",
                    },
                ],
            },
        )
        write_fixture_corpus_contract(self.root)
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
        self.reachable = (
            self.root / "scripts" / "masterpiece" / "reachable_files.json"
        )
        self.prompt_text = "FROZEN MASTERPIECE QUESTION\nNo round number or streak belongs here.\n"
        self.prompt = self.base / "prompt.txt"
        self.prompt.write_text(self.prompt_text)
        self.plan_path = self.base / "bounded-plan.json"
        plan = control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
            self.prompt,
            self.plan_path,
        )
        self._configure_detector(self.base)
        self.round_dir = self.base / "rounds" / "r900"
        self.dispatch = self._build_detector_round(self.round_dir, self.plan_path)
        self.dispatch_path = self.round_dir / "_dispatch.json"
        self.verification_plan = self.base / "verification.json"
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
        self.anchor = self.base / "anchor.json"
        if bind_repeat:
            self._publish_ledger_and_rebuild_fresh_dispatch(self.base)
            control.freeze_anchor(
                self.dispatch_path,
                self.reachable,
                self.prompt,
                self.verification_plan,
                self.anchor,
                expected_root=self.root,
            )
            self.bind_dispatch_to_anchor()

    def _configure_detector(self, base: Path) -> None:
        detector_root = base / "detector-fixture"
        detector_root.mkdir()
        self.detector_path = (detector_root / "codex").resolve()
        self.detector_path.write_text(FAKE_DETECTOR)
        self.detector_path.chmod(0o755)
        self.detector_home = (detector_root / "auth-home").resolve()
        self.detector_codex_home = (detector_root / "codex-home").resolve()
        self.detector_home.mkdir()
        self.detector_codex_home.mkdir()
        (self.detector_codex_home / "auth.json").write_text(
            '{"fixture_auth":"nonproduction"}\n'
        )
        self.detector_contract = control.create_detector_execution_contract(
            self.detector_path,
            control.sha256_file(self.detector_path),
            control.DETECTOR_CODEX_VERSION,
            self.detector_home,
            self.detector_codex_home,
        )

    def _build_detector_round(
        self,
        round_dir: Path,
        matrix_path: Path,
        *,
        raw_mode: str = "fresh_sweep",
        mode: str = "fresh_sweep",
        qualification_eligible: bool = False,
        round_number: int = 900,
    ) -> dict[str, object]:
        """Build a real receipt graph with a deterministic nonproduction detector."""
        round_dir.mkdir(parents=True)
        common_path = round_dir / "_common.txt"
        common_path.write_text(self.prompt_text)
        contract_path = round_dir / "_detector-contract.json"
        contract_path.write_bytes(
            control.canonical_bytes(self.detector_contract) + b"\n"
        )
        schema_path = round_dir / "_detector-output.schema.json"
        schema_path.write_bytes(
            control.canonical_bytes(control.DETECTOR_OUTPUT_SCHEMA) + b"\n"
        )
        pre_snapshot = round_dir / "_source.pre.json"
        control.create_source_snapshot(self.root, pre_snapshot)
        run_plan_path = round_dir / "_run-plan.json"
        plan = control.create_detector_run_plan(
            self.root,
            matrix_path,
            pre_snapshot,
            common_path,
            round_dir,
            round_number,
            raw_mode,
            mode,
            run_plan_path,
            contract_path,
            frozen_matrix=True,
        )

        # macOS exposes TemporaryDirectory paths through /var -> /private/var.
        # The production contract deliberately requires the held lock's
        # canonical absolute path, so the fixture must exercise that same
        # representation rather than passing the symlink spelling.
        lock_dir = (round_dir.parent / ".run-round.lock").resolve()
        lock_owner = "detector:fixture"
        lock_token = "a" * 32
        lock_dir.mkdir()
        (lock_dir / "owner").write_text(f"{lock_owner}\n{lock_token}\n")
        try:
            calibration_path = round_dir / "_detector-calibration.json"
            calibration_evidence = round_dir / "_detector-calibration-evidence"
            control.run_detector_calibration(
                self.root,
                run_plan_path,
                control.sha256_file(run_plan_path),
                contract_path,
                control.sha256_file(contract_path),
                self.root / control.CANONICAL_DETECTOR_CANARY_PLAN_PATH,
                control.sha256_file(
                    self.root / control.CANONICAL_DETECTOR_CANARY_PLAN_PATH
                ),
                calibration_path,
                calibration_evidence,
                lock_dir,
                lock_owner,
                lock_token,
            )
            admission_path = round_dir / "_detector-admission.json"
            control.create_detector_admission(
                self.root,
                run_plan_path,
                control.sha256_file(run_plan_path),
                contract_path,
                control.sha256_file(contract_path),
                calibration_path,
                control.sha256_file(calibration_path),
                round_dir,
                admission_path,
                lock_dir,
                lock_owner,
                lock_token,
            )
            if mode != "repeat_sweep":
                review_contract_path = (
                    round_dir / control.BLUEPRINT_REVIEW_CONTRACT_NAME
                )
                review_contract = control.create_blueprint_review_execution_contract(
                    contract_path, control.sha256_file(contract_path)
                )
                review_contract_path.write_bytes(
                    control.canonical_bytes(review_contract) + b"\n"
                )
                control.run_blueprint_review(
                    self.root,
                    run_plan_path,
                    control.sha256_file(run_plan_path),
                    contract_path,
                    control.sha256_file(contract_path),
                    review_contract_path,
                    control.sha256_file(review_contract_path),
                    round_dir,
                    round_dir / control.BLUEPRINT_REVIEW_RECEIPT_NAME,
                    round_dir / control.BLUEPRINT_REVIEW_EVIDENCE_NAME,
                    lock_dir,
                    lock_owner,
                    lock_token,
                )
            for task in plan["tasks"]:
                control.run_detector_task(
                    self.root,
                    run_plan_path,
                    control.sha256_file(run_plan_path),
                    contract_path,
                    control.sha256_file(contract_path),
                    schema_path,
                    control.sha256_file(schema_path),
                    round_dir,
                    task["id"],
                    lock_dir,
                    lock_owner,
                    lock_token,
                )
            post_snapshot = round_dir / "_source.post.json"
            control.create_source_snapshot(self.root, post_snapshot)
            dispatch_path = round_dir / "_dispatch.json"
            dispatch = control.write_partition_dispatch(
                self.root,
                run_plan_path,
                pre_snapshot,
                post_snapshot,
                round_dir,
                dispatch_path,
                qualification_eligible=qualification_eligible,
                recovery=False,
                active_writers=0,
                retired_angles=[],
                lock_dir=lock_dir,
                lock_owner=lock_owner,
                lock_token=lock_token,
            )
        finally:
            owner_path = lock_dir / "owner"
            if owner_path.exists():
                owner_path.unlink()
            if lock_dir.exists():
                lock_dir.rmdir()
        return dispatch

    def _publish_ledger_and_rebuild_fresh_dispatch(self, base: Path) -> None:
        """Model the required bootstrap commit followed by a new fresh run."""
        control.bootstrap_ledger(
            self.dispatch_path,
            self.reachable,
            self.ledger_path,
            expected_root=self.root,
        )
        publish_bootstrap_ledger(self.root)

        self.plan_path = base / "post-bootstrap-bounded-plan.json"
        control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
            self.prompt,
            self.plan_path,
        )
        self.round_dir = base / "rounds" / "anchor-r900"
        self.dispatch = self._build_detector_round(self.round_dir, self.plan_path)
        self.dispatch_path = self.round_dir / "_dispatch.json"

    def rebind_dispatch_to_current_source(self) -> None:
        if self.anchor.exists():
            self.bind_dispatch_to_anchor()
            return
        self._round_generation += 1
        self.plan_path = self.base / f"rebound-plan-{self._round_generation}.json"
        control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
            self.prompt,
            self.plan_path,
        )
        self.round_dir = (
            self.base / "rounds" / f"fresh-rebind-r900-{self._round_generation}"
        )
        self.dispatch = self._build_detector_round(self.round_dir, self.plan_path)
        self.dispatch_path = self.round_dir / "_dispatch.json"

    def bind_dispatch_to_anchor(self) -> None:
        self._round_generation += 1
        self.round_dir = (
            self.base / "rounds" / f"repeat-r900-{self._round_generation}"
        )
        self.dispatch = self._build_detector_round(
            self.round_dir,
            self.anchor,
            raw_mode="repeat_sweep",
            mode="repeat_sweep",
            qualification_eligible=True,
        )
        self.dispatch_path = self.round_dir / "_dispatch.json"

    def refreeze_anchor(self) -> None:
        self._round_generation += 1
        self.plan_path = self.base / f"refreeze-plan-{self._round_generation}.json"
        control.create_partition_plan(
            self.root,
            self.reachable,
            "scripts/masterpiece/angles/manifest.json",
            self.self_review_ref,
            self.prompt,
            self.plan_path,
        )
        self.round_dir = (
            self.base / "rounds" / f"refreeze-r900-{self._round_generation}"
        )
        self.dispatch = self._build_detector_round(self.round_dir, self.plan_path)
        self.dispatch_path = self.round_dir / "_dispatch.json"
        self.anchor = self.base / f"anchor-refreeze-{self._round_generation}.json"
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
    def test_corpus_maintenance_previews_additions_and_deletions_without_qualifying_dirty_source(self) -> None:
        root = init_repo(self.base)
        reachable = root / control.CANONICAL_REACHABLE_PATH
        (root / "src/file-2.txt").unlink()
        (root / "src/new.ts").write_text("export const added = true;\n")
        before_index = git(root, "ls-files", "--stage")
        # A stale runtime inventory is not authorized by a filesystem deletion.
        with self.assertRaises(control.ContractError):
            control.update_corpus_contract(root)
        write_json(reachable, ["src/file-0.txt", "src/file-1.txt"])
        sealed = control.update_corpus_contract(root)
        preview, paths = control._corpus_source_paths(root, control.load_reachable(reachable), require_clean=False)
        self.assertTrue(preview["maintenance_preview"])
        self.assertIn("src/new.ts", paths)
        self.assertNotIn("src/file-2.txt", paths)
        self.assertEqual(sealed["source_inventory"]["count"], len(paths))
        self.assertEqual(git(root, "ls-files", "--stage"), before_index)
        with self.assertRaises(control.ContractError):
            control.validate_corpus_contract(root)

    def test_partition_rejects_unowned_runtime_input_before_detector_fanout(self) -> None:
        root = init_repo(self.base)
        angles = root / "scripts/masterpiece/angles"
        angles.mkdir()
        tasks = []
        for number in range(1, 11):
            (angles / f"c{number}.txt").write_text("review fixture\n")
            task = {"id": f"c{number}", "kind": "sweep", "brief": f"c{number}.txt"}
            if number == 10:
                task.update(kind="self_review", pinned_ref=git(root, "rev-parse", "HEAD"), assignment="pinned_diff")
            tasks.append(task)
        write_json(angles / "manifest.json", {
            "schema_version": 2, "corpus_contract": control.CANONICAL_CORPUS_CONTRACT_PATH,
            "tasks": tasks,
        })
        (root / "src/opaque.png").write_bytes(b"opaque fixture")
        reachable = root / control.CANONICAL_REACHABLE_PATH
        write_json(reachable, sorted([*control.load_reachable(reachable), "src/opaque.png"]))
        write_fixture_corpus_contract(root)
        git(root, "add", ".")
        git(root, "-c", "user.name=Control Test", "-c", "user.email=control@example.invalid", "commit", "-qm", "unowned runtime fixture")
        prompt = self.base / "common.txt"
        prompt.write_text("review fixture\n")
        output = self.base / "unowned-plan.json"
        with self.assertRaisesRegex(control.ContractError, "reachable source lacks semantic corpus ownership"):
            control.create_partition_plan(root, reachable, control.CANONICAL_ANGLES_MANIFEST_PATH,
                                          tasks[-1]["pinned_ref"], prompt, output)
        self.assertFalse(output.exists())

    def test_bootstrap_captured_generated_bytes_reconstruct_without_live_source(self) -> None:
        relative = "src/generated.g.dart"
        payload = b"const generated = true;\n" * 3000
        descriptors = control.corpus.split_utf8_segments(relative, payload)
        self.assertGreater(len(descriptors), 1)
        bundle = control.canonical_bytes({
            "schema_version": 2,
            "segments": [
                {**item, "encoding": "utf-8", "content": payload[item["start"]:item["end"]].decode()}
                for item in descriptors
            ],
        }) + b"\n"
        prompt = b"BEGIN_CONTENT_BUNDLE\n" + bundle + b"END_CONTENT_BUNDLE\n"
        prompts = self.base / "_prompts"
        prompts.mkdir()
        prompt_path = prompts / "c1.txt"
        prompt_path.write_bytes(prompt)
        task = {
            "id": "c1", "kind": "sweep", "assigned_files": descriptors,
            "prompt_sha256": control.sha256_bytes(prompt),
            "content_bundle": {
                "sha256": control.sha256_bytes(bundle), "bytes": len(bundle),
                "source_bytes": len(payload), "source_lines": len(payload.splitlines()),
                "file_count": len(descriptors), "encoding": "canonical-json-lf",
            },
        }
        dispatch = {"tasks": [task]}
        digests = {relative: control.sha256_bytes(payload)}
        self.assertEqual(
            control._bootstrap_captured_sources(dispatch, self.base, [relative], digests),
            {relative: payload},
        )
        self.assertFalse((self.base / relative).exists())
        prompt_path.write_bytes(prompt + b"changed")
        with self.assertRaisesRegex(control.ContractError, "caller pin is stale"):
            control._bootstrap_captured_sources(dispatch, self.base, [relative], digests)
        prompt_path.write_bytes(prompt)
        with self.assertRaisesRegex(control.ContractError, "source digest differs"):
            control._bootstrap_captured_sources(dispatch, self.base, [relative], {relative: "0" * 64})
        with self.assertRaisesRegex(control.ContractError, "coverage is incomplete"):
            control._bootstrap_captured_sources({"tasks": []}, self.base, [relative], digests)
        duplicate = copy.deepcopy(dispatch)
        duplicate["tasks"].append(copy.deepcopy(task))
        with self.assertRaisesRegex(control.ContractError, "source digest differs|segmentation differs"):
            control._bootstrap_captured_sources(duplicate, self.base, [relative], digests)

    def test_corpus_executable_sources_cannot_hide_behind_generated_or_secret_names(self) -> None:
        manifest = json.loads(Path(control.corpus.__file__).with_name("corpus-contract.json").read_text())
        manifest["historical_entries"] = []
        for path in (
            "src/generated.g.dart",
            "apps/flutter/lib/core/database/app_database.g.dart",
            "apps/portal/src/integrations/supabase/types.ts",
            "backend/src/auth/auth-hook-secret.guard.ts",
            "backend/src/auth/passkey-credential-inventory.helper.ts",
            "supabase/functions/store-integration-credentials/caller-auth.ts",
            "scripts/credential_checker.py",
        ):
            with self.subTest(path=path):
                payload = b"// independently reviewable source fixture\n"
                rows = control.corpus.classify_inventory(manifest, [path], lambda _: payload)
                self.assertEqual(rows[0]["primary_class"], "semantic")
                self.assertIn(rows[0]["semantic_lens"], control.corpus.SEMANTIC_ANGLES)
                self.assertEqual(rows[0]["sha256"], control.corpus.sha256_bytes(payload))
                self.assertNotIn("replay_control", rows[0])

    def test_corpus_source_filename_does_not_authorize_embedded_secret_disclosure(self) -> None:
        manifest = json.loads(Path(control.corpus.__file__).with_name("corpus-contract.json").read_text())
        manifest["historical_entries"] = []
        secrets = (
            b"-----BEGIN " + b"PRIVATE KEY-----",
            b"sk-proj-" + b"a" * 32,
            b"AKIA" + b"A" * 16,
            b"ghp_" + b"a" * 30,
        )
        for path in ("backend/src/auth/credential.ts", "src/generated.g.dart", "src/normal.ts"):
            for secret in secrets:
                with self.subTest(path=path, secret_kind=secrets.index(secret)):
                    with self.assertRaises(control.corpus.CorpusContractError) as caught:
                        control.corpus.classify_inventory(manifest, [path], lambda _: secret)
                    self.assertNotIn(secret.decode(), str(caught.exception))

    def test_corpus_sensitive_data_remains_opaque_even_with_a_source_suffix(self) -> None:
        manifest = json.loads(Path(control.corpus.__file__).with_name("corpus-contract.json").read_text())
        manifest["historical_entries"] = []
        for path in (".env.ts", "config/.env.dart", "config/credentials.json", "config/private.key"):
            with self.subTest(path=path):
                rows = control.corpus.classify_inventory(manifest, [path], lambda _: b"private fixture")
                self.assertEqual(rows[0]["primary_class"], "opaque")
                self.assertIsNone(rows[0]["semantic_lens"])
                self.assertIn("replay_control", rows[0])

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
            source = inspect.getsource(validator)
            self.assertTrue(
                "require_real_file(" in source or "RetainedFileCapture(" in source,
                f"{validator.__name__} does not reject linked top-level inputs",
            )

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
        with self.assertRaisesRegex(
            control.ContractError,
            "not a real regular file|cannot capture .* without following links",
        ):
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
        # Bind every publication call to its owning function. A scalar count
        # misses a removed safe call replaced by an unrelated unsafe call and
        # also counts definitions/comments as if they performed publication.
        actual_publishers: dict[str, list[str]] = {
            "atomic_json_new": [], "publish_directory_new": [], "os.replace": [],
        }

        class PublicationVisitor(ast.NodeVisitor):
            def __init__(self) -> None:
                self.owners: list[str] = []

            def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
                self.owners.append(node.name)
                self.generic_visit(node)
                self.owners.pop()

            def visit_Call(self, node: ast.Call) -> None:
                name = ast.unparse(node.func)
                if name in actual_publishers:
                    actual_publishers[name].append(".".join(self.owners))
                self.generic_visit(node)

        PublicationVisitor().visit(ast.parse(source))
        self.assertEqual(
            {name: sorted(owners) for name, owners in actual_publishers.items()},
            {
                "atomic_json_new": sorted([
                    "create_protocol_bundle_manifest", "launch_protocol_tool",
                    "create_source_snapshot", "import_fleet_candidates",
                    "reduce_lanes", "create_partition_plan",
                    "create_detector_run_plan", "_run_detector_calibration_legacy",
                    "run_detector_calibration", "create_detector_admission",
                    "_run_detector_task_legacy", "run_detector_task",
                    "write_partition_dispatch", "freeze_anchor",
                    "create_origin_correction", "create_candidate_inventory",
                    "create_superseding_candidate_inventory",
                    "write_reconciliation_transition", "write_qualification",
                    "main", "main", "main", "main",
                ]),
                "publish_directory_new": sorted([
                    "import_lane_drafts", "_run_detector_calibration_legacy",
                    "freeze_anchor", "write_reconciliation_transition",
                    "write_qualification",
                ]),
                "os.replace": ["atomic_bytes"],
            },
        )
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

    def test_publication_policy_rejects_same_count_relocated_call(self) -> None:
        source = Path(control.__file__).read_text()
        original = "def create_source_snapshot("
        self.assertEqual(source.count(original), 1)
        relocated = source.replace(original, "def unreviewed_snapshot_publisher(")
        self.assertEqual(
            source.count("atomic_json_new("), relocated.count("atomic_json_new(")
        )
        with mock.patch.object(Path, "read_text", return_value=relocated):
            with self.assertRaises(AssertionError):
                self.test_publication_source_policy_has_exact_control_separation()

    def test_historical_state_requires_recorded_regular_blob_not_live_state(self) -> None:
        root = init_repo(self.base)
        original_head = git(root, "rev-parse", "HEAD")
        state_path = root / "scripts/masterpiece/state.json"
        self.assertEqual(control._historical_canonical_state(root, original_head), {"round": 122})
        write_json(state_path, {"round": 123})
        publish_control_state(root, "later control state")
        write_json(state_path, {"round": 999})
        with self.assertRaises(control.ContractError):
            control.validate_canonical_state(root)
        self.assertEqual(control._historical_canonical_state(root, original_head), {"round": 122})

        state_path.unlink()
        state_path.symlink_to("../../proof.txt")
        publish_control_state(root, "hostile symlink state")
        with self.assertRaisesRegex(control.ContractError, "regular committed blob"):
            control._historical_canonical_state(root, git(root, "rev-parse", "HEAD"))
        state_path.unlink()
        state_path.write_text("[]\n")
        publish_control_state(root, "hostile non-object state")
        with self.assertRaisesRegex(control.ContractError, "historical state.*object"):
            control._historical_canonical_state(root, git(root, "rev-parse", "HEAD"))
        state_path.unlink()
        publish_control_state(root, "missing state")
        with self.assertRaisesRegex(control.ContractError, "regular committed blob"):
            control._historical_canonical_state(root, git(root, "rev-parse", "HEAD"))
        self.assertEqual(control._historical_canonical_state(root, original_head), {"round": 122})

    def setUp(self) -> None:
        self.base = Path(tempfile.mkdtemp(prefix="masterpiece-control-")).resolve()
        initialize(self.base)
        self.original_central_commands = control.MANDATORY_CENTRAL_COMMANDS
        self.original_artifact_paths = control.MANDATORY_ARTIFACT_PATHS
        control.MANDATORY_CENTRAL_COMMANDS = FIXTURE_CENTRAL_COMMANDS
        control.MANDATORY_ARTIFACT_PATHS = FIXTURE_ARTIFACT_PATHS

    def tearDown(self) -> None:
        control.MANDATORY_CENTRAL_COMMANDS = self.original_central_commands
        control.MANDATORY_ARTIFACT_PATHS = self.original_artifact_paths
        shutil.rmtree(self.base)

    def test_partition_matrix_fingerprint_preserves_canonical_numeric_task_order(
        self,
    ) -> None:
        tasks = [
            {
                "id": f"c{number}",
                "angle_id": f"c{number}",
                "shard": 1,
                "angle_scope_sha256": f"{number:064x}",
                "kind": "self_review" if number == 10 else "sweep",
                "pinned_ref": "a" * 40 if number == 10 else None,
                "brief_path": f"c{number}.txt",
                "brief_sha256": f"{number + 10:064x}",
                "semantic_prompt_sha256": f"{number + 20:064x}",
                "assigned_files": [{"unit_id": f"unit-{number}"}],
            }
            for number in range(1, 11)
        ]
        dispatch = {
            "mode": "fresh_sweep",
            "matrix_contract": {"fixture": True},
            "tasks": tasks,
        }
        descriptors = [
            {
                key: task[key]
                for key in (
                    "id",
                    "angle_id",
                    "shard",
                    "angle_scope_sha256",
                    "kind",
                    "pinned_ref",
                    "brief_path",
                    "brief_sha256",
                    "semantic_prompt_sha256",
                    "assigned_files",
                )
            }
            for task in tasks
        ]
        expected = control.sha256_value(
            {
                "mode": dispatch["mode"],
                "matrix_contract": dispatch["matrix_contract"],
                "tasks": descriptors,
            }
        )
        lexical = control.sha256_value(
            {
                "mode": dispatch["mode"],
                "matrix_contract": dispatch["matrix_contract"],
                "tasks": sorted(descriptors, key=lambda task: task["id"]),
            }
        )
        self.assertNotEqual(lexical, expected)
        self.assertEqual(control._partition_matrix_fingerprint(dispatch), expected)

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
            reconciliation,
            fixture.root,
            correction_path,
            reconciliation_sha256=control.sha256_file(reconciliation),
        )
        replayed = control._validate_v2_at_historical_origin(
            reconciliation,
            fixture.root,
            correction_path,
            reconciliation_sha256=control.sha256_file(reconciliation),
            origin_correction_sha256=control.sha256_file(correction_path),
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
                correction_path,
                reconciliation,
                fixture.root,
                correction_sha256=control.sha256_file(correction_path),
                reconciliation_sha256=control.sha256_file(reconciliation),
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

    def test_roll_forward_requires_independent_well_formed_input_pins_before_commands(self) -> None:
        cases = {
            "missing reconciliation": {"reconciliation_sha256": None},
            "malformed findings": {"finding_inventory_sha256": "F" * 64},
            "stale verification plan": {"verification_plan_sha256": "0" * 64},
            "missing protocol manifest": {
                "protocol_bundle_manifest_sha256": None
            },
        }
        for name, overrides in cases.items():
            with self.subTest(name=name):
                case = self.base / name.replace(" ", "-")
                case.mkdir()
                fixture = TransitionFixture(case)
                with mock.patch.object(control.subprocess, "run") as runner:
                    with self.assertRaisesRegex(
                        control.ContractError, "caller pin|lowercase SHA-256|stale"
                    ):
                        fixture.roll_forward(**overrides)
                    runner.assert_not_called()
                self.assertFalse(fixture.evidence_dir.exists())
                self.assertFalse(fixture.wrapper.exists())

    def test_roll_forward_requires_origin_correction_path_and_pin_as_a_pair(self) -> None:
        fixture = TransitionFixture(self.base)
        correction = self.base / "unused-correction.json"
        correction.write_text("{}\n")
        for overrides in (
            {"origin_correction_path": correction},
            {"origin_correction_sha256": control.sha256_file(correction)},
        ):
            with self.subTest(overrides=sorted(overrides)):
                with mock.patch.object(control.subprocess, "run") as runner:
                    with self.assertRaisesRegex(control.ContractError, "supplied together"):
                        fixture.roll_forward(**overrides)
                    runner.assert_not_called()
                self.assertFalse(fixture.evidence_dir.exists())
                self.assertFalse(fixture.wrapper.exists())

    def test_roll_forward_rejects_manifest_and_member_mutation_before_commands(self) -> None:
        stale_manifest_case = self.base / "stale-manifest"
        stale_manifest_case.mkdir()
        stale_manifest = TransitionFixture(stale_manifest_case)
        stale_manifest.protocol_manifest.write_bytes(
            stale_manifest.protocol_manifest.read_bytes() + b" "
        )
        member_case = self.base / "stale-member"
        member_case.mkdir()
        stale_member = TransitionFixture(member_case)
        member = stale_member.protocol_dir / "reseal_builder.py"
        member.write_bytes(member.read_bytes() + b"# changed\n")
        identical_case = self.base / "identical-member-inode"
        identical_case.mkdir()
        identical = TransitionFixture(identical_case)
        member = identical.protocol_dir / "dispatch_reinspection.py"
        original = identical.protocol_dir / "dispatch.original"
        replacement = identical.protocol_dir / "dispatch.replacement"
        replacement.write_bytes(member.read_bytes())
        member.rename(original)
        replacement.rename(member)
        for fixture in (stale_manifest, stale_member, identical):
            with self.subTest(case=fixture.protocol_dir.parent.name):
                with mock.patch.object(control.subprocess, "run") as runner:
                    with self.assertRaises(control.ContractError):
                        fixture.roll_forward()
                    runner.assert_not_called()
                self.assertFalse(fixture.evidence_dir.exists())
                self.assertFalse(fixture.wrapper.exists())

    def test_roll_forward_consumes_captured_bytes_and_rejects_a_b_replacement(self) -> None:
        fixture = TransitionFixture(self.base)
        parked = self.base / "findings-a.json"
        replacement = self.base / "findings-b.json"
        replacement.write_bytes(fixture.findings.read_bytes())
        original_validator = control.validate_transition_finding_inventory
        replaced = False

        def replace_path(
            value: object,
            changed_paths: set[str],
            *,
            expected_protocol_bundle: dict[str, str] | None = None,
        ) -> object:
            nonlocal replaced
            self.assertIsNotNone(expected_protocol_bundle)
            if not replaced:
                fixture.findings.rename(parked)
                replacement.rename(fixture.findings)
                replaced = True
            return original_validator(
                value, changed_paths,
                expected_protocol_bundle=expected_protocol_bundle,
            )

        with mock.patch.object(
            control,
            "validate_transition_finding_inventory",
            side_effect=replace_path,
        ):
            with self.assertRaisesRegex(
                control.ContractError,
                "changed after admission|content or identity binding is stale",
            ):
                fixture.roll_forward()
        self.assertFalse(fixture.evidence_dir.exists())
        self.assertFalse(fixture.wrapper.exists())

    def test_roll_forward_rejects_a_b_a_path_restoration(self) -> None:
        fixture = TransitionFixture(self.base)
        parked = self.base / "plan-a.json"
        replacement = self.base / "plan-b.json"
        replacement.write_bytes(fixture.plan.read_bytes())
        original_validator = control.validate_verification_plan

        def replace_then_restore(
            value: object, *, expected_protocol_bundle: dict[str, str] | None = None
        ) -> object:
            self.assertIsNotNone(expected_protocol_bundle)
            fixture.plan.rename(parked)
            replacement.rename(fixture.plan)
            fixture.plan.rename(replacement)
            parked.rename(fixture.plan)
            return original_validator(
                value, expected_protocol_bundle=expected_protocol_bundle,
            )

        with mock.patch.object(
            control, "validate_verification_plan", side_effect=replace_then_restore
        ):
            with self.assertRaisesRegex(
                control.ContractError,
                "parent changed|content or identity binding is stale",
            ):
                fixture.roll_forward()
        self.assertFalse(fixture.evidence_dir.exists())
        self.assertFalse(fixture.wrapper.exists())

    def test_pinned_transition_json_rejects_non_finite_numbers_before_commands(self) -> None:
        fixture = TransitionFixture(self.base)
        fixture.findings.write_text('{"schema_version":NaN}\n')
        with mock.patch.object(control.subprocess, "run") as runner:
            with self.assertRaisesRegex(control.ContractError, "non-finite JSON"):
                fixture.roll_forward(
                    finding_inventory_sha256=control.sha256_file(fixture.findings)
                )
            runner.assert_not_called()
        self.assertFalse(fixture.evidence_dir.exists())
        self.assertFalse(fixture.wrapper.exists())

    def test_new_roll_forward_versions_bind_the_reviewed_protocol_bundle(self) -> None:
        fixture = TransitionFixture(self.base)
        wrapper = fixture.roll_forward()
        self.assertEqual(wrapper["schema_version"], 3)
        self.assertEqual(wrapper["protocol_bundle"]["bundle_id"], json.loads(
            fixture.protocol_manifest.read_text()
        )["bundle_id"])
        transition = wrapper["transitions"][0]
        self.assertEqual(transition["schema_version"], 2)
        self.assertEqual(transition["protocol_bundle"], wrapper["protocol_bundle"])
        self.assertEqual(
            transition["transition_id"],
            control.sha256_value(control._transition_identity_payload(transition)),
        )
        expected_protocol = wrapper["protocol_bundle"]
        forged_findings = json.loads(fixture.findings.read_text())
        forged_findings["protocol_bundle"] = {
            **expected_protocol,
            "bundle_id": "0" * 64,
        }
        with self.assertRaisesRegex(control.ContractError, "exact protocol bundle"):
            control.validate_transition_finding_inventory(
                forged_findings,
                {"src/file-1.txt"},
                expected_protocol_bundle=expected_protocol,
            )
        forged_plan = json.loads(fixture.plan.read_text())
        forged_plan["protocol_bundle"] = {
            **expected_protocol,
            "bundle_id": "0" * 64,
        }
        with self.assertRaisesRegex(control.ContractError, "exact protocol bundle"):
            control.validate_verification_plan(
                forged_plan, expected_protocol_bundle=expected_protocol
            )

    def test_protocol_manifest_binds_exact_members_runtime_and_repository_anchor(self) -> None:
        fixture = TransitionFixture(self.base)
        value = control.validate_protocol_bundle_manifest(
            fixture.protocol_manifest, fixture.protocol_manifest_sha256
        )
        self.assertEqual(
            [item["relative_path"] for item in value["files"]],
            list(control.PROTOCOL_BUNDLE_MEMBER_NAMES),
        )
        anchor = value["bootstrap"]["repository_anchor"]
        self.assertEqual(anchor["root"], str(fixture.root))
        self.assertEqual(anchor["head"], fixture.repair_head)
        self.assertEqual(
            anchor["fingerprint"],
            control.lane_source_at_commit(fixture.root, fixture.repair_head)[
                "fingerprint"
            ],
        )
        fake_python = self.base / "fake-python"
        fake_python.write_bytes(Path(sys.executable).resolve().read_bytes())
        with mock.patch.object(control.sys, "executable", str(fake_python)):
            with self.assertRaisesRegex(control.ContractError, "stale"):
                control.validate_protocol_bundle_manifest(
                    fixture.protocol_manifest, fixture.protocol_manifest_sha256
                )

    def test_retained_tree_rejects_same_byte_inode_substitution(self) -> None:
        tree = self.base / "tree"
        tree.mkdir()
        target = tree / "result.json"
        target.write_text('{"complete":true}\n')
        capture = control.RetainedTreeCapture(tree, "hostile tree")
        replacement = self.base / "same-bytes.json"
        replacement.write_bytes(target.read_bytes())
        target.rename(self.base / "original.json")
        replacement.rename(target)
        with self.assertRaisesRegex(control.ContractError, "changed|path"):
            capture.assert_unchanged()
        capture.close()

    def test_retained_capture_handles_fixed_darwin_tmp_alias_without_following_leaf(self) -> None:
        target = self.base / "alias-input.json"
        target.write_text('{"ok":true}\n')
        literal = target
        if sys.platform == "darwin" and str(target).startswith("/private/var/"):
            literal = Path(str(target).replace("/private/var/", "/var/", 1))
        with control.RetainedFileCapture(
            literal, "Darwin alias input", control.sha256_file(target)
        ) as capture:
            self.assertEqual(capture.path, literal)
            capture.assert_unchanged()

    def test_retained_file_capture_allows_lawful_sibling_publication(self) -> None:
        directory = self.base / "parallel-round"
        directory.mkdir()
        target = directory / "c1.output.json"
        target.write_text('{"complete":true}\n')
        sibling = directory / "c2.output.json"
        original_reader = control._read_complete_descriptor
        published = False

        def read_then_publish(descriptor: int) -> bytes:
            nonlocal published
            payload = original_reader(descriptor)
            if not published:
                sibling.write_text('{"complete":true}\n')
                published = True
            return payload

        with mock.patch.object(
            control, "_read_complete_descriptor", side_effect=read_then_publish
        ):
            with control.RetainedFileCapture(
                target, "parallel task result"
            ) as capture:
                self.assertEqual(capture.bytes, b'{"complete":true}\n')
                capture.assert_unchanged(allow_parent_metadata_changes=True)

    def test_protocol_descriptor_loader_does_not_execute_unmanifested_sibling(self) -> None:
        fixture = TransitionFixture(self.base)
        marker = self.base / "sibling-executed"
        (fixture.protocol_dir / "argparse.py").write_text(
            f"from pathlib import Path\nPath({str(marker)!r}).write_text('bad')\n"
        )
        source_findings = self.base / "second-findings.json"
        source_plan = self.base / "second-plan.json"
        source_findings.write_bytes(fixture.findings.read_bytes())
        source_plan.write_bytes(fixture.plan.read_bytes())
        output_dir = self.base / "sibling-output"
        receipt = self.base / "sibling-launch.json"
        finding_sha = control.sha256_file(source_findings)
        plan_sha = control.sha256_file(source_plan)
        legacy_builder = self.base / "protocol-inputs" / "legacy-builder.js"
        inventory_sha = control.sha256_file(fixture.candidate_inventory)
        legacy_sha = control.sha256_file(legacy_builder)
        reconciliation_sha = control.sha256_file(fixture.reconciliation)
        arguments = [
            "build-roll-forward-inputs",
            "--root", str(fixture.root),
            "--evidence-root", str(fixture.protocol_evidence_root),
            "--inventory", str(fixture.candidate_inventory),
            "--inventory-sha256", inventory_sha,
            "--legacy-builder", str(legacy_builder),
            "--legacy-builder-sha256", legacy_sha,
            "--origin", fixture.origin_head,
            "--head", fixture.repair_head,
            "--expected-candidates", "1",
            "--final-ledger-set", str(source_findings),
            "--final-ledger-set-sha256", finding_sha,
            "--reconciliation", str(fixture.reconciliation),
            "--reconciliation-sha256", reconciliation_sha,
            "--verification-plan-template", str(source_plan),
            "--verification-plan-template-sha256", plan_sha,
            "--output-dir", str(output_dir),
        ]
        fixture_control = fixture.root / "scripts/masterpiece/control_plane.py"
        with mock.patch.object(control, "__file__", str(fixture_control)):
            control.launch_protocol_tool(
                fixture.root,
                fixture.protocol_manifest,
                fixture.protocol_manifest_sha256,
                "reseal_builder.py",
                arguments,
                receipt,
                input_file_bindings=[
                    f"{fixture.candidate_inventory}={inventory_sha}",
                    f"{legacy_builder}={legacy_sha}",
                    f"{source_findings}={finding_sha}",
                    f"{fixture.reconciliation}={reconciliation_sha}",
                    f"{source_plan}={plan_sha}",
                ],
                new_output_trees=[output_dir],
            )
        self.assertFalse(marker.exists())
        control.validate_protocol_launch_receipt(
            receipt, control.sha256_file(receipt), fixture.root
        )

    def test_protocol_receipt_replays_exact_tool_argv_inputs_and_outputs(self) -> None:
        fixture = TransitionFixture(self.base)
        original = json.loads(fixture.protocol_launch_receipt.read_text())
        manifest = json.loads(fixture.protocol_manifest.read_text())

        def reseal(value: dict[str, object]) -> None:
            execution = value["execution"]
            argv = execution["argv"]
            exec_argv = execution["exec_argv"]
            exec_argv[7] = argv[4]
            exec_argv[10:] = argv[5:]
            execution["argv_sha256"] = control.sha256_value(argv)
            execution["exec_argv_sha256"] = control.sha256_value(exec_argv)
            helper = value["helper"]
            context = {
                "nonce": execution["nonce"],
                "root": value["source"]["root"],
                "source_head": value["source"]["head"],
                "source_fingerprint": value["source"]["fingerprint"],
                "control_plane_sha256": value["source"]["control_plane"]["sha256"],
                "protocol_bundle": value["protocol_bundle"],
                "tool": value["tool"]["relative_path"],
                "helper": (
                    {
                        "relative_path": helper["relative_path"],
                        "sha256": helper["sha256"],
                    }
                    if helper is not None
                    else None
                ),
                "argv": argv,
                "inputs": [
                    *[
                        {"path": item["path"], "sha256": item["sha256"]}
                        for item in value["inputs"]["files"]
                    ],
                    *value["inputs"]["trees"],
                    *value["inputs"]["resumable_before"],
                ],
            }
            execution["context_sha256"] = control.sha256_value(context)
            execution["environment"] = control._closed_protocol_environment(
                execution["context_sha256"]
            )
            execution["environment_sha256"] = control.sha256_value(
                execution["environment"]
            )
            value["receipt_id"] = control.sha256_value(
                {key: item for key, item in value.items() if key != "receipt_id"}
            )

        def swap_tool(value: dict[str, object]) -> None:
            dispatch = next(
                item
                for item in manifest["files"]
                if item["relative_path"] == "dispatch_reinspection.py"
            )
            helper = next(
                item
                for item in manifest["files"]
                if item["relative_path"] == "reseal_builder.py"
            )
            value["tool"] = {
                "relative_path": dispatch["relative_path"],
                "sha256": dispatch["sha256"],
                "identity": dispatch["identity"],
            }
            value["helper"] = {
                "relative_path": helper["relative_path"],
                "sha256": helper["sha256"],
                "identity": helper["identity"],
            }
            value["execution"]["argv"][4] = str(
                fixture.protocol_dir / "dispatch_reinspection.py"
            )
            value["execution"]["exec_argv"][8] = "999"
            value["execution"]["exec_argv"][9] = str(
                fixture.protocol_dir / "reseal_builder.py"
            )

        arbitrary = self.base / "never-launched-terminal.json"
        arbitrary.write_text('{"complete":true}\n')
        with control.RetainedFileCapture(arbitrary, "fabricated terminal") as captured:
            fabricated_output = {
                "type": "file",
                **captured.binding,
                "identity": control._captured_file_identity(captured),
            }

        mutations = {
            "tool substitution": swap_tool,
            "subcommand substitution": lambda value: value["execution"]["argv"].__setitem__(
                5, "snapshot"
            ),
            "input pin under wrong option": lambda value: value["execution"]["argv"].__setitem__(
                value["execution"]["argv"].index("--final-ledger-set-sha256") + 1,
                value["execution"]["argv"][
                    value["execution"]["argv"].index("--reconciliation-sha256") + 1
                ],
            ),
            "output path substitution": lambda value: value["execution"]["argv"].__setitem__(
                value["execution"]["argv"].index("--output-dir") + 1,
                str(self.base / "not-the-launched-output"),
            ),
            "fabricated terminal output": lambda value: value["outputs"].append(
                fabricated_output
            ),
        }
        for index, (label, mutate) in enumerate(mutations.items()):
            with self.subTest(label=label):
                forged = copy.deepcopy(original)
                mutate(forged)
                reseal(forged)
                path = self.base / f"forged-launch-{index}.json"
                write_json(path, forged)
                with self.assertRaisesRegex(
                    control.ContractError,
                    "exact|must occur|dispatcher|bindings",
                ):
                    control.validate_protocol_launch_receipt(
                        path, control.sha256_file(path), fixture.root
                    )

    def test_protocol_launcher_supports_outputless_validator_commands(self) -> None:
        fixture = TransitionFixture(self.base)
        legacy_builder = self.base / "protocol-inputs" / "legacy-builder.js"
        inventory_sha = control.sha256_file(fixture.candidate_inventory)
        legacy_sha = control.sha256_file(legacy_builder)
        receipt = self.base / "inspect-launch-receipt.json"
        arguments = [
            "inspect",
            "--root", str(fixture.root),
            "--evidence-root", str(fixture.protocol_evidence_root),
            "--inventory", str(fixture.candidate_inventory),
            "--inventory-sha256", inventory_sha,
            "--legacy-builder", str(legacy_builder),
            "--legacy-builder-sha256", legacy_sha,
            "--origin", fixture.origin_head,
            "--head", fixture.repair_head,
            "--expected-candidates", "1",
        ]
        fixture_control = fixture.root / "scripts/masterpiece/control_plane.py"
        with mock.patch.object(control, "__file__", str(fixture_control)):
            launched = control.launch_protocol_tool(
                fixture.root,
                fixture.protocol_manifest,
                fixture.protocol_manifest_sha256,
                "reseal_builder.py",
                arguments,
                receipt,
                input_file_bindings=[
                    f"{fixture.candidate_inventory}={inventory_sha}",
                    f"{legacy_builder}={legacy_sha}",
                ],
            )
        self.assertEqual(launched["outputs"], [])
        control.validate_protocol_launch_receipt(
            receipt, control.sha256_file(receipt), fixture.root
        )

    def test_dispatcher_uses_retained_helper_and_rejects_helper_path_race(self) -> None:
        fixture = TransitionFixture(self.base)
        legacy_builder = self.base / "protocol-inputs" / "legacy-builder.js"
        discovery_index = self.base / "discovery-index.json"
        discovery_index.write_text('{"complete":true}\n')
        results_dir = self.base / "dispatch-results"
        attempts_dir = self.base / "dispatch-attempts"
        results_dir.mkdir()
        attempts_dir.mkdir()
        with control.RetainedTreeCapture(results_dir, "results") as captured:
            results_sha = captured.sha256
        with control.RetainedTreeCapture(attempts_dir, "attempts") as captured:
            attempts_sha = captured.sha256
        codex = Path(sys.executable).resolve()
        inventory_sha = control.sha256_file(fixture.candidate_inventory)
        legacy_sha = control.sha256_file(legacy_builder)
        discovery_sha = control.sha256_file(discovery_index)
        codex_sha = control.sha256_file(codex)
        result_manifest = self.base / "dispatch-result-set.json"
        receipt = self.base / "dispatch-launch-receipt.json"
        arguments = [
            "--root", str(fixture.root),
            "--evidence-root", str(fixture.protocol_evidence_root),
            "--inventory", str(fixture.candidate_inventory),
            "--inventory-sha256", inventory_sha,
            "--legacy-builder", str(legacy_builder),
            "--legacy-builder-sha256", legacy_sha,
            "--origin", fixture.origin_head,
            "--head", fixture.repair_head,
            "--expected-candidates", "1",
            "--discovery-index", str(discovery_index),
            "--discovery-index-sha256", discovery_sha,
            "--results-dir", str(results_dir),
            "--results-tree-sha256", results_sha,
            "--attempts-dir", str(attempts_dir),
            "--attempts-tree-sha256", attempts_sha,
            "--result-set-manifest-output", str(result_manifest),
            "--codex-executable", str(codex),
            "--codex-executable-sha256", codex_sha,
            "--codex-version", "fixture-codex-1",
            "--model", "fixture-model",
            "--max-parallel", "4",
            "--timeout-seconds", "1800",
        ]
        fixture_control = fixture.root / "scripts/masterpiece/control_plane.py"
        with mock.patch.object(control, "__file__", str(fixture_control)):
            with self.assertRaisesRegex(
                control.ContractError, "changed after admission|path changed"
            ):
                control.launch_protocol_tool(
                    fixture.root,
                    fixture.protocol_manifest,
                    fixture.protocol_manifest_sha256,
                    "dispatch_reinspection.py",
                    arguments,
                    receipt,
                    input_file_bindings=[
                        f"{fixture.candidate_inventory}={inventory_sha}",
                        f"{legacy_builder}={legacy_sha}",
                        f"{discovery_index}={discovery_sha}",
                        f"{codex}={codex_sha}",
                    ],
                    new_output_files=[result_manifest],
                    resumable_output_trees=[
                        f"{results_dir}={results_sha}",
                        f"{attempts_dir}={attempts_sha}",
                    ],
                )
        self.assertFalse((fixture.protocol_dir / "malicious-helper-executed").exists())
        self.assertFalse(receipt.exists())

    def test_nested_transition_evidence_rejects_same_byte_path_substitution(self) -> None:
        fixture = TransitionFixture(self.base)
        wrapper = fixture.roll_forward()
        relative = wrapper["transitions"][0]["finding_inventory"]["path"]
        target = fixture.evidence_dir / relative
        original_reader = control._captured_tree_file
        replaced = False

        def replace_after_capture(*args: object, **kwargs: object) -> object:
            nonlocal replaced
            result = original_reader(*args, **kwargs)
            if not replaced and args[2] == "transition finding inventory":
                replacement = self.base / "same-byte-nested-evidence.json"
                replacement.write_bytes(target.read_bytes())
                target.rename(self.base / "retained-original-evidence.json")
                replacement.rename(target)
                replaced = True
            return result

        with mock.patch.object(
            control, "_captured_tree_file", side_effect=replace_after_capture
        ):
            with self.assertRaisesRegex(
                control.ContractError, "changed after admission|path changed"
            ):
                control.validate_reconciliation(fixture.wrapper, fixture.root)

    def test_retained_tree_rejects_symlink_members(self) -> None:
        tree = self.base / "symlink-tree"
        tree.mkdir()
        target = self.base / "outside.json"
        target.write_text('{"outside":true}\n')
        (tree / "linked.json").symlink_to(target)
        with self.assertRaisesRegex(control.ContractError, "linked|special"):
            control.RetainedTreeCapture(tree, "hostile tree")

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
        with self.assertRaisesRegex(control.ContractError, "missing|absent"):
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

    def test_late_ledger_supersedes_and_preserves_the_exact_legacy_inventory(self) -> None:
        root = init_repo(self.base)
        evidence_root = self.base / "r124-evidence-20260824"
        evidence_root.mkdir()
        r123 = evidence_root / "r123-candidates.json"
        write_json(
            r123,
            {
                "schema_version": 1,
                "candidates": [
                    {
                        "candidate_id": f"legacy:{index:06d}",
                        "finding": {
                            "file": "src/file-0.txt",
                            "line": 1,
                            "severity": "HIGH",
                            "mechanism": f"legacy candidate {index}",
                            "trigger": "superseding inventory replay",
                        },
                    }
                    for index in range(1, control.LEGACY_CANDIDATE_COUNT + 1)
                ],
            },
        )
        recovery = evidence_root / "clause-recovery.json"
        write_json(
            recovery,
            {
                "schema_version": 1,
                "clauses": [
                    {"clause": "INV-VERIFY-044", "sweep": {"candidates": []}}
                ],
            },
        )
        base_inventory = evidence_root / "legacy-candidate-inventory.json"
        base = control.create_candidate_inventory(r123, recovery, base_inventory)
        self.assertEqual(len(base["candidates"]), control.LEGACY_CANDIDATE_COUNT)

        head = git(root, "rev-parse", "HEAD")
        source = control.lane_source_at_commit(root, head)
        tree = git(root, "rev-parse", f"{head}^{{tree}}")
        proof_files: list[Path] = []
        late_clauses = ("INV-SEC-020", "INV-VERIFY-050", "INV-VERIFY-051")
        for number in range(len(late_clauses) * 2):
            proof = evidence_root / f"late-proof-{number + 1}.log"
            proof.write_text(f"proof {number + 1}\n")
            proof_files.append(proof)

        findings = []
        for index, clause in enumerate(late_clauses, 1):
            source_path = f"src/file-{index - 1}.txt"
            source_sha = control.sha256_bytes(
                subprocess.run(
                    ["git", "show", f"{head}:{source_path}"],
                    cwd=root,
                    check=True,
                    stdout=subprocess.PIPE,
                ).stdout
            )
            finding = {
                "clause": clause,
                "title": f"Late finding {index}",
                "severity": "HIGH",
                "requirement": "the settled invariant must remain enforced",
                "trigger": "replay the append-only late-finding ledger",
                "wrong_outcome": "the late finding disappears from the next inventory",
                "changed_paths": [{"path": source_path, "sha256": source_sha}],
                "evidence": [
                    {
                        "id": f"late-evidence-{index}",
                        "kind": "SOURCE",
                        "source_path": source_path,
                        "source_sha256": source_sha,
                        "locator": "line 1",
                        "claim": "the committed source demonstrates the finding",
                    }
                ],
                "proofs": [
                    {
                        "id": f"late-red-{index}",
                        "role": "MUTATION_RED",
                        "command": {"cwd": ".", "argv": ["false"]},
                        "exit_code": 1,
                        "artifact": {
                            "path": str(proof_files[(index - 1) * 2]),
                            "sha256": control.sha256_file(
                                proof_files[(index - 1) * 2]
                            ),
                        },
                    },
                    {
                        "id": f"late-green-{index}",
                        "role": "RESTORE_GREEN",
                        "command": {"cwd": ".", "argv": ["true"]},
                        "exit_code": 0,
                        "artifact": {
                            "path": str(proof_files[(index - 1) * 2 + 1]),
                            "sha256": control.sha256_file(
                                proof_files[(index - 1) * 2 + 1]
                            ),
                        },
                    },
                ],
            }
            findings.append(
                {
                    "source_candidate_id": f"late-finding:{index:06d}",
                    "finding": finding,
                    "finding_sha256": control.sha256_value(finding),
                }
            )
        base_binding = {
            "path": str(base_inventory),
            "sha256": control.sha256_file(base_inventory),
            "inventory_id": base["inventory_id"],
            "candidate_count": len(base["candidates"]),
            "candidates_sha256": base["candidates_sha256"],
        }
        late = {
            "schema_version": control.LATE_FINDING_LEDGER_VERSION,
            "kind": control.LATE_FINDING_LEDGER_KIND,
            "complete": True,
            "source": {
                "root": str(root),
                "head": head,
                "tree": tree,
                "fingerprint": source["fingerprint"],
            },
            "base_inventory": base_binding,
            "expected_findings": len(findings),
            "findings": findings,
            "findings_sha256": control.sha256_value(findings),
            "ledger_id": None,
        }
        late["ledger_id"] = control.sha256_value(
            {key: item for key, item in late.items() if key != "ledger_id"}
        )
        late_path = evidence_root / control.LATE_FINDING_LEDGER_FILENAME
        control.atomic_json_new(late_path, late)
        control.validate_late_finding_ledger(
            late_path, control.sha256_file(late_path), root
        )

        superseding_path = (
            evidence_root / control.SUPERSEDING_CANDIDATE_INVENTORY_FILENAME
        )
        superseding = control.create_superseding_candidate_inventory(
            root,
            base_inventory,
            late_path,
            superseding_path,
            base_inventory_sha256=control.sha256_file(base_inventory),
            late_ledger_sha256=control.sha256_file(late_path),
            expected_candidates=control.LEGACY_CANDIDATE_COUNT + len(findings),
        )
        self.assertEqual(
            superseding["candidates"][: control.LEGACY_CANDIDATE_COUNT],
            base["candidates"],
        )
        self.assertEqual(
            [item["id"] for item in superseding["candidates"][-len(findings):]],
            [
                f"late-{index:06d}-{row['finding_sha256'][:12]}"
                for index, row in enumerate(findings, 1)
            ],
        )
        validated = control.validate_candidate_inventory(superseding_path)
        self.assertEqual(validated, superseding)

        forged_dir = evidence_root / "forged"
        forged_dir.mkdir()
        forged_path = forged_dir / control.SUPERSEDING_CANDIDATE_INVENTORY_FILENAME
        forged = copy.deepcopy(superseding)
        forged["candidates"][-2:] = reversed(forged["candidates"][-2:])
        forged["candidates_sha256"] = control.sha256_value(forged["candidates"])
        forged["inventory_id"] = control.sha256_value(
            {key: item for key, item in forged.items() if key != "inventory_id"}
        )
        control.atomic_json_new(forged_path, forged)
        with self.assertRaisesRegex(control.ContractError, "reordered|stale"):
            control.validate_candidate_inventory(forged_path)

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

    def test_roll_forward_survives_shared_temp_dir_churn(self) -> None:
        """RetainedTreeCapture records the staging root's parent identity
        (mtime/ctime/nlink...) and _validate_reconciliation_transition
        re-asserts it strictly after reading the tree. Another process
        creating/removing an entry in the shared temp dir inside that window
        must not trip it. The churn is injected deterministically into a call
        made between the capture and the assertion; it only fails if the
        staging root's parent is the shared temp dir."""
        fixture = TransitionFixture(self.base)
        real_captured_tree_file = control._captured_tree_file
        shared = Path(tempfile.gettempdir())
        churned: list[int] = []

        def churn_then_read(*args: Any, **kwargs: Any) -> Any:
            # Exclusive allocation: never truncate, follow or race a name another process owns.
            handle, name = tempfile.mkstemp(prefix="foreign-process-", suffix=".tmp", dir=shared)
            os.write(handle, b"other process\n")
            os.close(handle)
            os.unlink(name)
            churned.append(1)
            return real_captured_tree_file(*args, **kwargs)

        with mock.patch.object(control, "_captured_tree_file", churn_then_read):
            wrapper = fixture.roll_forward()

        self.assertTrue(churned)
        self.assertEqual(wrapper["kind"], "RECONCILIATION_ROLL_FORWARD")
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
            control.ContractError,
            "not been published|differs between HEAD|caller pin is stale",
        ):
            control.validate_audit_ledger_bootstrap(
                ledger, expected_root=fixture.root
            )

    def test_nonzero_complete_partition_cannot_bootstrap_digest_ledger(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        # Exercise the finding-count boundary with genuine process receipts,
        # not a substituted artifact rejected first by source binding.
        fixture.prompt_text += "FIXTURE_NONZERO_PRODUCTION\n"
        fixture.prompt.write_text(fixture.prompt_text)
        fixture.rebind_dispatch_to_current_source()

        validated = control.validate_partition_dispatch(
            fixture.dispatch_path,
            fixture.reachable,
            expected_root=fixture.root,
        )
        self.assertEqual(validated["dispatch"]["outcome"], "COMPLETE")
        self.assertGreater(validated["finding_count"], 0)
        original = fixture.ledger_path.read_bytes()
        with self.assertRaisesRegex(control.ContractError, "exactly zero findings"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )
        self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_detector_result_rejects_noncanonical_finding_arrays(self) -> None:
        valid = {
            "angle": "c1",
            "execution": {"nonce": "a" * 32, "detector_contract_id": "b" * 64},
            "examined": ["src/file.txt::bytes[0:1]"],
            "coverage": {
                "assigned_file_count": 1,
                "reviewed_file_count": 1,
                "limit_hit": False,
            },
            "findings": [],
        }
        arguments = {
            "angle": "c1",
            "assigned_paths": valid["examined"],
            "execution_nonce": "a" * 32,
            "detector_contract_id": "b" * 64,
            "label": "detector output",
        }
        self.assertEqual(control._validate_detector_result(valid, **arguments), valid)
        for alias in ("open_findings", "issues", "candidates"):
            with self.subTest(alias=alias):
                malformed = {**valid, alias: [{"title": "hidden outside findings"}]}
                with self.assertRaisesRegex(control.ContractError, "keys differ"):
                    control._validate_detector_result(malformed, **arguments)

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
        # Rehashing the dispatch cannot rewrite the independent task receipt.
        # The parser's closed-key contract is tested separately above.
        with self.assertRaisesRegex(control.ContractError, "artifact caller pin is stale"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )
        self.assertEqual(fixture.ledger_path.read_bytes(), original)

    def test_failed_bootstrap_preserves_existing_ledger_bytes(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        fixture.prompt_text += "FIXTURE_NONZERO_PRODUCTION\n"
        fixture.prompt.write_text(fixture.prompt_text)
        fixture.rebind_dispatch_to_current_source()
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

    def test_rehashed_ignored_input_cannot_replace_capture_or_first_publication(self) -> None:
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

        self.assertEqual(control.validate_audit_ledger_bootstrap(original, expected_root=fixture.root), original)
        control._validate_audit_ledger_publication(original, fixture.root)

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

        # Rehashing the legacy scalar inventory no longer rewrites captured
        # segment provenance. Prove both guards: complete admission rejects the
        # source substitution, and the independent publication boundary rejects
        # replacing the ledger even without relying on that earlier rejection.
        with self.assertRaisesRegex(control.ContractError, "assignment is not source-bound"):
            control.validate_audit_ledger_bootstrap(
                forged, expected_root=fixture.root
            )
        with self.assertRaisesRegex(control.ContractError, "first immutable Git"):
            control._validate_audit_ledger_publication(forged, fixture.root)
        self.assertEqual(fixture.ledger_path.read_bytes(), published_bytes)
        self.assertNotEqual(forged, original)

    def test_historical_replay_rederives_matrix_from_committed_manifest(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        ledger = control.bootstrap_ledger(
            fixture.dispatch_path, fixture.reachable, fixture.ledger_path,
            expected_root=fixture.root,
        )
        control._validate_historical_bootstrap_dispatch(ledger["bootstrap"], fixture.root)
        dispatch = json.loads(fixture.dispatch_path.read_text())
        plan = json.loads(fixture.plan_path.read_text())
        source_digests = {
            item["path"]: item["sha256"] for item in dispatch["source"]["manifest"]
        }
        manifest_path = fixture.root / control.CANONICAL_ANGLES_MANIFEST_PATH
        original = manifest_path.read_bytes()
        live_manifest = json.loads(original)
        live_manifest["tasks"].pop(1)
        try:
            write_json(manifest_path, live_manifest)
            rebuilt = control._rebuild_bootstrap_matrix_at_commit(
                fixture.root, dispatch["source"]["head"], source_digests,
                control.load_reachable(fixture.reachable), fixture.prompt.read_bytes(),
                dispatch["source"]["pre_tree_fingerprint"],
            )
            self.assertEqual(rebuilt, (plan["matrix_contract"], plan["tasks"]))
        finally:
            manifest_path.write_bytes(original)

        # The validator must compare against the rebuilt contract, not merely
        # call the historical reader and ignore a contradictory result.
        contradictory = copy.deepcopy(rebuilt)
        contradictory[0]["corpus_contract"]["contract_id"] = "0" * 64
        with mock.patch.object(
            control, "_rebuild_bootstrap_matrix_at_commit", return_value=contradictory
        ) as replay:
            with self.assertRaisesRegex(control.ContractError, "not derived from its historical source"):
                control._validate_historical_bootstrap_dispatch(ledger["bootstrap"], fixture.root)
            replay.assert_called_once()

    def test_historical_replay_rejects_rehashed_obsolete_matrix_schema(self) -> None:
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
            control.ContractError, r"matrix angle 0 keys differ .*extra=\['include'\]"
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
            if arguments[1:4] == ["worktree", "add", "--detach"] and result.returncode == 0:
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
                    fixture.prompt.read_bytes(),
                    dispatch["source"]["pre_tree_fingerprint"],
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
            if arguments[1:4] == ["worktree", "remove", "--force"]:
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
                    fixture.prompt.read_bytes(),
                    dispatch["source"]["pre_tree_fingerprint"],
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

        def fail_add_after_registering(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[1:4] == ["worktree", "add", "--detach"]:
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
                    fixture.prompt.read_bytes(),
                    dispatch["source"]["pre_tree_fingerprint"],
                )
        self.assertEqual(
            git(fixture.root, "worktree", "list", "--porcelain"), before
        )

        def fail_primary_and_cleanup(arguments, **kwargs):
            result = real_run(arguments, **kwargs)
            if arguments[1:4] == ["worktree", "add", "--detach"] and result.returncode == 0:
                checkout = Path(arguments[-2])
                manifest = checkout / "scripts/masterpiece/angles/manifest.json"
                manifest.write_bytes(manifest.read_bytes() + b"\n")
            if arguments[1:4] == ["worktree", "remove", "--force"]:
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
                    fixture.prompt.read_bytes(),
                    dispatch["source"]["pre_tree_fingerprint"],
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
        swept_paths = {
            path for task in sweep for path in task["assigned_paths"]
        }
        self.assertTrue(set(reachable).issubset(swept_paths))
        self.assertGreaterEqual(len(reviews), 1)
        self.assertTrue(all(len(task["assigned_paths"]) <= 40 for task in plan["tasks"]))
        self.assertEqual(
            [angle["id"] for angle in plan["matrix_contract"]["angles"]],
            [f"c{number}" for number in range(1, 11)],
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

        missing_semantic_source = copy.deepcopy(plan)
        semantic_partition = missing_semantic_source["matrix_contract"][
            "semantic_partition"
        ]
        semantic_partition["source_path_count"] -= 1
        rejected(missing_semantic_source, "semantic partition binding is stale")

        mutated = copy.deepcopy(plan)
        capped = next(
            task
            for task in mutated["tasks"]
            if len(task["assigned_paths"]) == control.MAX_TASK_FILES
        )
        donor = next(
            task
            for task in mutated["tasks"]
            if any(
                segment["path"] not in capped["assigned_paths"]
                for segment in task["assigned_segments"]
            )
        )
        extra = next(
            segment
            for segment in donor["assigned_segments"]
            if segment["path"] not in capped["assigned_paths"]
        )
        capped["assigned_paths"].append(extra["path"])
        capped["assigned_paths"].sort()
        capped["assigned_segments"].append(copy.deepcopy(extra))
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

    def test_blueprint_review_replay_rejects_hostile_capture_and_source_mutations(
        self,
    ) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        round_dir = fixture.round_dir
        evidence_root = round_dir / control.BLUEPRINT_REVIEW_EVIDENCE_NAME
        validated = control.validate_blueprint_review_receipt(
            fixture.root, round_dir
        )
        self.assertTrue(validated["approved"])
        index = json.loads(
            (evidence_root / control.BLUEPRINT_REVIEW_EVIDENCE_INDEX).read_text()
        )
        cross_shards = list(
            index["calibration"]["CROSS_SHARD_CONTRADICTION"]["shards"].values()
        )
        first = cross_shards[0]["captures"]
        second = cross_shards[1]["captures"]
        production_synthesis = index["production"]["synthesis"]["captures"]

        def mutate_and_reject(
            replacements: dict[Path, bytes | None],
        ) -> None:
            originals = {
                path: path.read_bytes() if path.exists() else None
                for path in replacements
            }
            try:
                for path, payload in replacements.items():
                    if payload is None:
                        path.unlink()
                    else:
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(payload)
                with self.assertRaises(control.ContractError):
                    control.validate_blueprint_review_receipt(
                        fixture.root, round_dir
                    )
            finally:
                for path, payload in originals.items():
                    if payload is None:
                        if path.exists():
                            path.unlink()
                    else:
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(payload)

        prompt_path = evidence_root / first["prompt"]["path"]
        input_path = evidence_root / first["input"]["path"]
        schema_path = evidence_root / first["output_schema"]["path"]
        artifact_path = evidence_root / first["artifact"]["path"]
        second_artifact_path = evidence_root / second["artifact"]["path"]
        events_path = evidence_root / production_synthesis["events"]["path"]
        cases = {
            "missing": {prompt_path: None},
            "duplicate": {
                evidence_root / "undeclared-capture.txt": prompt_path.read_bytes()
            },
            "stale": {artifact_path: artifact_path.read_bytes() + b"\n"},
            "wrong-prompt": {prompt_path: prompt_path.read_bytes() + b"HOSTILE\n"},
            "wrong-input": {input_path: input_path.read_bytes() + b" \n"},
            "wrong-schema": {schema_path: b"{}\n"},
            "partial-events": {
                events_path: events_path.read_bytes().splitlines(keepends=True)[0]
            },
            "calibration-laundering": {
                artifact_path: artifact_path.read_bytes().replace(
                    b'"conclusion":"APPROVED"',
                    b'"conclusion":"REJECTED"',
                    1,
                )
            },
        }
        for label, replacements in cases.items():
            with self.subTest(label=label):
                mutate_and_reject(replacements)
        with self.subTest(label="swapped-captures"):
            mutate_and_reject(
                {
                    artifact_path: second_artifact_path.read_bytes(),
                    second_artifact_path: artifact_path.read_bytes(),
                }
            )
        with self.subTest(label="wrong-nonce"):
            artifact = json.loads(artifact_path.read_text())
            artifact["execution"]["nonce"] = "0" * 32
            mutate_and_reject(
                {artifact_path: control.canonical_bytes(artifact) + b"\n"}
            )

        trace = fixture.root / "docs/architecture/fixture-traceability.md"
        original_trace = trace.read_bytes()
        try:
            trace.write_bytes(original_trace + b"moved after review\n")
            with self.assertRaises(control.ContractError):
                control.validate_blueprint_review_receipt(
                    fixture.root, round_dir
                )
        finally:
            trace.write_bytes(original_trace)

        manifest_path = (
            fixture.root / control.blueprint.CANONICAL_MANIFEST_PATH
        )
        ledger_path = fixture.root / control.blueprint.CANONICAL_LEDGER_PATH
        original_manifest = manifest_path.read_bytes()
        original_ledger = ledger_path.read_bytes()
        try:
            incomplete_ledger = control.blueprint.incomplete_ledger_marker()
            ledger_path.write_bytes(incomplete_ledger)
            incomplete = control.blueprint.build_incomplete_manifest(
                (fixture.root / control.blueprint.CANONICAL_BLUEPRINT_PATH).read_bytes(),
                incomplete_ledger,
            )
            manifest_path.write_bytes(control.canonical_bytes(incomplete) + b"\n")
            with self.assertRaisesRegex(control.ContractError, "INCOMPLETE|incomplete"):
                control.validate_blueprint_review_readiness(fixture.root)
        finally:
            manifest_path.write_bytes(original_manifest)
            ledger_path.write_bytes(original_ledger)

    def test_partition_plan_rejects_uncommitted_canonical_state_before_fanout(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        state = fixture.root / "scripts/masterpiece/state.json"
        state.write_bytes(state.read_bytes() + b" \n")

        doomed = self.base / "doomed-dirty-state-plan.json"
        with self.assertRaisesRegex(
            control.ContractError, "canonical state differs|caller pin is stale"
        ):
            control.create_partition_plan(
                fixture.root,
                fixture.reachable,
                "scripts/masterpiece/angles/manifest.json",
                fixture.self_review_ref,
                fixture.prompt,
                doomed,
            )
        self.assertFalse(doomed.exists())

        with self.assertRaisesRegex(
            control.ContractError, "canonical state differs|caller pin is stale"
        ):
            control.validate_partition_plan(fixture.plan_path, fixture.root)

    def test_partition_plan_self_review_ref_must_match_tracked_manifest(self) -> None:
        fixture = PartitionFixture(self.base)
        changed = fixture.root / "src/file-0.txt"
        changed.write_text("later review target\n")
        control.update_corpus_contract(fixture.root)
        git(
            fixture.root,
            "add",
            "src/file-0.txt",
            control.CANONICAL_CORPUS_CONTRACT_PATH,
        )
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
                    message = "differs between HEAD|caller pin is stale"
                elif name == "staged":
                    fixture.ledger_path.write_bytes(original + b" \n")
                    git(fixture.root, "add", "scripts/masterpiece/audited_files.json")
                    fixture.ledger_path.write_bytes(original)
                    message = "mode/blob identity|differs between HEAD|caller pin is stale"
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
        with self.assertRaisesRegex(
            control.ContractError, "canonical state differs|caller pin is stale"
        ):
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

    def test_partition_rejects_assignment_and_task_inventory_tampering(self) -> None:
        fixture = PartitionFixture(self.base)
        control.validate_partition_dispatch(
            fixture.dispatch_path, fixture.reachable, expected_root=fixture.root,
        )
        original = json.loads(fixture.dispatch_path.read_text())
        missing = copy.deepcopy(original)
        missing["tasks"][0]["assigned_files"].pop()
        write_json(fixture.dispatch_path, missing)
        with self.assertRaisesRegex(control.ContractError, "assigned_files must be non-empty|differs from its detector run plan"):
            control.validate_partition_dispatch(
                fixture.dispatch_path,
                fixture.reachable,
                expected_root=fixture.root,
            )
        duplicate = copy.deepcopy(original)
        duplicate["tasks"].append(copy.deepcopy(duplicate["tasks"][0]))
        duplicate["tasks"][-1]["id"] = "c3"
        write_json(fixture.dispatch_path, duplicate)
        with self.assertRaisesRegex(control.ContractError, "task ids must be contiguous and ordered"):
            control.validate_partition_dispatch(
                fixture.dispatch_path,
                fixture.reachable,
                expected_root=fixture.root,
            )

        duplicate_unit = copy.deepcopy(original)
        assignments = duplicate_unit["tasks"][0]["assigned_files"]
        assignments.append(copy.deepcopy(assignments[0]))
        write_json(fixture.dispatch_path, duplicate_unit)
        with self.assertRaisesRegex(control.ContractError, "assigns a review unit more than once"):
            control.validate_partition_dispatch(
                fixture.dispatch_path,
                fixture.reachable,
                expected_root=fixture.root,
            )
        # The 40-to-41 distinct-file boundary is exercised by the rehashed
        # plan mutation in test_partition_plan_generator_is_complete_bounded_and_mutation_sensitive.
        # A substituted dispatch assignment must fail its plan binding first.

    def test_partition_rejects_stale_artifact_digest(self) -> None:
        fixture = PartitionFixture(self.base, bind_repeat=False)
        (fixture.round_dir / "c1.json").write_text("{}\n")
        with self.assertRaisesRegex(control.ContractError, "artifact caller pin is stale"):
            control.bootstrap_ledger(
                fixture.dispatch_path,
                fixture.reachable,
                fixture.ledger_path,
                expected_root=fixture.root,
            )

    def test_anchor_comparator_ignores_round_but_not_prompt_or_matrix(self) -> None:
        fixture = PartitionFixture(self.base)
        with self.assertRaisesRegex(control.ContractError, "unexpected local import"):
            control._blueprint_runtime_imports(
                "blueprint_review",
                Path(control.blueprint_review.__file__).read_bytes()
                + b"\nfrom . import corpus_contract\n",
            )
        # Anchor replay must execute the captured local TCB, never a substituted
        # object already imported in this validator process.
        live_runtime_called = AssertionError("live Blueprint runtime was called")
        with (
            mock.patch.object(
                control.blueprint_review,
                "derive_subject",
                side_effect=live_runtime_called,
            ),
            mock.patch.object(
                control.blueprint_review,
                "validate_execution_receipt",
                side_effect=live_runtime_called,
            ),
            mock.patch.object(
                control.blueprint,
                "validate_manifest_data",
                side_effect=live_runtime_called,
            ),
        ):
            control.validate_anchor(fixture.anchor)

        anchor_bytes = fixture.anchor.read_bytes()
        anchor_value = json.loads(anchor_bytes)
        evidence_root = Path(anchor_value["origin"]["evidence_root"])
        frozen_dependency = (
            evidence_root / control.BLUEPRINT_RECONCILIATION_RUNTIME_NAME
        )
        dependency_bytes = frozen_dependency.read_bytes()
        try:
            frozen_dependency.write_bytes(
                dependency_bytes + b"\n# substituted live dependency\n"
            )
            replacement_sha256 = control.sha256_file(frozen_dependency)
            dependency_entry = next(
                entry
                for entry in anchor_value["origin"]["evidence_files"]
                if entry["path"]
                == control.BLUEPRINT_RECONCILIATION_RUNTIME_NAME
            )
            dependency_entry["sha256"] = replacement_sha256
            anchor_value["origin"]["evidence_files_sha256"] = (
                control.sha256_value(anchor_value["origin"]["evidence_files"])
            )
            anchor_value["anchor_id"] = control.sha256_value(
                {
                    key: value
                    for key, value in anchor_value.items()
                    if key != "anchor_id"
                }
            )
            fixture.anchor.write_bytes(
                control.canonical_bytes(anchor_value) + b"\n"
            )
            with self.assertRaisesRegex(
                control.ContractError, "frozen runtime|runtime.*stale"
            ):
                control.validate_anchor(fixture.anchor)
        finally:
            frozen_dependency.write_bytes(dependency_bytes)
            fixture.anchor.write_bytes(anchor_bytes)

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
        with self.assertRaisesRegex(
            control.ContractError,
            "frozen audit inputs|stale for the current clean source",
        ):
            control.compare_repeat(fixture.dispatch_path, fixture.anchor)

        write_json(fixture.dispatch_path, dispatch)
        dispatch["tasks"][0]["assigned_files"][0]["path"] = "proof.txt"
        write_json(fixture.dispatch_path, dispatch)
        with self.assertRaisesRegex(
            control.ContractError,
            "assigned_files.*invalid|scope binding|matrix differs",
        ):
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
        nonzero = PartitionFixture(case, bind_repeat=False)
        nonzero.prompt_text += "FIXTURE_NONZERO_PRODUCTION\n"
        nonzero.prompt.write_text(nonzero.prompt_text)
        # Publish the zero bootstrap, then build a genuine fresh sweep carrying
        # its own Blueprint review evidence. Re-labelling a repeat dispatch as
        # fresh would correctly fail the stricter receipt graph before reaching
        # the finding-count invariant this test is intended to exercise.
        nonzero._publish_ledger_and_rebuild_fresh_dispatch(case)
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
                frozen_dispatch_path.write_bytes(
                    control.canonical_bytes(frozen_dispatch) + b"\n"
                )
                dispatch_sha256 = control.sha256_file(frozen_dispatch_path)
                anchor["origin"]["dispatch"]["sha256"] = dispatch_sha256
                dispatch_inventory_entry = next(
                    entry
                    for entry in anchor["origin"]["evidence_files"]
                    if entry["path"] == anchor["origin"]["dispatch"]["path"]
                )
                dispatch_inventory_entry["sha256"] = dispatch_sha256
                anchor["origin"]["evidence_files_sha256"] = control.sha256_value(
                    anchor["origin"]["evidence_files"]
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
        self.assertFalse(set(control.RETIRED_STATE_FIELDS) & set(prepared))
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

    def _qualification_fixture(
        self, *, ignored_reachable: bool = False
    ) -> tuple[PartitionFixture, Path, Path, Path]:
        partition = PartitionFixture(self.base, ignored_reachable=ignored_reachable)
        lanes_base = self.base / "lanes"
        lanes_base.mkdir()
        lane_fixture = LaneFixture(lanes_base, root=partition.root)
        reconciliation = self.base / "r122-reconciliation.json"
        reduce_fixture(lane_fixture, reconciliation)
        # Rebind reconciliation provenance to the qualification repo is not
        # required: it is an immutable reducer receipt with its own source.
        state = partition.root / "scripts" / "masterpiece" / "state.json"
        write_json(state, {"round": 900, "known_open": []})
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
        with self.assertRaisesRegex(control.ContractError, "source is unreadable|not clean"):
            control.validate_qualification_receipt(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state
            )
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

    def test_historical_repeat_replay_binds_captured_generated_source(self) -> None:
        fixture, reconciliation, state, lock = self._qualification_fixture(ignored_reachable=True)
        control.write_qualification(
            fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state, lock
        )
        generated = fixture.root / "src/generated.g.dart"
        generated.write_text("unrelated later generator output\n")
        with self.assertRaises(control.ContractError):
            control.validate_qualification_receipt(
                fixture.root, fixture.round_dir, fixture.anchor, reconciliation, state
            )
        self.assertEqual(
            control.validate_historical_qualification_receipt(
                fixture.round_dir, fixture.anchor, reconciliation
            )["outcome"], "QUALIFIED",
        )
        generated.unlink()
        self.assertEqual(
            control.validate_historical_qualification_receipt(
                fixture.round_dir, fixture.anchor, reconciliation
            )["outcome"], "QUALIFIED",
        )
        dispatch = json.loads(fixture.dispatch_path.read_text())
        task = next(task for task in dispatch["tasks"] if any(
            item["path"] == "src/generated.g.dart" for item in task["assigned_files"]
        ))
        captured_prompt = fixture.round_dir / "_prompts" / f"{task['id']}.txt"
        captured_prompt.write_bytes(captured_prompt.read_bytes() + b"substituted historical capture\n")
        with self.assertRaisesRegex(control.ContractError, "caller pin is stale|digest changed"):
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
            elif mutation == "artifact":
                # Admit clean source, then model a falsely successful build
                # that emits an empty required artifact during finalization.
                # Editing source before admission only tests source staleness.
                anchor["verification"]["central"][0]["argv"] = [
                    sys.executable, "-c",
                    "from pathlib import Path; Path('artifact.txt').write_text('')",
                ]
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
        with self.assertRaisesRegex(control.ContractError, "partition detector run plan binding is stale"):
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
        with self.assertRaisesRegex(
            control.ContractError, "differs between HEAD|caller pin is stale"
        ):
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
        self.assertEqual(len(advanced["masterpiece_control"]["qualified_repeats"]), 1)
        self.assertEqual(advanced["next_round_plan"]["mode"], "repeat_sweep")
        self.assertEqual(
            advanced["next_round_plan"]["question_fingerprint"],
            control.validate_anchor(fixture.anchor)["question_fingerprint"],
        )
        publish_control_state(fixture.root, "publish first qualified repeat")
        second_round = fixture.round_dir.parent / "r901"
        first_dispatch = json.loads(fixture.dispatch_path.read_text())
        second_dispatch = fixture._build_detector_round(
            second_round, fixture.anchor,
            raw_mode="repeat_sweep", mode="repeat_sweep",
            qualification_eligible=True, round_number=901,
        )
        self.assertEqual(second_dispatch["matrix_fingerprint"], first_dispatch["matrix_fingerprint"])
        first_nonces = {task["id"]: task["execution_nonce"] for task in first_dispatch["tasks"]}
        self.assertEqual(set(first_nonces), {task["id"] for task in second_dispatch["tasks"]})
        self.assertTrue(all(
            task["execution_nonce"] != first_nonces[task["id"]]
            for task in second_dispatch["tasks"]
        ))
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
        self.assertEqual(len(completed["masterpiece_control"]["qualified_repeats"]), 2)
        # INV-VERIFY-053: two qualified repeats are evidence, not convergence. The
        # Tier A ci-local-gates record is unmechanized, so the plan stays READY.
        self.assertEqual(completed["next_round_plan"]["status"], "READY")
        self.assertEqual(completed["masterpiece_control"]["status"], "ANCHOR_ACTIVE")
        publish_control_state(fixture.root, "publish complete masterpiece state")
        self.assertEqual(
            len(control.validate_masterpiece_state(state, fixture.root, require_complete=False)[
                "masterpiece_control"
            ]["qualified_repeats"]),
            2,
        )
        # The ledger-integrity derivation (INV-VERIFY-053) runs before the receipt
        # check. Build the state the sibling ledger tests build
        # (test_ledger_integrity.state: empty ledger, one recorded cycle and
        # redesign budget, zero hypotheses) so the ONLY refusal left is the
        # canonical-receipt one; the assertions below fail if any ledger reason
        # remains.
        with_ledger = json.loads(state.read_text())
        with_ledger.update(ledger_fixtures.state(
            cycles={"finance": ledger_fixtures.cycle()}, redesigns={"finance": 0},
        ))
        write_json(state, with_ledger)
        publish_control_state(fixture.root, "publish valid convergence ledger")
        with self.assertRaisesRegex(
            control.ContractError,
            "masterpiece convergence is NOT_COMPLETE: .*canonical backend receipt is not CURRENT",
        ) as refused:
            control.require_module_convergence(state, fixture.root)
        for ledger_reason in (
            "ledger integrity", "no detector cycle is recorded", "no redesign budget is recorded",
        ):
            self.assertNotIn(ledger_reason, str(refused.exception))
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
            control.ContractError,
            "round does not equal|exact READY repeat|qualification source binding is stale",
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
