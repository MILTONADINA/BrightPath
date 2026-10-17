#!/usr/bin/env python3
"""Hostile tests for the bounded Blueprint semantic-review matrix."""

from __future__ import annotations

import copy
import shutil
import tempfile
import unittest
from pathlib import Path

from . import blueprint_reconciliation as blueprint
from . import blueprint_review as review
from .test_blueprint_reconciliation import BlueprintFixture


class BlueprintReviewMatrixTests(unittest.TestCase):
    def setUp(self) -> None:
        self.base = Path(tempfile.mkdtemp(prefix="blueprint-review-matrix-"))
        self.fixture = BlueprintFixture(self.base)
        validation = blueprint.validate_repository(self.fixture.root, mode="structure")
        self.manifest_payload = self.fixture.manifest_path.read_bytes()
        self.blueprint_payload = self.fixture.payload
        self.bound = {
            item["path"]: (self.fixture.root / item["path"]).read_bytes()
            for item in validation["bound_files"]
        }
        self.subject = review.derive_subject(
            self.manifest_payload,
            self.blueprint_payload,
            bound_file_payloads=self.bound,
        )
        self.matrix = review.plan_review_matrix(self.subject)
        self.contract = "d" * 64
        self.run_nonce = "e" * 32
        self.source_head = "a" * 40
        self.source_fingerprint = "b" * 64

    def tearDown(self) -> None:
        shutil.rmtree(self.base)

    def nonce(self, index: int) -> str:
        return f"{index + 1:032x}"

    def challenges(
        self,
        citation: dict[str, str],
        *,
        objection: bool = False,
    ) -> list[dict[str, object]]:
        rows = []
        rendered_citation = dict(citation)
        for index, challenge_id in enumerate(review.CHALLENGES):
            has_objection = objection and index == 0
            rows.append({
                "id": challenge_id,
                "verdict": "OBJECTION" if has_objection else "CLEAR",
                "rationale": (
                    "The assigned evidence was challenged against this dimension "
                    "and the stated verdict follows from the cited exact unit."
                ),
                "evidence": [rendered_citation],
                "objections": ["Authority is contradicted by the assigned text."] if has_objection else [],
            })
        return rows

    def shard_artifact(
        self,
        shard: dict[str, object],
        index: int,
        *,
        objection: bool = False,
        limitation: bool = False,
        force_conclusion: str | None = None,
    ) -> dict[str, object]:
        units = {item["unit_id"]: item for item in self.subject["units"]}
        assigned = [units[unit_id] for unit_id in shard["unit_ids"]]
        reviewed_units = [
            {"unit_id": item["unit_id"], "subject_sha256": item["subject_sha256"]}
            for item in assigned
        ]
        citation = review._unit_evidence(assigned[0])[0]
        unit_reviews = []
        for unit_index, item in enumerate(assigned):
            has_objection = objection and unit_index == 0
            unit_reviews.append({
                "unit_id": item["unit_id"],
                "subject_sha256": item["subject_sha256"],
                "examined_evidence": review._unit_evidence(item),
                "verdict": "OBJECTION" if has_objection else "CONFIRMED",
                "rationale": (
                    "This exact byte-bound unit was compared with its classification, "
                    "candidate relationship, and cited authority."
                ),
                "objections": ["The unit conflicts with its claimed authoritative outcome."] if has_objection else [],
            })
        rejected = objection or limitation
        return {
            "schema_version": review.RESULT_SCHEMA_VERSION,
            "kind": review.SHARD_RESULT_KIND,
            "execution": {"nonce": self.nonce(index), "detector_contract_id": self.contract},
            "subject_id": self.subject["subject_id"],
            "matrix_id": self.matrix["matrix_id"],
            "shard_id": shard["shard_id"],
            "shard_subject_sha256": shard["subject_sha256"],
            "reviewed_units": reviewed_units,
            "challenges": self.challenges(citation, objection=objection),
            "unit_reviews": unit_reviews,
            "limitations": ["A required external authority could not be interpreted."] if limitation else [],
            "summary": "The assigned units received an exact, hostile, six-dimension semantic review.",
            "conclusion": force_conclusion or ("REJECTED" if rejected else "APPROVED"),
        }

    def parent_execution(
        self,
        *,
        role: str,
        work_id: str,
        work_subject: str,
        nonce: str,
        captured: dict[str, bytes],
        attempt: int,
        matrix: dict[str, object] | None = None,
    ) -> dict[str, object]:
        matrix = matrix or self.matrix
        return {
            "source_head": self.source_head,
            "source_fingerprint": self.source_fingerprint,
            "run_instance_nonce": self.run_nonce,
            "execution_nonce": nonce,
            "detector_contract_id": self.contract,
            "executable_sha256": "f" * 64,
            "reviewer_id": "parent-verified-fresh-hostile-reviewer",
            "process_role": role,
            "matrix_id": matrix["matrix_id"],
            "work_id": work_id,
            "work_subject_sha256": work_subject,
            "fresh_process": True,
            "exit_code": 0,
            "sealed_process_unchanged": True,
            "subject_tree_unchanged": True,
            "prompt_sha256": review.sha256_bytes(captured["prompt"]),
            "input_sha256": review.sha256_bytes(captured["input"]),
            "output_schema_sha256": review.sha256_bytes(captured["output_schema"]),
            "event_result_count": 1,
            "event_artifact_sha256": review.sha256_bytes(captured["artifact"]),
            "attempt_id": f"{attempt + 100:032x}",
            "attempt_start_sha256": f"{attempt + 200:064x}",
            "attempt_terminal_sha256": f"{attempt + 300:064x}",
        }

    def shard_bundle(
        self,
        shard: dict[str, object],
        index: int,
        *,
        objection: bool = False,
        limitation: bool = False,
    ) -> tuple[dict[str, object], dict[str, object]]:
        artifact = self.shard_artifact(
            shard, index, objection=objection, limitation=limitation
        )
        artifact_bytes = review.canonical_bytes(artifact) + b"\n"
        input_bytes = review.shard_input_bytes(
            self.manifest_payload,
            self.blueprint_payload,
            bound_file_payloads=self.bound,
            shard_id=shard["shard_id"],
        )
        schema_bytes = review.shard_result_schema_bytes()
        captured = {
            "prompt": review.shard_prompt_bytes(
                subject=self.subject,
                matrix=self.matrix,
                shard_id=shard["shard_id"],
                execution_nonce=self.nonce(index),
                detector_contract_id=self.contract,
                input_sha256=review.sha256_bytes(input_bytes),
                output_schema_sha256=review.sha256_bytes(schema_bytes),
            ),
            "input": input_bytes,
            "output_schema": schema_bytes,
            "artifact": artifact_bytes,
            "events": b'{"type":"item.completed","item":"agent_message"}\n',
            "stderr": b"",
        }
        parent = self.parent_execution(
            role="SHARD",
            work_id=shard["shard_id"],
            work_subject=shard["subject_sha256"],
            nonce=self.nonce(index),
            captured=captured,
            attempt=index,
        )
        validated = review.validate_shard_result(
            artifact,
            subject=self.subject,
            matrix=self.matrix,
            shard_id=shard["shard_id"],
            execution_nonce=self.nonce(index),
            detector_contract_id=self.contract,
        )
        return {"captured_files": captured, "parent_execution": parent}, validated

    def synthesis_bundle(
        self,
        validated: list[dict[str, object]],
        *,
        limitation: bool = False,
        finding: bool = False,
    ) -> dict[str, object]:
        index = len(self.matrix["shards"])
        nonce = self.nonce(index)
        reviewed = [
            {
                "shard_id": item["shard_id"],
                "shard_subject_sha256": item["shard_subject_sha256"],
                "result_sha256": item["result_sha256"],
            }
            for item in validated
        ]
        evidence_records = review._synthesis_evidence_records(
            subject=self.subject,
            matrix=self.matrix,
            validated_shard_results=validated,
        )
        reviewed_evidence = [
            {
                "evidence_id": item["evidence_id"],
                "evidence_sha256": item["evidence_sha256"],
            }
            for item in evidence_records
        ]
        citation = reviewed_evidence[0]
        rejected = (
            any(not item["approved"] for item in validated)
            or limitation
            or finding
        )
        artifact = {
            "schema_version": review.RESULT_SCHEMA_VERSION,
            "kind": review.SYNTHESIS_RESULT_KIND,
            "execution": {"nonce": nonce, "detector_contract_id": self.contract},
            "subject_id": self.subject["subject_id"],
            "matrix_id": self.matrix["matrix_id"],
            "reviewed_shards": reviewed,
            "reviewed_evidence": reviewed_evidence,
            "challenges": self.challenges(citation),
            "findings": ["Cross-shard authority statements contradict each other."] if finding else [],
            "limitations": ["The summaries were insufficient for a global conclusion."] if limitation else [],
            "summary": "All exact shard summaries were compared globally for contradictions and coverage gaps.",
            "conclusion": "REJECTED" if rejected else "APPROVED",
        }
        input_bytes = review.synthesis_input_bytes(
            subject=self.subject,
            matrix=self.matrix,
            validated_shard_results=validated,
        )
        schema_bytes = review.synthesis_result_schema_bytes()
        captured = {
            "prompt": review.synthesis_prompt_bytes(
                subject=self.subject,
                matrix=self.matrix,
                execution_nonce=nonce,
                detector_contract_id=self.contract,
                input_sha256=review.sha256_bytes(input_bytes),
                output_schema_sha256=review.sha256_bytes(schema_bytes),
            ),
            "input": input_bytes,
            "output_schema": schema_bytes,
            "artifact": review.canonical_bytes(artifact) + b"\n",
            "events": b'{"type":"item.completed","item":"agent_message"}\n',
            "stderr": b"",
        }
        work_subject = review.sha256_value({
            "subject_id": self.subject["subject_id"],
            "matrix_id": self.matrix["matrix_id"],
            "shards_sha256": self.matrix["shards_sha256"],
        })
        parent = self.parent_execution(
            role="SYNTHESIS",
            work_id=self.matrix["synthesis_id"],
            work_subject=work_subject,
            nonce=nonce,
            captured=captured,
            attempt=index,
        )
        return {"captured_files": captured, "parent_execution": parent}

    def calibrations(self) -> list[dict[str, object]]:
        rows = []
        for index, case in enumerate(review.calibration_case_inputs()):
            subject = review.derive_subject(
                case["manifest_payload"], case["blueprint_payload"],
                bound_file_payloads=case["bound_file_payloads"],
            )
            matrix = review.plan_review_matrix(subject)
            rows.append({
                "id": case["id"],
                "expected_shards_approved": case["expected_shards_approved"],
                "observed_shards_approved": case["expected_shards_approved"],
                "expected_approved": case["expected_approved"],
                "observed_approved": case["expected_approved"],
                "result_sha256": f"{index + 10:064x}",
                "subject_id": subject["subject_id"],
                "matrix_id": matrix["matrix_id"],
            })
        return rows

    def calibration_executions(self) -> dict[str, dict[str, object]]:
        bundles: dict[str, dict[str, object]] = {}
        base_index = len(self.matrix["shards"]) + 1
        for case_index, case in enumerate(review.calibration_case_inputs()):
            subject = review.derive_subject(
                case["manifest_payload"], case["blueprint_payload"],
                bound_file_payloads=case["bound_file_payloads"],
            )
            matrix = review.plan_review_matrix(subject)
            units = {item["unit_id"]: item for item in subject["units"]}
            shard_bundles: dict[str, dict[str, object]] = {}
            validated: list[dict[str, object]] = []
            process_index = base_index + case_index * 32
            for shard_index, shard in enumerate(matrix["shards"]):
                assigned = [units[unit_id] for unit_id in shard["unit_ids"]]
                rejected = (
                    not case["expected_shards_approved"] and shard_index == 0
                )
                citation = review._unit_evidence(assigned[0])[0]
                challenges = []
                for challenge_index, challenge_id in enumerate(review.CHALLENGES):
                    objection = rejected and challenge_index == 0
                    challenges.append({
                        "id": challenge_id,
                        "verdict": "OBJECTION" if objection else "CLEAR",
                        "rationale": "The exact calibration evidence was challenged and supports this bounded verdict.",
                        "evidence": [citation],
                        "objections": ["The planted calibration defect contradicts an approval."] if objection else [],
                    })
                unit_reviews = []
                for unit_index, unit in enumerate(assigned):
                    objection = rejected and unit_index == 0
                    unit_reviews.append({
                        "unit_id": unit["unit_id"],
                        "subject_sha256": unit["subject_sha256"],
                        "examined_evidence": review._unit_evidence(unit),
                        "verdict": "OBJECTION" if objection else "CONFIRMED",
                        "rationale": "The exact calibration unit and every linked context byte were reviewed.",
                        "objections": ["The planted defect prevents confirmation of this unit."] if objection else [],
                    })
                nonce = self.nonce(process_index + shard_index)
                artifact = {
                    "schema_version": review.RESULT_SCHEMA_VERSION,
                    "kind": review.SHARD_RESULT_KIND,
                    "execution": {"nonce": nonce, "detector_contract_id": self.contract},
                    "subject_id": subject["subject_id"],
                    "matrix_id": matrix["matrix_id"],
                    "shard_id": shard["shard_id"],
                    "shard_subject_sha256": shard["subject_sha256"],
                    "reviewed_units": [{"unit_id": unit["unit_id"], "subject_sha256": unit["subject_sha256"]} for unit in assigned],
                    "challenges": challenges,
                    "unit_reviews": unit_reviews,
                    "limitations": [],
                    "summary": "The deterministic runtime calibration shard received the full hostile review.",
                    "conclusion": "REJECTED" if rejected else "APPROVED",
                }
                input_bytes = review.shard_input_bytes(
                    case["manifest_payload"], case["blueprint_payload"],
                    bound_file_payloads=case["bound_file_payloads"],
                    shard_id=shard["shard_id"],
                )
                schema_bytes = review.shard_result_schema_bytes()
                captured = {
                    "prompt": review.shard_prompt_bytes(
                        subject=subject, matrix=matrix, shard_id=shard["shard_id"],
                        execution_nonce=nonce, detector_contract_id=self.contract,
                        input_sha256=review.sha256_bytes(input_bytes),
                        output_schema_sha256=review.sha256_bytes(schema_bytes),
                    ),
                    "input": input_bytes,
                    "output_schema": schema_bytes,
                    "artifact": review.canonical_bytes(artifact) + b"\n",
                    "events": b'{"type":"item.completed","item":"agent_message"}\n',
                    "stderr": b"",
                }
                parent = self.parent_execution(
                    role="SHARD", work_id=shard["shard_id"],
                    work_subject=shard["subject_sha256"], nonce=nonce,
                    captured=captured, attempt=process_index + shard_index,
                    matrix=matrix,
                )
                validated.append(review.validate_shard_result(
                    artifact, subject=subject, matrix=matrix,
                    shard_id=shard["shard_id"], execution_nonce=nonce,
                    detector_contract_id=self.contract,
                ))
                shard_bundles[shard["shard_id"]] = {
                    "captured_files": captured,
                    "parent_execution": parent,
                }

            synthesis_index = process_index + len(matrix["shards"])
            synthesis_nonce = self.nonce(synthesis_index)
            reviewed_shards = [{
                "shard_id": item["shard_id"],
                "shard_subject_sha256": item["shard_subject_sha256"],
                "result_sha256": item["result_sha256"],
            } for item in validated]
            synthesis_records = review._synthesis_evidence_records(
                subject=subject, matrix=matrix,
                validated_shard_results=validated,
            )
            reviewed_evidence = [{
                "evidence_id": item["evidence_id"],
                "evidence_sha256": item["evidence_sha256"],
            } for item in synthesis_records]
            synthesis_rejected = not case["expected_approved"]
            synthesis_artifact = {
                "schema_version": review.RESULT_SCHEMA_VERSION,
                "kind": review.SYNTHESIS_RESULT_KIND,
                "execution": {"nonce": synthesis_nonce, "detector_contract_id": self.contract},
                "subject_id": subject["subject_id"],
                "matrix_id": matrix["matrix_id"],
                "reviewed_shards": reviewed_shards,
                "reviewed_evidence": reviewed_evidence,
                "challenges": [
                    {
                        "id": challenge_id,
                        "verdict": "OBJECTION" if synthesis_rejected and challenge_index == 0 and case["expected_shards_approved"] else "CLEAR",
                        "rationale": "The exact cross-unit calibration evidence was compared across every bounded shard.",
                        "evidence": [reviewed_evidence[0]],
                        "objections": ["The planted cross-shard policies contradict at the terminal boundary."] if synthesis_rejected and challenge_index == 0 and case["expected_shards_approved"] else [],
                    }
                    for challenge_index, challenge_id in enumerate(review.CHALLENGES)
                ],
                "findings": ["The planted cross-shard terminal policies contradict each other."] if synthesis_rejected and case["expected_shards_approved"] else [],
                "limitations": [],
                "summary": "The complete exact calibration evidence graph was reviewed for cross-shard contradictions.",
                "conclusion": "REJECTED" if synthesis_rejected else "APPROVED",
            }
            synthesis_input = review.synthesis_input_bytes(
                subject=subject, matrix=matrix,
                validated_shard_results=validated,
            )
            synthesis_schema = review.synthesis_result_schema_bytes()
            synthesis_captured = {
                "prompt": review.synthesis_prompt_bytes(
                    subject=subject, matrix=matrix,
                    execution_nonce=synthesis_nonce,
                    detector_contract_id=self.contract,
                    input_sha256=review.sha256_bytes(synthesis_input),
                    output_schema_sha256=review.sha256_bytes(synthesis_schema),
                ),
                "input": synthesis_input,
                "output_schema": synthesis_schema,
                "artifact": review.canonical_bytes(synthesis_artifact) + b"\n",
                "events": b'{"type":"item.completed","item":"agent_message"}\n',
                "stderr": b"",
            }
            work_subject = review.sha256_value({
                "subject_id": subject["subject_id"],
                "matrix_id": matrix["matrix_id"],
                "shards_sha256": matrix["shards_sha256"],
            })
            synthesis_parent = self.parent_execution(
                role="SYNTHESIS", work_id=matrix["synthesis_id"],
                work_subject=work_subject, nonce=synthesis_nonce,
                captured=synthesis_captured, attempt=synthesis_index,
                matrix=matrix,
            )
            bundles[case["id"]] = {
                "shard_executions": shard_bundles,
                "synthesis_execution": {
                    "captured_files": synthesis_captured,
                    "parent_execution": synthesis_parent,
                },
            }
        return bundles

    def complete_evidence(
        self,
        *,
        objection_shard: int | None = None,
        limitation_shard: int | None = None,
        synthesis_limitation: bool = False,
    ) -> tuple[dict[str, dict[str, object]], dict[str, object], list[dict[str, object]]]:
        bundles: dict[str, dict[str, object]] = {}
        validated = []
        for index, shard in enumerate(self.matrix["shards"]):
            bundle, result = self.shard_bundle(
                shard,
                index,
                objection=index == objection_shard,
                limitation=index == limitation_shard,
            )
            bundles[shard["shard_id"]] = bundle
            validated.append(result)
        return bundles, self.synthesis_bundle(validated, limitation=synthesis_limitation), validated

    def build_receipt(self, **options: object) -> tuple[dict[str, object], dict[str, object], dict[str, object], dict[str, dict[str, object]]]:
        bundles, synthesis, _ = self.complete_evidence(**options)
        calibrations = self.calibration_executions()
        receipt = review.build_execution_receipt(
            manifest_payload=self.manifest_payload,
            blueprint_payload=self.blueprint_payload,
            bound_file_payloads=self.bound,
            shard_executions=bundles,
            synthesis_execution=synthesis,
            calibration_executions=calibrations,
        )
        return receipt, bundles, synthesis, calibrations

    def test_valid_matrix_is_exact_bounded_and_replay_authorizes_review(self) -> None:
        unit_ids = [unit_id for shard in self.matrix["shards"] for unit_id in shard["unit_ids"]]
        self.assertEqual(unit_ids, [unit["unit_id"] for unit in self.subject["units"]])
        self.assertEqual(len(unit_ids), len(set(unit_ids)))
        self.assertTrue(all(shard["content_bytes"] <= review.MAX_SHARD_CONTENT_BYTES for shard in self.matrix["shards"]))
        for shard in self.matrix["shards"]:
            self.assertLessEqual(
                len(review.shard_input_bytes(
                    self.manifest_payload,
                    self.blueprint_payload,
                    bound_file_payloads=self.bound,
                    shard_id=shard["shard_id"],
                )),
                review.MAX_CANONICAL_INPUT_BYTES,
            )
        receipt, bundles, synthesis, calibrations = self.build_receipt()
        replay = review.validate_execution_receipt(
            review.canonical_bytes(receipt) + b"\n",
            manifest_payload=self.manifest_payload,
            blueprint_payload=self.blueprint_payload,
            bound_file_payloads=self.bound,
            shard_executions=bundles,
            synthesis_execution=synthesis,
            calibration_executions=calibrations,
        )
        self.assertTrue(replay["approved"])
        self.assertEqual(
            replay["authorized_review_evidence_sha256"],
            review.sha256_bytes(self.bound["docs/audit/blueprint-review.json"]),
        )
        self.assertNotIn("docs/audit/blueprint-review.json", {item["path"] for item in replay["semantic_files"]})

    def test_candidate_bundle_contains_full_semantics_source_and_every_trace_identifier(self) -> None:
        unit = next(item for item in self.subject["units"] if item["kind"] == "CANDIDATE")
        self.assertEqual(unit["semantic"], self.fixture.manifest["candidates"][0])
        source_contexts = [item for item in unit["context"] if item["kind"] == "SOURCE_SPAN"]
        trace_contexts = [item for item in unit["context"] if item["kind"] == "TRACE_TARGET"]
        self.assertEqual(
            [item["declared_identifiers"][0]["identifier"] for item in source_contexts],
            self.fixture.manifest["candidates"][0]["source_span_ids"],
        )
        declared = {
            item["identifier"]
            for context in trace_contexts
            for item in context["declared_identifiers"]
        }
        candidate = self.fixture.manifest["candidates"][0]
        expected = {candidate["requirement"]["id"]}
        for key in blueprint.TRACE_ARRAY_KEYS:
            expected.update(item["id"] for item in candidate[key])
        self.assertEqual(declared, expected)
        shard = next(item for item in self.matrix["shards"] if unit["unit_id"] in item["unit_ids"])
        payload = blueprint.strict_json(
            review.shard_input_bytes(
                self.manifest_payload,
                self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_id=shard["shard_id"],
            ),
            "candidate shard input",
        )
        rendered = next(item for item in payload["units"] if item["descriptor"]["unit_id"] == unit["unit_id"])
        self.assertEqual(
            [item["descriptor"] for item in rendered["context_contents"]],
            unit["context"],
        )

    def test_separating_candidate_from_source_or_trace_bytes_cannot_approve(self) -> None:
        _, bundles, synthesis, calibrations = self.build_receipt()
        candidate_unit = next(item for item in self.subject["units"] if item["kind"] == "CANDIDATE")
        shard = next(item for item in self.matrix["shards"] if candidate_unit["unit_id"] in item["unit_ids"])
        broken = copy.deepcopy(bundles)
        captured = broken[shard["shard_id"]]["captured_files"]
        value = blueprint.strict_json(captured["input"], "candidate shard input")
        rendered = next(item for item in value["units"] if item["descriptor"]["unit_id"] == candidate_unit["unit_id"])
        rendered["context_contents"] = rendered["context_contents"][1:]
        captured["input"] = review.canonical_bytes(value) + b"\n"
        parent = broken[shard["shard_id"]]["parent_execution"]
        parent["input_sha256"] = review.sha256_bytes(captured["input"])
        parent["prompt_sha256"] = review.sha256_bytes(captured["prompt"])
        with self.assertRaisesRegex(review.BlueprintReviewError, "input"):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=broken,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )

    def test_individually_valid_swapped_trace_targets_stale_candidate_review(self) -> None:
        old_shard = self.matrix["shards"][0]
        old_artifact = self.shard_artifact(old_shard, 0)
        candidate = self.fixture.manifest["candidates"][0]
        ids = [candidate["requirement"]["id"], candidate["acceptance_criteria"][0]["id"]]
        first = self.fixture.root / "docs/architecture/swapped-a.md"
        second = self.fixture.root / "docs/architecture/swapped-b.md"
        first.write_text(f"{ids[0]} permits duplicates.\n{ids[1]} rejects duplicates.\n")
        second.write_text(f"{ids[0]} rejects duplicates.\n{ids[1]} permits duplicates.\n")
        candidate["requirement"]["path"] = "docs/architecture/swapped-a.md"
        candidate["requirement"]["sha256"] = blueprint.sha256_bytes(first.read_bytes())
        candidate["acceptance_criteria"][0]["path"] = "docs/architecture/swapped-b.md"
        candidate["acceptance_criteria"][0]["sha256"] = blueprint.sha256_bytes(second.read_bytes())
        self.fixture.refresh_review()
        validation = blueprint.validate_repository(self.fixture.root, mode="structure")
        bound = {item["path"]: (self.fixture.root / item["path"]).read_bytes() for item in validation["bound_files"]}
        subject = review.derive_subject(
            self.fixture.manifest_path.read_bytes(), self.fixture.payload,
            bound_file_payloads=bound,
        )
        matrix = review.plan_review_matrix(subject)
        candidate_unit = next(item for item in subject["units"] if item["kind"] == "CANDIDATE")
        paths = {item["path"] for item in candidate_unit["context"] if item["kind"] == "TRACE_TARGET"}
        self.assertTrue({"docs/architecture/swapped-a.md", "docs/architecture/swapped-b.md"} <= paths)
        with self.assertRaises(review.BlueprintReviewError):
            review.validate_shard_result(
                old_artifact,
                subject=subject,
                matrix=matrix,
                shard_id=matrix["shards"][0]["shard_id"],
                execution_nonce=self.nonce(0),
                detector_contract_id=self.contract,
            )

    def test_prompt_weakening_or_substitution_cannot_receive_a_receipt(self) -> None:
        _, bundles, synthesis, calibrations = self.build_receipt()
        first_id = self.matrix["shards"][0]["shard_id"]
        weakened = copy.deepcopy(bundles)
        captured = weakened[first_id]["captured_files"]
        captured["prompt"] = captured["prompt"].replace(
            b"must never be silently approved", b"may be approved"
        )
        weakened[first_id]["parent_execution"]["prompt_sha256"] = review.sha256_bytes(captured["prompt"])
        with self.assertRaisesRegex(review.BlueprintReviewError, "prompt"):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=weakened,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )

    def test_parent_verified_reviewer_cannot_equal_preparer(self) -> None:
        _, bundles, synthesis, calibrations = self.build_receipt()
        first_id = self.matrix["shards"][0]["shard_id"]
        same_actor = copy.deepcopy(bundles)
        same_actor[first_id]["parent_execution"]["reviewer_id"] = self.subject["preparer_id"]
        with self.assertRaisesRegex(review.BlueprintReviewError, "preparer"):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=same_actor,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )

    def test_bound_file_omission_extra_and_stale_bytes_fail(self) -> None:
        for mutation in ("omit", "extra", "stale"):
            bound = dict(self.bound)
            if mutation == "omit":
                bound.pop(next(iter(bound)))
            elif mutation == "extra":
                bound["docs/extra.md"] = b"unbound"
            else:
                path = next(iter(bound))
                bound[path] += b"stale"
            with self.subTest(mutation=mutation), self.assertRaises(review.BlueprintReviewError):
                review.derive_subject(self.manifest_payload, self.blueprint_payload, bound_file_payloads=bound)

    def test_unit_coverage_omission_reorder_and_stale_digest_fail(self) -> None:
        shard = self.matrix["shards"][0]
        artifact = self.shard_artifact(shard, 0)
        mutations = []
        omitted = copy.deepcopy(artifact)
        omitted["reviewed_units"] = omitted["reviewed_units"][:-1]
        mutations.append(omitted)
        if len(artifact["reviewed_units"]) > 1:
            reordered = copy.deepcopy(artifact)
            reordered["reviewed_units"][0], reordered["reviewed_units"][1] = reordered["reviewed_units"][1], reordered["reviewed_units"][0]
            mutations.append(reordered)
        stale = copy.deepcopy(artifact)
        stale["unit_reviews"][0]["subject_sha256"] = "0" * 64
        mutations.append(stale)
        for mutation in mutations:
            with self.subTest(), self.assertRaises(review.BlueprintReviewError):
                review.validate_shard_result(
                    mutation,
                    subject=self.subject,
                    matrix=self.matrix,
                    shard_id=shard["shard_id"],
                    execution_nonce=self.nonce(0),
                    detector_contract_id=self.contract,
                )

    def test_six_challenge_omission_and_reorder_fail(self) -> None:
        shard = self.matrix["shards"][0]
        for mode in ("omit", "reorder"):
            artifact = self.shard_artifact(shard, 0)
            if mode == "omit":
                artifact["challenges"] = artifact["challenges"][:-1]
            else:
                artifact["challenges"][0], artifact["challenges"][1] = artifact["challenges"][1], artifact["challenges"][0]
            with self.subTest(mode=mode), self.assertRaises(review.BlueprintReviewError):
                review.validate_shard_result(
                    artifact,
                    subject=self.subject,
                    matrix=self.matrix,
                    shard_id=shard["shard_id"],
                    execution_nonce=self.nonce(0),
                    detector_contract_id=self.contract,
                )

    def test_objection_or_limitation_is_valid_rejection_without_authorization(self) -> None:
        for option in ({"objection_shard": 0}, {"limitation_shard": 0}, {"synthesis_limitation": True}):
            receipt, _, _, _ = self.build_receipt(**option)
            with self.subTest(option=option):
                self.assertFalse(receipt["approved"])
                self.assertIsNone(receipt["authorized_review_evidence_sha256"])

    def test_model_cannot_claim_approval_over_objection_or_limitation(self) -> None:
        shard = self.matrix["shards"][0]
        for option in ({"objection": True}, {"limitation": True}):
            artifact = self.shard_artifact(shard, 0, force_conclusion="APPROVED", **option)
            with self.subTest(option=option), self.assertRaisesRegex(review.BlueprintReviewError, "conclusion"):
                review.validate_shard_result(
                    artifact,
                    subject=self.subject,
                    matrix=self.matrix,
                    shard_id=shard["shard_id"],
                    execution_nonce=self.nonce(0),
                    detector_contract_id=self.contract,
                )

    def test_always_approve_calibration_and_reordered_calibration_fail(self) -> None:
        always_approve = self.calibrations()
        always_approve[0]["observed_approved"] = True
        reordered = list(reversed(self.calibrations()))
        for value in (always_approve, reordered):
            with self.subTest(), self.assertRaises(review.BlueprintReviewError):
                review.validate_calibration_outcomes(value)

    def test_runtime_always_approve_calibration_capture_cannot_authorize(self) -> None:
        _, bundles, synthesis, calibrations = self.build_receipt()
        case_id = "CONTEXT_LAUNDERING"
        altered = copy.deepcopy(calibrations)
        first_shard_id = next(
            iter(altered[case_id]["shard_executions"])
        )
        shard_bundle = altered[case_id]["shard_executions"][first_shard_id]
        captured = shard_bundle["captured_files"]
        artifact = blueprint.strict_json(captured["artifact"], "calibration artifact")
        for challenge in artifact["challenges"]:
            challenge["verdict"] = "CLEAR"
            challenge["objections"] = []
        for unit in artifact["unit_reviews"]:
            unit["verdict"] = "CONFIRMED"
            unit["objections"] = []
        artifact["conclusion"] = "APPROVED"
        captured["artifact"] = review.canonical_bytes(artifact) + b"\n"
        shard_bundle["parent_execution"]["event_artifact_sha256"] = review.sha256_bytes(
            captured["artifact"]
        )
        with self.assertRaisesRegex(
            review.BlueprintReviewError, "calibration|input"
        ):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=bundles,
                synthesis_execution=synthesis,
                calibration_executions=altered,
            )

    def test_calibration_inputs_are_structurally_valid_and_byte_bound(self) -> None:
        cases = review.calibration_case_inputs()
        self.assertEqual(
            [
                (
                    item["id"],
                    item["expected_shards_approved"],
                    item["expected_approved"],
                )
                for item in cases
            ],
            list(review.CALIBRATION_EXPECTATIONS),
        )
        for case in cases:
            manifest = blueprint.strict_json(case["manifest_payload"], "calibration manifest")
            validation = blueprint.validate_manifest_data(
                manifest,
                case["blueprint_payload"],
                mode="structure",
                bound_file_payloads=case["bound_file_payloads"],
            )
            self.assertEqual(validation["status"], "COMPLETE")
            subject = review.derive_subject(
                case["manifest_payload"], case["blueprint_payload"],
                bound_file_payloads=case["bound_file_payloads"],
            )
            matrix = review.plan_review_matrix(subject)
            self.assertGreaterEqual(len(matrix["shards"]), 1)
            if case["id"] == "CROSS_SHARD_CONTRADICTION":
                self.assertGreater(len(matrix["shards"]), 1)
            stale = dict(case["bound_file_payloads"])
            trace_path = next(
                path
                for path in stale
                if "calibration" in path and path.endswith(".md")
                and path != blueprint.CANONICAL_LEDGER_PATH
            )
            stale[trace_path] += b"stale\n"
            with self.assertRaises(review.BlueprintReviewError):
                review.derive_subject(
                    case["manifest_payload"], case["blueprint_payload"],
                    bound_file_payloads=stale,
                )

    def test_stale_input_artifact_event_digest_and_reused_nonce_fail(self) -> None:
        _, bundles, synthesis, calibrations = self.build_receipt()
        first_id = self.matrix["shards"][0]["shard_id"]
        stale_input = copy.deepcopy(bundles)
        stale_input[first_id]["captured_files"]["input"] += b" "
        stale_artifact = copy.deepcopy(bundles)
        stale_artifact[first_id]["captured_files"]["artifact"] += b" "
        stale_event_digest = copy.deepcopy(bundles)
        stale_event_digest[first_id]["parent_execution"]["event_artifact_sha256"] = "0" * 64
        for value in (stale_input, stale_artifact, stale_event_digest):
            with self.subTest(), self.assertRaises(review.BlueprintReviewError):
                review.build_execution_receipt(
                    manifest_payload=self.manifest_payload,
                    blueprint_payload=self.blueprint_payload,
                    bound_file_payloads=self.bound,
                    shard_executions=value,
                    synthesis_execution=synthesis,
                    calibration_executions=calibrations,
                )
        reused = copy.deepcopy(synthesis)
        reused["parent_execution"]["execution_nonce"] = bundles[first_id]["parent_execution"]["execution_nonce"]
        with self.assertRaises(review.BlueprintReviewError):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=bundles,
                synthesis_execution=reused,
                calibration_executions=calibrations,
            )

    def test_synthesis_omission_reorder_and_stale_digest_fail(self) -> None:
        _, _, validated = self.complete_evidence()
        bundle = self.synthesis_bundle(validated)
        artifact = blueprint.strict_json(bundle["captured_files"]["artifact"], "synthesis artifact")
        mutations = []
        omitted = copy.deepcopy(artifact)
        omitted["reviewed_shards"] = []
        mutations.append(omitted)
        stale = copy.deepcopy(artifact)
        stale["reviewed_shards"][0]["result_sha256"] = "0" * 64
        mutations.append(stale)
        if len(artifact["reviewed_shards"]) > 1:
            reordered = copy.deepcopy(artifact)
            reordered["reviewed_shards"].reverse()
            mutations.append(reordered)
        for mutation in mutations:
            with self.subTest(), self.assertRaises(review.BlueprintReviewError):
                review.validate_synthesis_result(
                    mutation,
                    subject=self.subject,
                    matrix=self.matrix,
                    validated_shard_results=validated,
                    execution_nonce=self.nonce(len(self.matrix["shards"])),
                    detector_contract_id=self.contract,
                )

    def test_synthesis_receives_exact_unit_semantics_despite_shallow_summaries(self) -> None:
        _, _, validated = self.complete_evidence()
        payload = blueprint.strict_json(
            review.synthesis_input_bytes(
                subject=self.subject,
                matrix=self.matrix,
                validated_shard_results=validated,
            ),
            "synthesis input",
        )
        candidate = self.fixture.manifest["candidates"][0]
        record = next(
            item
            for item in payload["evidence_records"]
            if item["evidence_id"] == "UNIT:REVIEW-BP-CAND-0001"
        )
        self.assertEqual(
            record["payload"]["descriptor"]["semantic"], candidate
        )
        self.assertEqual(
            record["payload"]["review"]["rationale"],
            "This exact byte-bound unit was compared with its classification, "
            "candidate relationship, and cited authority.",
        )

        bundle = self.synthesis_bundle(validated)
        artifact = blueprint.strict_json(
            bundle["captured_files"]["artifact"], "synthesis artifact"
        )
        artifact["reviewed_evidence"] = artifact["reviewed_evidence"][:-1]
        with self.assertRaisesRegex(
            review.BlueprintReviewError, "evidence coverage"
        ):
            review.validate_synthesis_result(
                artifact,
                subject=self.subject,
                matrix=self.matrix,
                validated_shard_results=validated,
                execution_nonce=self.nonce(len(self.matrix["shards"])),
                detector_contract_id=self.contract,
            )

    def test_cross_shard_canary_calibrates_synthesis_not_local_review(self) -> None:
        calibrations = self.calibration_executions()
        bundle = calibrations["CROSS_SHARD_CONTRADICTION"]
        self.assertGreater(len(bundle["shard_executions"]), 1)
        for shard_bundle in bundle["shard_executions"].values():
            artifact = blueprint.strict_json(
                shard_bundle["captured_files"]["artifact"],
                "cross-shard calibration artifact",
            )
            self.assertEqual(artifact["conclusion"], "APPROVED")
        synthesis = blueprint.strict_json(
            bundle["synthesis_execution"]["captured_files"]["artifact"],
            "cross-shard calibration synthesis",
        )
        self.assertEqual(synthesis["conclusion"], "REJECTED")
        self.assertTrue(synthesis["findings"])

    def test_receipt_replay_rejects_tampering_duplicate_json_and_stale_source(self) -> None:
        receipt, bundles, synthesis, calibrations = self.build_receipt()
        tampered = copy.deepcopy(receipt)
        tampered["approved"] = False
        with self.assertRaises(review.BlueprintReviewError):
            review.validate_execution_receipt(
                review.canonical_bytes(tampered) + b"\n",
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=bundles,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )
        duplicate = b'{"schema_version":2,"schema_version":2}\n'
        with self.assertRaises(review.BlueprintReviewError):
            review.validate_execution_receipt(
                duplicate,
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=bundles,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )
        stale = copy.deepcopy(bundles)
        first_id = self.matrix["shards"][0]["shard_id"]
        stale[first_id]["parent_execution"]["source_fingerprint"] = "0" * 64
        with self.assertRaises(review.BlueprintReviewError):
            review.build_execution_receipt(
                manifest_payload=self.manifest_payload,
                blueprint_payload=self.blueprint_payload,
                bound_file_payloads=self.bound,
                shard_executions=stale,
                synthesis_execution=synthesis,
                calibration_executions=calibrations,
            )


if __name__ == "__main__":
    unittest.main()
