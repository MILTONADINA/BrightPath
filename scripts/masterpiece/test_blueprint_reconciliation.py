#!/usr/bin/env python3
"""Hostile mutation tests for the blueprint reconciliation control."""

from __future__ import annotations

import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

try:
    from .checker_cli_proof import CheckerCliProof
    from . import blueprint_reconciliation as blueprint
    from . import control_plane as control
except ImportError:  # pragma: no cover
    from checker_cli_proof import CheckerCliProof
    import blueprint_reconciliation as blueprint
    import control_plane as control


def write_json(path: Path, value: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, sort_keys=True, indent=2) + "\n")


def write_incomplete_manifest(root: Path, payload: bytes) -> None:
    ledger = root / blueprint.CANONICAL_LEDGER_PATH
    ledger.parent.mkdir(parents=True, exist_ok=True)
    ledger.write_bytes(
        blueprint.incomplete_ledger_marker()
        + b"# Incomplete Blueprint Reconciliation Ledger\n"
    )
    write_json(
        root / blueprint.CANONICAL_MANIFEST_PATH,
        blueprint.build_incomplete_manifest(payload, ledger.read_bytes()),
    )


class BlueprintFixture:
    def __init__(self, base: Path):
        self.root = base / "repo"
        self.root.mkdir(parents=True)
        self.payload = (
            "# Product blueprint\n"
            "A tenant administrator can reconcile a durable import without "
            "duplicating a previously committed row.\n"
        ).encode()
        (self.root / blueprint.CANONICAL_BLUEPRINT_PATH).write_bytes(self.payload)
        self.ledger_path = self.root / blueprint.CANONICAL_LEDGER_PATH
        self.ledger_path.parent.mkdir(parents=True, exist_ok=True)
        self.ledger_path.write_bytes(
            blueprint.incomplete_ledger_marker()
            + b"# Fixture Blueprint Reconciliation Ledger\n"
        )
        self.manifest = blueprint.build_incomplete_manifest(
            self.payload, self.ledger_path.read_bytes()
        )
        span = self.manifest["segments"][0]["spans"][0]
        span["classification"] = "NORMATIVE"
        span["candidate_ids"] = ["BP-CAND-0001"]
        span["classification_rationale"] = (
            "This sentence defines observable durable-import product behaviour."
        )
        self.manifest["status"] = "COMPLETE"
        self.manifest["preparer_id"] = "fixture-manifest-preparer"
        self.ledger_path.write_text(
            f"<!-- {blueprint.LEDGER_STATUS_MARKER}: COMPLETE -->\n"
            "# Fixture Blueprint Reconciliation Ledger\n"
        )
        self.manifest["ledger"] = {
            "path": blueprint.CANONICAL_LEDGER_PATH,
            "sha256": blueprint.sha256_bytes(self.ledger_path.read_bytes()),
            "status": "COMPLETE",
        }
        references = self.root / "docs/architecture/fixture-traceability.md"
        reference_ids = [
            "BP-IMPORT-001",
            "BP-IMPORT-AC-001",
            "ADR-IMPORT-DURABILITY",
            "BOUNDARY-IMPORT-TRANSACTION",
            "EVIDENCE-IMPORT-RETRY-MUTATION",
            "SIGNAL-DUPLICATE-IMPORT-ZERO",
            "RECOVERY-DURABLE-OPERATION-ID",
        ]
        references.write_text("\n".join(reference_ids) + "\n")

        def reference(identifier: str) -> dict[str, str]:
            return {
                "id": identifier,
                "path": "docs/architecture/fixture-traceability.md",
                "sha256": blueprint.sha256_bytes(references.read_bytes()),
            }

        self.manifest["candidates"] = [
            {
                "id": "BP-CAND-0001",
                "source_span_ids": [span["id"]],
                "statement_sha256": blueprint.sha256_bytes(self.payload),
                "disposition": "IMPLEMENTED",
                "authoritative_outcome": (
                    "A retry reconciles the original durable import without a duplicate row."
                ),
                "requirement": reference("BP-IMPORT-001"),
                "acceptance_criteria": [reference("BP-IMPORT-AC-001")],
                "architecture_decisions": [reference("ADR-IMPORT-DURABILITY")],
                "implementation_boundaries": [reference("BOUNDARY-IMPORT-TRANSACTION")],
                "independent_evidence": [reference("EVIDENCE-IMPORT-RETRY-MUTATION")],
                "production_signals": [reference("SIGNAL-DUPLICATE-IMPORT-ZERO")],
                "recovery_controls": [reference("RECOVERY-DURABLE-OPERATION-ID")],
                "successor": None,
                "reason": None,
                "blocking_phase": None,
                "owner_decision": None,
            }
        ]
        self.review_path = self.root / "docs/audit/blueprint-review.json"
        self.capture_path = self.root / "docs/audit/blueprint-review.capture"
        self.verified_review_receipts: set[str] = set()
        self.refresh_review()

    @property
    def manifest_path(self) -> Path:
        return self.root / blueprint.CANONICAL_MANIFEST_PATH

    def refresh_review(self, *, limitations: list[str] | None = None) -> None:
        subject = blueprint.sha256_value(blueprint.review_subject(self.manifest))
        self.capture_path.parent.mkdir(parents=True, exist_ok=True)
        self.capture_path.write_text(
            f"captured fresh review of {subject} by fixture-independent-reviewer\n"
        )
        evidence = {
            "schema_version": 2,
            "kind": blueprint.REVIEW_KIND,
            "preparer_id": self.manifest["preparer_id"],
            "reviewer": "fixture-independent-reviewer",
            "reviewed_at": "2026-09-04T12:00:00Z",
            "subject_sha256": subject,
            "execution": {
                "run_id": "fixture-review-run-0001",
                "tool": "fixture-fresh-reviewer",
                "executable_sha256": "1" * 64,
                "process_nonce": "2" * 64,
                "fresh_process": True,
                "exit_code": 0,
                "capture": {
                    "path": "docs/audit/blueprint-review.capture",
                    "sha256": blueprint.sha256_bytes(self.capture_path.read_bytes()),
                },
            },
            "challenge_attestations": list(blueprint.REVIEW_CHALLENGES),
            "span_reviews": [
                {
                    "span_id": span["id"],
                    "subject_sha256": blueprint.sha256_value(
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
                for segment in self.manifest["segments"]
                for span in segment["spans"]
            ],
            "limitations": limitations or [],
            "conclusion": "APPROVED_FOR_ANCHOR",
        }
        write_json(self.review_path, evidence)
        review = {
            "reviewer": evidence["reviewer"],
            "reviewed_at": evidence["reviewed_at"],
            "method": "CAPTURED_FRESH_PROCESS",
            "subject_sha256": subject,
            "evidence": {
                "path": "docs/audit/blueprint-review.json",
                "sha256": blueprint.sha256_bytes(self.review_path.read_bytes()),
            },
            "receipt_sha256": "",
        }
        review["receipt_sha256"] = blueprint.sha256_value(
            {key: value for key, value in review.items() if key != "receipt_sha256"}
        )
        self.manifest["independent_review"] = review
        self.verified_review_receipts = {
            blueprint.sha256_bytes(self.review_path.read_bytes())
        }
        self.reseal()

    def reseal(self) -> None:
        self.manifest = blueprint.seal_manifest(self.manifest)
        write_json(self.manifest_path, self.manifest)

    def validate(
        self,
        mode: str = "anchor",
        *,
        trust_review: bool = True,
        verified_owner_receipts: set[str] | None = None,
    ) -> dict[str, object]:
        return blueprint.validate_repository(
            self.root,
            mode=mode,
            verified_review_execution_receipts=(
                self.verified_review_receipts if trust_review else ()
            ),
            cryptographically_verified_owner_receipts=(
                verified_owner_receipts or ()
            ),
        )


class BlueprintReconciliationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.base = Path(tempfile.mkdtemp(prefix="blueprint-reconciliation-"))

    def tearDown(self) -> None:
        shutil.rmtree(self.base)

    def test_truthful_incomplete_manifest_passes_structure_but_not_anchor(self) -> None:
        root = self.base / "repo"
        root.mkdir()
        payload = "# Blueprint\nUnreviewed product statement.\n".encode()
        (root / blueprint.CANONICAL_BLUEPRINT_PATH).write_bytes(payload)
        write_incomplete_manifest(root, payload)
        result = blueprint.validate_repository(root, mode="structure")
        self.assertEqual(result["status"], "INCOMPLETE")
        self.assertEqual(result["unclassified_count"], 1)
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "remains INCOMPLETE"
        ):
            blueprint.validate_repository(root, mode="anchor")

    def test_complete_reviewed_manifest_is_anchor_eligible(self) -> None:
        fixture = BlueprintFixture(self.base)
        result = fixture.validate()
        self.assertEqual(result["candidate_count"], 1)
        self.assertEqual(result["unclassified_count"], 0)
        self.assertEqual(
            result["review"]["subject_sha256"],
            fixture.manifest["independent_review"]["subject_sha256"],
        )
        self.assertEqual(
            {item["path"] for item in result["bound_files"]},
            {
                blueprint.CANONICAL_LEDGER_PATH,
                "docs/architecture/fixture-traceability.md",
                "docs/audit/blueprint-review.capture",
                "docs/audit/blueprint-review.json",
            },
        )
        retained_payloads = {
            item["path"]: (fixture.root / item["path"]).read_bytes()
            for item in result["bound_files"]
        }
        replay = blueprint.validate_manifest_data(
            fixture.manifest,
            fixture.payload,
            mode="anchor",
            bound_file_payloads=retained_payloads,
            verified_review_execution_receipts=fixture.verified_review_receipts,
        )
        self.assertEqual(replay["bound_files"], result["bound_files"])
        del retained_payloads["docs/architecture/fixture-traceability.md"]
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError,
            "bytes are unavailable for self-contained validation",
        ):
            blueprint.validate_manifest_data(
                fixture.manifest,
                fixture.payload,
                mode="anchor",
                bound_file_payloads=retained_payloads,
                verified_review_execution_receipts=(
                    fixture.verified_review_receipts
                ),
            )

    def test_complete_manifest_requires_trusted_review_execution_receipt(self) -> None:
        fixture = BlueprintFixture(self.base)
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError,
            "trusted fresh-process execution verification",
        ):
            fixture.validate(trust_review=False)

    def test_stale_source_identity_is_rejected_after_resealing_manifest(self) -> None:
        fixture = BlueprintFixture(self.base)
        fixture.manifest["source"]["sha256"] = "0" * 64
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "source identity is stale"
        ):
            fixture.validate(mode="structure")

    def test_segment_and_span_ranges_and_hashes_are_mutation_sensitive(self) -> None:
        mutations = (
            ("segment hash", lambda value: value["segments"][0].__setitem__("sha256", "0" * 64), "identity/range/hash"),
            ("span gap", lambda value: value["segments"][0]["spans"][0].__setitem__("start", 1), "gap, overlap"),
            ("span overlap", lambda value: value["segments"][0]["spans"][0].__setitem__("end", len(self._payload(value)) + 1), "gap, overlap"),
            ("span hash", lambda value: value["segments"][0]["spans"][0].__setitem__("sha256", "0" * 64), "sha256 is stale"),
        )
        for name, mutate, message in mutations:
            with self.subTest(name=name):
                case = self.base / name.replace(" ", "-")
                case.mkdir()
                fixture = BlueprintFixture(case)
                mutate(fixture.manifest)
                fixture.reseal()
                with self.assertRaisesRegex(blueprint.BlueprintReconciliationError, message):
                    fixture.validate(mode="structure")

    @staticmethod
    def _payload(value: dict[str, object]) -> bytes:
        return b"x" * value["source"]["bytes"]

    def test_unclassified_and_missing_normative_mapping_block_anchor(self) -> None:
        fixture = BlueprintFixture(self.base)
        span = fixture.manifest["segments"][0]["spans"][0]
        span["classification"] = "UNCLASSIFIED"
        span["candidate_ids"] = []
        span["classification_rationale"] = None
        fixture.manifest["candidates"] = []
        fixture.refresh_review()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "unclassified spans"
        ):
            fixture.validate()

        fixture = BlueprintFixture(self.base / "mapping")
        fixture.manifest["segments"][0]["spans"][0]["candidate_ids"] = []
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "exactly one candidate"
        ):
            fixture.validate(mode="structure")

    def test_anchor_scope_candidate_and_conflict_are_nonterminal(self) -> None:
        for disposition in ("CANDIDATE", "CONFLICT"):
            with self.subTest(disposition=disposition):
                case = self.base / disposition.lower()
                case.mkdir()
                fixture = BlueprintFixture(case)
                candidate = fixture.manifest["candidates"][0]
                candidate.update(
                    {
                        "disposition": disposition,
                        "authoritative_outcome": None,
                        "requirement": None,
                        "acceptance_criteria": [],
                        "architecture_decisions": [],
                        "implementation_boundaries": [],
                        "independent_evidence": [],
                        "production_signals": [],
                        "recovery_controls": [],
                        "reason": "material product decision remains unresolved",
                        "blocking_phase": "Executable requirements",
                        "owner_decision": None,
                    }
                )
                fixture.refresh_review()
                with self.assertRaisesRegex(
                    blueprint.BlueprintReconciliationError, "nonterminal"
                ):
                    fixture.validate()

    def test_terminal_disposition_requires_outcome_acceptance_and_full_chain(self) -> None:
        mutations = (
            ("outcome", "authoritative_outcome", None, "authoritative_outcome"),
            ("acceptance", "acceptance_criteria", [], "acceptance_criteria"),
            ("recovery", "recovery_controls", [], "recovery_controls"),
            ("requirement", "requirement", None, "requirement"),
        )
        for name, key, replacement, message in mutations:
            with self.subTest(name=name):
                case = self.base / name
                case.mkdir()
                fixture = BlueprintFixture(case)
                fixture.manifest["candidates"][0][key] = replacement
                fixture.reseal()
                with self.assertRaisesRegex(blueprint.BlueprintReconciliationError, message):
                    fixture.validate(mode="structure")

    def test_stale_independent_review_subject_is_rejected(self) -> None:
        fixture = BlueprintFixture(self.base)
        fixture.manifest["candidates"][0]["authoritative_outcome"] += " Confirmed."
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "review subject is stale|review subject"
        ):
            fixture.validate()

    def test_review_must_attest_semantic_challenges_not_only_coverage(self) -> None:
        fixture = BlueprintFixture(self.base)
        evidence = json.loads(fixture.review_path.read_text())
        evidence["challenge_attestations"].remove("STALE_CLAIMS_CHALLENGED")
        write_json(fixture.review_path, evidence)
        review = fixture.manifest["independent_review"]
        review["evidence"]["sha256"] = blueprint.sha256_bytes(
            fixture.review_path.read_bytes()
        )
        review["receipt_sha256"] = blueprint.sha256_value(
            {key: value for key, value in review.items() if key != "receipt_sha256"}
        )
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError,
            "semantic challenges are incomplete",
        ):
            fixture.validate()

    def test_syntactic_complete_with_no_normative_candidates_cannot_anchor(self) -> None:
        fixture = BlueprintFixture(self.base)
        span = fixture.manifest["segments"][0]["spans"][0]
        span["classification"] = "CONTEXT"
        span["candidate_ids"] = []
        fixture.manifest["candidates"] = []
        fixture.refresh_review()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "no normative candidates"
        ):
            fixture.validate()

    def test_nonterminal_candidate_cannot_escape_by_omitting_scope(self) -> None:
        fixture = BlueprintFixture(self.base)
        candidate = fixture.manifest["candidates"][0]
        candidate.update(
            {
                "disposition": "CANDIDATE",
                "authoritative_outcome": None,
                "requirement": None,
                "acceptance_criteria": [],
                "architecture_decisions": [],
                "implementation_boundaries": [],
                "independent_evidence": [],
                "production_signals": [],
                "recovery_controls": [],
                "reason": "defer all product meaning",
                "blocking_phase": "Product outcome",
                "owner_decision": None,
            }
        )
        fixture.refresh_review()
        with self.assertRaises(blueprint.BlueprintReconciliationError):
            fixture.validate()

    def test_unbound_traceability_strings_cannot_claim_implementation(self) -> None:
        fixture = BlueprintFixture(self.base)
        candidate = fixture.manifest["candidates"][0]
        candidate.update(
            {
                "requirement": "NOT-A-REAL-REQUIREMENT",
                "acceptance_criteria": ["NOT-A-REAL-AC"],
                "architecture_decisions": ["docs/DOES-NOT-EXIST-ADR.md"],
                "implementation_boundaries": ["missing/source/file.ts"],
                "independent_evidence": ["missing/proof.json"],
                "production_signals": ["undefined dashboard"],
                "recovery_controls": ["undefined recovery"],
            }
        )
        fixture.refresh_review()
        with self.assertRaises(blueprint.BlueprintReconciliationError):
            fixture.validate()

    def test_self_authored_review_and_open_limitation_cannot_anchor(self) -> None:
        fixture = BlueprintFixture(self.base)
        fixture.refresh_review(
            limitations=["I did not inspect whether any requirement exists."]
        )
        evidence = json.loads(fixture.review_path.read_text())
        evidence["reviewer"] = fixture.manifest["preparer_id"]
        write_json(fixture.review_path, evidence)
        review = fixture.manifest["independent_review"]
        review["reviewer"] = evidence["reviewer"]
        review["evidence"]["sha256"] = blueprint.sha256_bytes(
            fixture.review_path.read_bytes()
        )
        review["receipt_sha256"] = blueprint.sha256_value(
            {key: value for key, value in review.items() if key != "receipt_sha256"}
        )
        fixture.reseal()
        with self.assertRaises(blueprint.BlueprintReconciliationError):
            fixture.validate()

    def test_open_review_limitation_blocks_even_a_trusted_receipt(self) -> None:
        fixture = BlueprintFixture(self.base)
        fixture.refresh_review(
            limitations=["The reviewer could not examine the product requirement."]
        )
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "unresolved limitations"
        ):
            fixture.validate()

    def test_exclusion_without_pinned_owner_key_verification_cannot_anchor(self) -> None:
        fixture = BlueprintFixture(self.base)
        candidate = fixture.manifest["candidates"][0]
        candidate.update(
            {
                "disposition": "OUT_OF_SCOPE",
                "architecture_decisions": [],
                "implementation_boundaries": [],
                "independent_evidence": [],
                "production_signals": [],
                "recovery_controls": [],
                "reason": "Exclude this material outcome from the release.",
            }
        )
        owner_subject = {
            key: value
            for key, value in candidate.items()
            if key != "owner_decision"
        }
        receipt = {
            "schema_version": 1,
            "kind": blueprint.OWNER_DECISION_KIND,
            "decision_id": "fixture-owner-decision-0001",
            "owner_id": "claimed-owner",
            "key_id": "claimed-key",
            "decided_at": "2026-09-04T12:00:00Z",
            "subject_sha256": blueprint.sha256_value(owner_subject),
            "disposition": "OUT_OF_SCOPE",
            "reason": candidate["reason"],
            "signature": "unverified-signature",
        }
        receipt_path = fixture.root / "docs/architecture/fixture-owner-decision.json"
        write_json(receipt_path, receipt)
        candidate["owner_decision"] = {
            "path": "docs/architecture/fixture-owner-decision.json",
            "sha256": blueprint.sha256_bytes(receipt_path.read_bytes()),
        }
        fixture.refresh_review()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "pinned owner-key registry"
        ):
            fixture.validate()

    def test_structured_trace_target_must_exist_and_retain_identifier(self) -> None:
        fixture = BlueprintFixture(self.base)
        fixture.manifest["candidates"][0]["requirement"] = {
            "id": "BP-IMPORT-001",
            "path": "docs/architecture/missing-requirement.md",
            "sha256": "0" * 64,
        }
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "missing"
        ):
            fixture.validate(mode="structure")

    def test_complete_manifest_cannot_ignore_incomplete_human_ledger(self) -> None:
        fixture = BlueprintFixture(self.base)
        ledger = fixture.root / "docs/architecture/BLUEPRINT_RECONCILIATION.md"
        ledger.write_bytes(
            blueprint.incomplete_ledger_marker()
            + b"# Ledger\n\n> **Status:** Active, incomplete specification work.\n"
        )
        fixture.manifest["ledger"] = {
            "path": blueprint.CANONICAL_LEDGER_PATH,
            "sha256": blueprint.sha256_bytes(ledger.read_bytes()),
            "status": "INCOMPLETE",
        }
        fixture.reseal()
        with self.assertRaisesRegex(
            blueprint.BlueprintReconciliationError, "status disagree"
        ):
            fixture.validate()

    def test_substantive_text_cannot_be_laundered_as_context_without_reviewed_rationale(self) -> None:
        fixture = BlueprintFixture(self.base)
        segment = fixture.manifest["segments"][0]
        payload = fixture.payload
        segment["spans"] = [
            {
                "id": "BP-SPAN-0001",
                "start": 0,
                "end": 1,
                "sha256": blueprint.sha256_bytes(payload[:1]),
                "classification": "NORMATIVE",
                "candidate_ids": ["BP-CAND-0001"],
                "classification_rationale": "Only the heading marker is treated as normative.",
            },
            {
                "id": "BP-SPAN-0002",
                "start": 1,
                "end": len(payload),
                "sha256": blueprint.sha256_bytes(payload[1:]),
                "classification": "CONTEXT",
                "candidate_ids": [],
                "classification_rationale": "The substantive sentence is claimed to be context only.",
            },
        ]
        fixture.manifest["candidates"][0]["source_span_ids"] = ["BP-SPAN-0001"]
        fixture.manifest["candidates"][0]["statement_sha256"] = (
            blueprint.sha256_bytes(payload[:1])
        )
        fixture.reseal()
        with self.assertRaises(blueprint.BlueprintReconciliationError):
            fixture.validate()

    def test_partition_creation_runs_structure_gate_before_fanout(self) -> None:
        sentinel = control.ContractError("fixture structure rejection")
        with mock.patch.object(
            control, "_require_repository_root", return_value=self.base
        ), mock.patch.object(
            control, "validate_blueprint_reconciliation", side_effect=sentinel
        ) as validation:
            with self.assertRaisesRegex(control.ContractError, "structure rejection"):
                control.create_partition_plan(
                    self.base,
                    self.base / "reachable.json",
                    "scripts/masterpiece/angles/manifest.json",
                    "deadbeef",
                    self.base / "prompt.txt",
                    self.base / "plan.json",
                )
        validation.assert_called_once_with(self.base, mode="structure")
        self.assertFalse((self.base / "plan.json").exists())

    def test_anchor_readiness_records_incomplete_blueprint_reason(self) -> None:
        root = self.base / "incomplete"
        root.mkdir()
        payload = b"# Blueprint\nOpen requirement.\n"
        (root / blueprint.CANONICAL_BLUEPRINT_PATH).write_bytes(payload)
        write_incomplete_manifest(root, payload)
        dispatch = {
            "mode": "fresh_sweep",
            "bounded_partition": True,
            "round_dir": str(root),
            "blueprint_review": {"fixture": "bound"},
            "qualification": {
                "recovery": False,
                "clean_source": True,
                "active_writers_declared": 0,
            },
            "source": {
                "repo_root": str(root),
                "moved": False,
                "pre_tree_fingerprint": "same",
                "post_tree_fingerprint": "same",
            },
            "incomplete_tasks": [],
        }
        with mock.patch.object(
            control,
            "validate_blueprint_review_receipt",
            return_value={
                "authorized_review_evidence_sha256": "a" * 64,
            },
        ):
            result = control._derived_anchor_readiness(
                dispatch, retired_angles_declared=False, expected_root=root
            )
        self.assertTrue(result["anchor_eligible"])
        self.assertFalse(result["anchor_preconditions_met"])
        self.assertEqual(len(result["anchor_reasons"]), 1)
        self.assertIn("remains INCOMPLETE", result["anchor_reasons"][0])

    def test_freeze_rejects_incomplete_blueprint_before_publication(self) -> None:
        root = (self.base / "freeze-root").resolve()
        root.mkdir()
        payload = b"# Blueprint\nOpen requirement.\n"
        (root / blueprint.CANONICAL_BLUEPRINT_PATH).write_bytes(payload)
        write_incomplete_manifest(root, payload)
        output = self.base / "anchor.json"
        dispatch = self.base / "dispatch.json"
        reachable = root / control.CANONICAL_REACHABLE_PATH
        prompt = self.base / "prompt.txt"
        verification = self.base / "verification.json"
        write_json(dispatch, {})
        write_json(reachable, ["BLUEPRINT.md"])
        prompt.write_text("frozen question\n")
        write_json(verification, {})
        with mock.patch.object(
            control, "_require_repository_root", return_value=root
        ), mock.patch.object(
            control, "validate_current_audit_coverage", return_value={}
        ), mock.patch.object(
            control,
            "validate_partition_dispatch",
            return_value={
                "dispatch": {},
                "blueprint_review": {
                    "authorized_review_evidence_sha256": "a" * 64,
                },
            },
        ), self.assertRaisesRegex(control.ContractError, "remains INCOMPLETE"):
            control.freeze_anchor(
                dispatch,
                reachable,
                prompt,
                verification,
                output,
                expected_root=root,
            )
        self.assertFalse(output.exists())
        self.assertFalse(Path(f"{output}.evidence").exists())

    def test_repeat_revalidates_frozen_anchor_before_comparison(self) -> None:
        dispatch_path = self.base / "dispatch.json"
        anchor_path = self.base / "anchor.json"
        write_json(dispatch_path, {key: None for key in control.PARTITION_DISPATCH_KEYS})
        write_json(anchor_path, {})
        with mock.patch.object(
            control,
            "validate_anchor",
            side_effect=control.ContractError(
                "anchor blueprint reconciliation is invalid: stale review"
            ),
        ) as validation, self.assertRaisesRegex(
            control.ContractError, "stale review"
        ):
            control.compare_repeat(dispatch_path, anchor_path)
        validation.assert_called_once()
        self.assertTrue(Path(validation.call_args.args[0]).samefile(anchor_path))


class BlueprintStructureCliProof(CheckerCliProof):
    def test_structure_rejects_unbound_source_and_is_read_only(self):
        self.blueprint_fixture()
        script = self.copy_script("blueprint_reconciliation.py")
        source = self.root / "BLUEPRINT.md"
        original = source.read_bytes()
        manifest = self.root / blueprint.CANONICAL_MANIFEST_PATH
        ledger = self.root / blueprint.CANONICAL_LEDGER_PATH
        retained = (manifest.read_bytes(), ledger.read_bytes())

        def execute():
            before = source.read_bytes()
            result = self.run_python(script, "--root", self.root, "--structure")
            self.assertEqual(source.read_bytes(), before)
            self.assertEqual((manifest.read_bytes(), ledger.read_bytes()), retained)
            return result

        self.cycle(
            "blueprint-structure", execute,
            lambda: source.write_bytes(original + b"Unbound source bytes.\n"),
            lambda: source.write_bytes(original),
            failure="FAIL: BLUEPRINT.md source identity is stale",
            success="PASS: blueprint reconciliation mode=structure status=INCOMPLETE",
        )


if __name__ == "__main__":
    unittest.main()
