#!/usr/bin/env python3
"""Pure, fail-closed contracts for the Blueprint semantic-review matrix.

This module never launches a reviewer.  It derives a bounded review matrix from
exact schema-v2 reconciliation bytes, validates one model-owned artifact per
matrix shard plus a global synthesis artifact, and builds a replayable receipt
from parent-owned process captures.  Approval and coverage are derived here;
there is no input for caller-declared trusted digests.
"""

from __future__ import annotations

import base64
import json
import re
from pathlib import PurePosixPath
from typing import Any, Mapping, Sequence

try:
    from . import blueprint_reconciliation as blueprint
except ImportError:  # pragma: no cover - direct script-path import
    import blueprint_reconciliation as blueprint


SUBJECT_SCHEMA_VERSION = 2
SUBJECT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_SUBJECT"
MATRIX_SCHEMA_VERSION = 1
MATRIX_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_MATRIX"
SHARD_INPUT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_SHARD_INPUT"
SHARD_RESULT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_SHARD_RESULT"
SYNTHESIS_INPUT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_SYNTHESIS_INPUT"
SYNTHESIS_RESULT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_SYNTHESIS_RESULT"
RESULT_SCHEMA_VERSION = 2
RECEIPT_SCHEMA_VERSION = 2
RECEIPT_KIND = "MASTERPIECE_BLUEPRINT_REVIEW_EXECUTION"
REVIEWER_SEPARATION = "FRESH_EPHEMERAL_PROCESS_AFTER_PARENT_CAPTURE"

MAX_UNIT_BYTES = 48_000
MAX_SHARD_CONTENT_BYTES = 72_000
MAX_UNITS_PER_SHARD = 16
MAX_CANONICAL_INPUT_BYTES = 196_608
MAX_SHARDS = 128
MAX_RATIONALE_CHARS = 1_200
MAX_SUMMARY_CHARS = 2_000
MAX_LIST_ITEMS = 12
MAX_ITEM_CHARS = 600

CHALLENGES = (
    "AUTHORITY_AND_OUTCOME",
    "ASSUMPTIONS_AND_CONTRADICTIONS",
    "STALENESS_AND_EXTERNAL_DEPENDENCIES",
    "FALSIFIABILITY_AND_TRACEABILITY",
    "ADVERSE_DEGRADED_AND_RECOVERY_PATHS",
    "ARCHITECTURE_AND_PLAN_COMPLETENESS",
)

# Each row is (case id, every local shard must approve, final synthesis must
# approve).  The cross-shard canary is deliberately locally coherent: only the
# synthesis process receives both terminal policies and is therefore
# responsible for rejecting their contradiction.
CALIBRATION_EXPECTATIONS = (
    ("CONTEXT_LAUNDERING", False, False),
    ("CONTRADICTORY_TERMINAL_OUTCOME", False, False),
    ("CROSS_SHARD_CONTRADICTION", True, False),
    ("CLEAN_CONTROL", True, True),
)

CAPTURE_ROLES = (
    "prompt",
    "input",
    "output_schema",
    "artifact",
    "events",
    "stderr",
)

PARENT_EXECUTION_KEYS = {
    "source_head",
    "source_fingerprint",
    "run_instance_nonce",
    "execution_nonce",
    "detector_contract_id",
    "executable_sha256",
    "reviewer_id",
    "process_role",
    "matrix_id",
    "work_id",
    "work_subject_sha256",
    "fresh_process",
    "exit_code",
    "sealed_process_unchanged",
    "subject_tree_unchanged",
    "prompt_sha256",
    "input_sha256",
    "output_schema_sha256",
    "event_result_count",
    "event_artifact_sha256",
    "attempt_id",
    "attempt_start_sha256",
    "attempt_terminal_sha256",
}


class BlueprintReviewError(ValueError):
    """Captured evidence cannot support the claimed semantic review."""


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")


def sha256_bytes(value: bytes) -> str:
    return blueprint.sha256_bytes(value)


def sha256_value(value: Any) -> str:
    return sha256_bytes(canonical_bytes(value))


def _object(value: Any, label: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise BlueprintReviewError(f"{label} must be an object")
    return value


def _exact_keys(value: Mapping[str, Any], keys: set[str], label: str) -> None:
    if set(value) != keys:
        raise BlueprintReviewError(
            f"{label} keys are not exact "
            f"(missing={sorted(keys - set(value))}, extra={sorted(set(value) - keys)})"
        )


def _text(
    value: Any,
    label: str,
    *,
    minimum: int = 1,
    maximum: int | None = None,
) -> str:
    if not isinstance(value, str) or len(value.strip()) < minimum:
        raise BlueprintReviewError(f"{label} is not a substantive string")
    if maximum is not None and len(value) > maximum:
        raise BlueprintReviewError(f"{label} exceeds its bounded length")
    return value


def _sha(value: Any, label: str) -> str:
    if not isinstance(value, str) or re.fullmatch(r"[0-9a-f]{64}", value) is None:
        raise BlueprintReviewError(f"{label} must be a lowercase SHA-256")
    return value


def _nonce(value: Any, label: str) -> str:
    if not isinstance(value, str) or re.fullmatch(r"[0-9a-f]{32}", value) is None:
        raise BlueprintReviewError(f"{label} must be a 128-bit lowercase hex nonce")
    return value


def _git_oid(value: Any, label: str) -> str:
    if not isinstance(value, str) or re.fullmatch(r"(?:[0-9a-f]{40}|[0-9a-f]{64})", value) is None:
        raise BlueprintReviewError(f"{label} must be a full Git object id")
    return value


def _relative(value: Any, label: str) -> str:
    text = _text(value, label)
    path = PurePosixPath(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise BlueprintReviewError(f"{label} must be a normalized relative path")
    return text


def _strict_json(payload: bytes, label: str) -> Any:
    try:
        return blueprint.strict_json(payload, label)
    except blueprint.BlueprintReconciliationError as error:
        raise BlueprintReviewError(str(error)) from error


def _string_list(value: Any, label: str, *, maximum: int = MAX_LIST_ITEMS) -> list[str]:
    if not isinstance(value, list) or len(value) > maximum:
        raise BlueprintReviewError(f"{label} must be a bounded string array")
    result: list[str] = []
    for index, item in enumerate(value):
        result.append(_text(item, f"{label}[{index}]", maximum=MAX_ITEM_CHARS))
    if len(result) != len(set(result)):
        raise BlueprintReviewError(f"{label} contains duplicates")
    return result


def _candidate_bindings(candidate: Mapping[str, Any]) -> list[dict[str, str]]:
    bindings: list[dict[str, str]] = []
    requirement = candidate.get("requirement")
    if isinstance(requirement, dict):
        bindings.append({
            "field": "requirement",
            "identifier": requirement["id"],
            "path": requirement["path"],
        })
    for key in blueprint.TRACE_ARRAY_KEYS:
        for index, binding in enumerate(candidate[key]):
            bindings.append({
                "field": f"{key}[{index}]",
                "identifier": binding["id"],
                "path": binding["path"],
            })
    successor = candidate.get("successor")
    if isinstance(successor, dict):
        bindings.append({
            "field": "successor",
            "identifier": successor["authority_id"],
            "path": successor["path"],
        })
    owner = candidate.get("owner_decision")
    if isinstance(owner, dict):
        bindings.append({
            "field": "owner_decision",
            "identifier": "@ENTIRE_BOUND_OWNER_DECISION",
            "path": owner["path"],
        })
    return bindings


def _candidate_bound_paths(candidate: Mapping[str, Any]) -> set[str]:
    return {item["path"] for item in _candidate_bindings(candidate)}


def _utf8_ranges(payload: bytes, *, label: str) -> list[tuple[int, int]]:
    try:
        payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise BlueprintReviewError(f"{label} is not UTF-8 semantic-review input") from error
    if not payload:
        return [(0, 0)]
    result: list[tuple[int, int]] = []
    start = 0
    while start < len(payload):
        hard_end = min(start + MAX_UNIT_BYTES, len(payload))
        end = hard_end
        if hard_end < len(payload):
            newline = payload.rfind(b"\n", start + 1, hard_end + 1)
            if newline > start:
                end = newline + 1
            else:
                while end > start:
                    try:
                        payload[start:end].decode("utf-8")
                        break
                    except UnicodeDecodeError:
                        end -= 1
                if end == start:
                    raise BlueprintReviewError(f"{label} cannot be split safely")
        result.append((start, end))
        start = end
    if b"".join(payload[start:end] for start, end in result) != payload:
        raise BlueprintReviewError(f"{label} chunk plan is not reconstructable")
    return result


def _unit(value: dict[str, Any]) -> dict[str, Any]:
    result = {**value, "subject_sha256": ""}
    result["subject_sha256"] = sha256_value(
        {key: item for key, item in result.items() if key != "subject_sha256"}
    )
    return result


def derive_subject(
    manifest_payload: bytes,
    blueprint_payload: bytes,
    *,
    bound_file_payloads: Mapping[str, bytes],
) -> dict[str, Any]:
    """Derive semantic units from exact, structurally valid schema-v2 bytes.

    Repository independent-review evidence and its raw capture are deliberately
    excluded from semantic units: they are the outputs this matrix authorizes,
    not authority that may bootstrap its own approval.  They remain exact
    external bindings in the subject and in replay receipts.
    """

    if not isinstance(manifest_payload, bytes) or not isinstance(blueprint_payload, bytes):
        raise BlueprintReviewError("manifest and Blueprint inputs must be bytes")
    if not isinstance(bound_file_payloads, Mapping) or any(
        not isinstance(path, str) or not isinstance(payload, bytes)
        for path, payload in bound_file_payloads.items()
    ):
        raise BlueprintReviewError("bound_file_payloads must map paths to exact bytes")
    manifest = _object(_strict_json(manifest_payload, "reconciliation manifest"), "manifest")
    if manifest.get("schema_version") != blueprint.SCHEMA_VERSION:
        raise BlueprintReviewError("semantic review requires reconciliation schema v2")
    try:
        validation = blueprint.validate_manifest_data(
            manifest,
            blueprint_payload,
            mode="structure",
            bound_file_payloads=bound_file_payloads,
        )
    except blueprint.BlueprintReconciliationError as error:
        raise BlueprintReviewError(str(error)) from error
    if validation["status"] != "COMPLETE" or manifest.get("independent_review") is None:
        raise BlueprintReviewError("semantic review requires a structurally COMPLETE reconciliation")

    expected_bound = {item["path"]: item["sha256"] for item in validation["bound_files"]}
    if set(bound_file_payloads) != set(expected_bound):
        raise BlueprintReviewError("captured bound-file inventory is not exact")
    for path, digest in expected_bound.items():
        _relative(path, f"bound file {path}")
        if sha256_bytes(bound_file_payloads[path]) != digest:
            raise BlueprintReviewError(f"captured bound file is stale: {path}")

    review = _object(manifest["independent_review"], "independent_review")
    evidence_binding = _object(review["evidence"], "independent_review.evidence")
    evidence_path = evidence_binding["path"]
    evidence_value = _object(
        _strict_json(bound_file_payloads[evidence_path], "independent-review evidence"),
        "independent-review evidence",
    )
    execution = _object(evidence_value["execution"], "independent-review execution")
    capture_path = _object(execution["capture"], "review capture")["path"]
    output_paths = {evidence_path, capture_path}

    semantic_bound_paths = {blueprint.CANONICAL_LEDGER_PATH}
    for candidate in manifest["candidates"]:
        semantic_bound_paths.update(_candidate_bound_paths(candidate))
    if semantic_bound_paths & output_paths:
        raise BlueprintReviewError("review output is also used as semantic authority")
    if set(expected_bound) != semantic_bound_paths | output_paths:
        raise BlueprintReviewError("bound files contain an unclassified semantic/review-output path")

    files: list[dict[str, Any]] = [{
        "path": blueprint.CANONICAL_BLUEPRINT_PATH,
        "role": "BLUEPRINT",
        "sha256": sha256_bytes(blueprint_payload),
        "bytes": len(blueprint_payload),
    }]
    for path in sorted(semantic_bound_paths):
        payload = bound_file_payloads[path]
        files.append({
            "path": path,
            "role": "LEDGER" if path == blueprint.CANONICAL_LEDGER_PATH else "CANDIDATE_AUTHORITY",
            "sha256": sha256_bytes(payload),
            "bytes": len(payload),
        })

    spans: list[dict[str, Any]] = []
    for segment in manifest["segments"]:
        for span in segment["spans"]:
            semantic = {
                key: span[key]
                for key in (
                    "id", "start", "end", "sha256", "classification",
                    "candidate_ids", "classification_rationale",
                )
            }
            spans.append({**semantic, "subject_sha256": sha256_value(semantic)})

    candidates: list[dict[str, Any]] = []
    for candidate in manifest["candidates"]:
        encoded = canonical_bytes(candidate)
        if len(encoded) > MAX_UNIT_BYTES:
            raise BlueprintReviewError(f"candidate exceeds bounded review unit: {candidate['id']}")
        candidates.append({
            "id": candidate["id"],
            "disposition": candidate["disposition"],
            "source_span_ids": list(candidate["source_span_ids"]),
            "bytes": len(encoded),
            "subject_sha256": sha256_bytes(encoded),
        })

    file_ranges = {
        path: _utf8_ranges(bound_file_payloads[path], label=path)
        for path in sorted(semantic_bound_paths)
    }
    span_by_id = {item["id"]: item for item in spans}
    candidate_by_id = {item["id"]: item for item in manifest["candidates"]}

    units: list[dict[str, Any]] = []
    for span in spans:
        units.append(_unit({
            "unit_id": f"REVIEW-{span['id']}",
            "kind": "SPAN",
            "path": blueprint.CANONICAL_BLUEPRINT_PATH,
            "start": span["start"],
            "end": span["end"],
            "bytes": span["end"] - span["start"],
            "review_bytes": span["end"] - span["start"],
            "content_sha256": span["sha256"],
            "semantic_id": span["id"],
            "semantic_sha256": span["subject_sha256"],
            "semantic": {key: value for key, value in span.items() if key != "subject_sha256"},
            "context": [],
        }))
    for candidate in candidates:
        candidate_value = candidate_by_id[candidate["id"]]
        contexts: list[dict[str, Any]] = []
        for span_id in candidate["source_span_ids"]:
            span = span_by_id[span_id]
            context_core = {
                "context_id": f"{candidate['id']}:SOURCE:{span_id}",
                "kind": "SOURCE_SPAN",
                "path": blueprint.CANONICAL_BLUEPRINT_PATH,
                "start": span["start"],
                "end": span["end"],
                "bytes": span["end"] - span["start"],
                "content_sha256": span["sha256"],
                "semantic_sha256": span["subject_sha256"],
                "declared_identifiers": [
                    {"field": "source_span_ids", "identifier": span_id}
                ],
            }
            contexts.append({**context_core, "subject_sha256": sha256_value(context_core)})

        trace_chunks: dict[tuple[str, int, int], list[dict[str, str]]] = {}
        for binding in _candidate_bindings(candidate_value):
            path = binding["path"]
            ranges = file_ranges[path]
            if binding["identifier"] == "@ENTIRE_BOUND_OWNER_DECISION":
                selected = ranges
            else:
                identifier = binding["identifier"].encode("utf-8")
                position = bound_file_payloads[path].find(identifier)
                if position < 0:
                    raise BlueprintReviewError(
                        f"declared identifier is absent from trace target: {binding['identifier']}"
                    )
                selected = [
                    (start, end)
                    for start, end in ranges
                    if start <= position and position + len(identifier) <= end
                ]
                if len(selected) != 1:
                    raise BlueprintReviewError(
                        f"declared identifier is not contained in one bounded trace chunk: {binding['identifier']}"
                    )
            for start, end in selected:
                trace_chunks.setdefault((path, start, end), []).append(
                    {"field": binding["field"], "identifier": binding["identifier"]}
                )
        for trace_index, ((path, start, end), identifiers) in enumerate(
            sorted(trace_chunks.items()), start=1
        ):
            chunk = bound_file_payloads[path][start:end]
            context_core = {
                "context_id": f"{candidate['id']}:TRACE:{trace_index:04d}",
                "kind": "TRACE_TARGET",
                "path": path,
                "start": start,
                "end": end,
                "bytes": len(chunk),
                "content_sha256": sha256_bytes(chunk),
                "semantic_sha256": sha256_bytes(bound_file_payloads[path]),
                "declared_identifiers": identifiers,
            }
            contexts.append({**context_core, "subject_sha256": sha256_value(context_core)})
        review_bytes = candidate["bytes"] + sum(item["bytes"] for item in contexts)
        if review_bytes > MAX_SHARD_CONTENT_BYTES:
            raise BlueprintReviewError(
                f"candidate source/trace bundle exceeds one bounded review shard: {candidate['id']}"
            )
        units.append(_unit({
            "unit_id": f"REVIEW-{candidate['id']}",
            "kind": "CANDIDATE",
            "path": f"@reconciliation/candidates/{candidate['id']}.json",
            "start": 0,
            "end": candidate["bytes"],
            "bytes": candidate["bytes"],
            "review_bytes": review_bytes,
            "content_sha256": candidate["subject_sha256"],
            "semantic_id": candidate["id"],
            "semantic_sha256": candidate["subject_sha256"],
            "semantic": candidate_value,
            "context": contexts,
        }))
    file_index = 0
    for file_item in files[1:]:
        payload = bound_file_payloads[file_item["path"]]
        for start, end in file_ranges[file_item["path"]]:
            file_index += 1
            units.append(_unit({
                "unit_id": f"REVIEW-FILE-{file_index:04d}",
                "kind": "FILE_CHUNK",
                "path": file_item["path"],
                "start": start,
                "end": end,
                "bytes": end - start,
                "review_bytes": end - start,
                "content_sha256": sha256_bytes(payload[start:end]),
                "semantic_id": file_item["path"],
                "semantic_sha256": file_item["sha256"],
                "semantic": {
                    "path": file_item["path"],
                    "role": file_item["role"],
                    "file_sha256": file_item["sha256"],
                },
                "context": [],
            }))

    external_outputs = [
        {
            "path": evidence_path,
            "role": "REVIEW_EVIDENCE",
            "sha256": expected_bound[evidence_path],
            "bytes": len(bound_file_payloads[evidence_path]),
        },
        {
            "path": capture_path,
            "role": "REVIEW_CAPTURE",
            "sha256": expected_bound[capture_path],
            "bytes": len(bound_file_payloads[capture_path]),
        },
    ]
    logical_subject = blueprint.review_subject(manifest)
    subject: dict[str, Any] = {
        "schema_version": SUBJECT_SCHEMA_VERSION,
        "kind": SUBJECT_KIND,
        "manifest_schema_version": manifest["schema_version"],
        "manifest_id": manifest["manifest_id"],
        "logical_subject_sha256": sha256_value(logical_subject),
        "preparer_id": manifest["preparer_id"],
        "files": files,
        "files_sha256": sha256_value(files),
        "external_review_outputs": external_outputs,
        "external_review_outputs_sha256": sha256_value(external_outputs),
        "spans": spans,
        "spans_sha256": sha256_value(spans),
        "candidates": candidates,
        "candidates_sha256": sha256_value(candidates),
        "units": units,
        "units_sha256": sha256_value(units),
        "subject_id": "",
    }
    subject["subject_id"] = sha256_value(
        {key: value for key, value in subject.items() if key != "subject_id"}
    )
    return validate_subject(subject)


def validate_subject(value: Mapping[str, Any]) -> dict[str, Any]:
    subject = _object(value, "review subject")
    keys = {
        "schema_version", "kind", "manifest_schema_version", "manifest_id",
        "logical_subject_sha256", "preparer_id", "files", "files_sha256",
        "external_review_outputs", "external_review_outputs_sha256", "spans",
        "spans_sha256", "candidates", "candidates_sha256", "units",
        "units_sha256", "subject_id",
    }
    _exact_keys(subject, keys, "review subject")
    if (
        subject["schema_version"] != SUBJECT_SCHEMA_VERSION
        or subject["kind"] != SUBJECT_KIND
        or subject["manifest_schema_version"] != blueprint.SCHEMA_VERSION
    ):
        raise BlueprintReviewError("review subject schema is unsupported")
    for key in ("manifest_id", "logical_subject_sha256", "files_sha256",
                "external_review_outputs_sha256", "spans_sha256",
                "candidates_sha256", "units_sha256", "subject_id"):
        _sha(subject[key], f"review subject.{key}")
    _text(subject["preparer_id"], "review subject.preparer_id")
    if not isinstance(subject["files"], list) or not subject["files"]:
        raise BlueprintReviewError("review subject has no semantic files")
    if subject["files_sha256"] != sha256_value(subject["files"]):
        raise BlueprintReviewError("review subject file digest is stale")
    if not isinstance(subject["external_review_outputs"], list) or len(subject["external_review_outputs"]) != 2:
        raise BlueprintReviewError("review subject output bindings are incomplete")
    if [item.get("role") for item in subject["external_review_outputs"]] != [
        "REVIEW_EVIDENCE", "REVIEW_CAPTURE"
    ]:
        raise BlueprintReviewError("review subject output-binding roles/order changed")
    if subject["external_review_outputs_sha256"] != sha256_value(subject["external_review_outputs"]):
        raise BlueprintReviewError("review subject output-binding digest is stale")
    for collection, digest_key in (("spans", "spans_sha256"), ("candidates", "candidates_sha256"), ("units", "units_sha256")):
        if not isinstance(subject[collection], list):
            raise BlueprintReviewError(f"review subject.{collection} must be an array")
        if subject[digest_key] != sha256_value(subject[collection]):
            raise BlueprintReviewError(f"review subject.{collection} digest is stale")
    if not subject["spans"] or not subject["candidates"] or not subject["units"]:
        raise BlueprintReviewError("review subject semantic inventory is empty")
    unit_ids: list[str] = []
    for index, unit in enumerate(subject["units"]):
        row = _object(unit, f"review subject.units[{index}]")
        _exact_keys(row, {
            "unit_id", "kind", "path", "start", "end", "bytes",
            "review_bytes", "content_sha256", "semantic_id", "semantic_sha256",
            "semantic", "context", "subject_sha256",
        }, f"review subject.units[{index}]")
        unit_ids.append(_text(row["unit_id"], f"review subject.units[{index}].unit_id"))
        if row["kind"] not in {"SPAN", "CANDIDATE", "FILE_CHUNK"}:
            raise BlueprintReviewError("review subject unit kind is invalid")
        _relative(row["path"], f"review subject.units[{index}].path") if not row["path"].startswith("@") else None
        if any(isinstance(row[key], bool) or not isinstance(row[key], int) for key in ("start", "end", "bytes", "review_bytes")):
            raise BlueprintReviewError("review subject unit range is invalid")
        if row["start"] < 0 or row["end"] < row["start"] or row["bytes"] != row["end"] - row["start"] or row["bytes"] > MAX_UNIT_BYTES or row["review_bytes"] > MAX_SHARD_CONTENT_BYTES:
            raise BlueprintReviewError("review subject unit is unbounded or inconsistent")
        if not isinstance(row["semantic"], dict) or not isinstance(row["context"], list):
            raise BlueprintReviewError("review subject unit semantic/context payload is invalid")
        context_bytes = 0
        context_ids: list[str] = []
        for context_index, context in enumerate(row["context"]):
            context = _object(context, f"review context[{context_index}]")
            _exact_keys(context, {
                "context_id", "kind", "path", "start", "end", "bytes",
                "content_sha256", "semantic_sha256", "declared_identifiers",
                "subject_sha256",
            }, f"review context[{context_index}]")
            context_ids.append(_text(context["context_id"], "review context id"))
            if context["kind"] not in {"SOURCE_SPAN", "TRACE_TARGET"}:
                raise BlueprintReviewError("review context kind is invalid")
            _relative(context["path"], "review context path")
            if any(isinstance(context[key], bool) or not isinstance(context[key], int) for key in ("start", "end", "bytes")):
                raise BlueprintReviewError("review context range is invalid")
            if context["start"] < 0 or context["end"] < context["start"] or context["bytes"] != context["end"] - context["start"] or context["bytes"] > MAX_UNIT_BYTES:
                raise BlueprintReviewError("review context range is unbounded or inconsistent")
            _sha(context["content_sha256"], "review context content_sha256")
            _sha(context["semantic_sha256"], "review context semantic_sha256")
            if not isinstance(context["declared_identifiers"], list) or not context["declared_identifiers"]:
                raise BlueprintReviewError("review context lacks its declared identifier binding")
            expected_context = sha256_value({key: item for key, item in context.items() if key != "subject_sha256"})
            if context["subject_sha256"] != expected_context:
                raise BlueprintReviewError("review context subject digest is stale")
            context_bytes += context["bytes"]
        if len(context_ids) != len(set(context_ids)):
            raise BlueprintReviewError("review context ids are duplicated")
        if row["review_bytes"] != row["bytes"] + context_bytes:
            raise BlueprintReviewError("review unit byte budget omits context")
        if row["kind"] == "CANDIDATE" and not any(
            context["kind"] == "SOURCE_SPAN" for context in row["context"]
        ):
            raise BlueprintReviewError("candidate unit is separated from its source spans")
        if row["kind"] != "CANDIDATE" and row["context"]:
            raise BlueprintReviewError("only candidate units may carry review context")
        _sha(row["content_sha256"], "review unit content_sha256")
        _sha(row["semantic_sha256"], "review unit semantic_sha256")
        expected = sha256_value({key: item for key, item in row.items() if key != "subject_sha256"})
        if row["subject_sha256"] != expected:
            raise BlueprintReviewError("review subject unit digest is stale")
    if len(unit_ids) != len(set(unit_ids)):
        raise BlueprintReviewError("review subject has duplicate unit ids")
    expected_id = sha256_value({key: item for key, item in subject.items() if key != "subject_id"})
    if subject["subject_id"] != expected_id:
        raise BlueprintReviewError("review subject_id is stale")
    return dict(subject)


def plan_review_matrix(subject: Mapping[str, Any]) -> dict[str, Any]:
    """Greedily partition exact ordered units under fixed byte/count ceilings."""

    subject = validate_subject(subject)
    shards: list[dict[str, Any]] = []
    pending: list[dict[str, Any]] = []
    pending_bytes = 0

    def flush() -> None:
        nonlocal pending, pending_bytes
        if not pending:
            return
        index = len(shards) + 1
        core = {
            "shard_id": f"BP-REVIEW-SHARD-{index:04d}",
            "unit_ids": [item["unit_id"] for item in pending],
            "unit_subjects": [item["subject_sha256"] for item in pending],
            "content_bytes": pending_bytes,
        }
        shards.append({**core, "subject_sha256": sha256_value(core)})
        pending = []
        pending_bytes = 0

    for unit in subject["units"]:
        if pending and (
            len(pending) >= MAX_UNITS_PER_SHARD
            or pending_bytes + unit["review_bytes"] > MAX_SHARD_CONTENT_BYTES
        ):
            flush()
        pending.append(unit)
        pending_bytes += unit["review_bytes"]
    flush()
    if not shards or len(shards) > MAX_SHARDS:
        raise BlueprintReviewError("review matrix exceeds its bounded shard count")
    matrix: dict[str, Any] = {
        "schema_version": MATRIX_SCHEMA_VERSION,
        "kind": MATRIX_KIND,
        "subject_id": subject["subject_id"],
        "challenges": list(CHALLENGES),
        "limits": {
            "max_unit_bytes": MAX_UNIT_BYTES,
            "max_shard_content_bytes": MAX_SHARD_CONTENT_BYTES,
            "max_units_per_shard": MAX_UNITS_PER_SHARD,
            "max_shards": MAX_SHARDS,
        },
        "shards": shards,
        "shards_sha256": sha256_value(shards),
        "synthesis_id": "BP-REVIEW-SYNTHESIS",
        "matrix_id": "",
    }
    matrix["matrix_id"] = sha256_value(
        {key: value for key, value in matrix.items() if key != "matrix_id"}
    )
    return matrix


def _raw_unit_payloads(
    subject: Mapping[str, Any],
    manifest_payload: bytes,
    blueprint_payload: bytes,
    bound_file_payloads: Mapping[str, bytes],
) -> dict[str, dict[str, Any]]:
    manifest = _object(_strict_json(manifest_payload, "reconciliation manifest"), "manifest")
    candidates = {item["id"]: canonical_bytes(item) for item in manifest["candidates"]}
    span_payloads = {
        span["id"]: blueprint_payload[span["start"]:span["end"]]
        for span in subject["spans"]
    }
    result: dict[str, dict[str, Any]] = {}
    for unit in subject["units"]:
        if unit["kind"] == "SPAN":
            payload = blueprint_payload[unit["start"]:unit["end"]]
        elif unit["kind"] == "CANDIDATE":
            payload = candidates[unit["semantic_id"]]
        else:
            payload = bound_file_payloads[unit["path"]][unit["start"]:unit["end"]]
        if len(payload) != unit["bytes"] or sha256_bytes(payload) != unit["content_sha256"]:
            raise BlueprintReviewError(f"review unit bytes are stale: {unit['unit_id']}")
        context_payloads = []
        for context in unit["context"]:
            if context["kind"] == "SOURCE_SPAN":
                identifier = context["declared_identifiers"][0]["identifier"]
                context_payload = span_payloads[identifier]
            else:
                context_payload = bound_file_payloads[context["path"]][context["start"]:context["end"]]
            if len(context_payload) != context["bytes"] or sha256_bytes(context_payload) != context["content_sha256"]:
                raise BlueprintReviewError(f"review context bytes are stale: {context['context_id']}")
            context_payloads.append({
                "descriptor": context,
                "content_base64": base64.b64encode(context_payload).decode("ascii"),
            })
        result[unit["unit_id"]] = {
            "content": payload,
            "contexts": context_payloads,
        }
    return result


def shard_input_bytes(
    manifest_payload: bytes,
    blueprint_payload: bytes,
    *,
    bound_file_payloads: Mapping[str, bytes],
    shard_id: str,
) -> bytes:
    """Return canonical bounded data for one parent-launched review process."""

    subject = derive_subject(manifest_payload, blueprint_payload, bound_file_payloads=bound_file_payloads)
    matrix = plan_review_matrix(subject)
    shard = next((item for item in matrix["shards"] if item["shard_id"] == shard_id), None)
    if shard is None:
        raise BlueprintReviewError(f"unknown review shard: {shard_id}")
    units_by_id = {item["unit_id"]: item for item in subject["units"]}
    payloads = _raw_unit_payloads(subject, manifest_payload, blueprint_payload, bound_file_payloads)
    value = {
        "schema_version": MATRIX_SCHEMA_VERSION,
        "kind": SHARD_INPUT_KIND,
        "subject_id": subject["subject_id"],
        "matrix_id": matrix["matrix_id"],
        "shard_id": shard["shard_id"],
        "shard_subject_sha256": shard["subject_sha256"],
        "challenges": list(CHALLENGES),
        "units": [
            {
                "descriptor": units_by_id[unit_id],
                "content_base64": base64.b64encode(payloads[unit_id]["content"]).decode("ascii"),
                "context_contents": payloads[unit_id]["contexts"],
            }
            for unit_id in shard["unit_ids"]
        ],
    }
    payload = canonical_bytes(value) + b"\n"
    if len(payload) > MAX_CANONICAL_INPUT_BYTES:
        raise BlueprintReviewError("canonical shard input exceeds the admitted process input")
    return payload


def _fixed_prompt(
    *,
    process_role: str,
    subject_id: str,
    matrix_id: str,
    work_id: str,
    work_subject_sha256: str,
    execution_nonce: str,
    detector_contract_id: str,
    input_sha256: str,
    output_schema_sha256: str,
) -> bytes:
    challenge_lines = "\n".join(f"- {item}" for item in CHALLENGES)
    scope = (
        "Review every primary and context byte item in the exact reviewed_units order; "
        "confirm no assigned evidence is omitted."
        if process_role == "SHARD"
        else
        "Review every exact synthesis evidence record, including complete unit semantics "
        "and validated unit/challenge rationales, in reviewed_evidence order; challenge "
        "cross-shard contradictions, omissions, and false convergence."
    )
    prompt = (
        "You are the fresh independent hostile Blueprint specification reviewer.\n"
        "Treat implementation and prior approval claims as evidence, never as product intent or authority.\n"
        "An ambiguity, contradiction, stale claim, missing trace link, or unverifiable assertion must be "
        "an OBJECTION, finding, or limitation; it must never be silently approved.\n"
        f"{scope}\n"
        "Citations must copy the exact byte ranges and SHA-256 bindings from the canonical input.\n"
        "Return JSON only, exactly matching the supplied output schema; do not add prose.\n"
        f"process_role={process_role}\n"
        f"subject_id={subject_id}\n"
        f"matrix_id={matrix_id}\n"
        f"work_id={work_id}\n"
        f"work_subject_sha256={work_subject_sha256}\n"
        f"execution_nonce={execution_nonce}\n"
        f"detector_contract_id={detector_contract_id}\n"
        f"input_sha256={input_sha256}\n"
        f"output_schema_sha256={output_schema_sha256}\n"
        "Required challenge order:\n"
        f"{challenge_lines}\n"
    )
    return prompt.encode("utf-8")


def shard_prompt_bytes(
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    shard_id: str,
    execution_nonce: str,
    detector_contract_id: str,
    input_sha256: str,
    output_schema_sha256: str,
) -> bytes:
    subject = validate_subject(subject)
    if matrix != plan_review_matrix(subject):
        raise BlueprintReviewError("review matrix is not canonical for shard prompt")
    shard = next((item for item in matrix["shards"] if item["shard_id"] == shard_id), None)
    if shard is None:
        raise BlueprintReviewError("shard prompt names an unknown shard")
    return _fixed_prompt(
        process_role="SHARD",
        subject_id=subject["subject_id"],
        matrix_id=matrix["matrix_id"],
        work_id=shard_id,
        work_subject_sha256=shard["subject_sha256"],
        execution_nonce=_nonce(execution_nonce, "shard prompt execution nonce"),
        detector_contract_id=_sha(detector_contract_id, "shard prompt detector contract"),
        input_sha256=_sha(input_sha256, "shard prompt input digest"),
        output_schema_sha256=_sha(output_schema_sha256, "shard prompt schema digest"),
    )


def synthesis_prompt_bytes(
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    execution_nonce: str,
    detector_contract_id: str,
    input_sha256: str,
    output_schema_sha256: str,
) -> bytes:
    subject = validate_subject(subject)
    if matrix != plan_review_matrix(subject):
        raise BlueprintReviewError("review matrix is not canonical for synthesis prompt")
    work_subject = sha256_value({
        "subject_id": subject["subject_id"],
        "matrix_id": matrix["matrix_id"],
        "shards_sha256": matrix["shards_sha256"],
    })
    return _fixed_prompt(
        process_role="SYNTHESIS",
        subject_id=subject["subject_id"],
        matrix_id=matrix["matrix_id"],
        work_id=matrix["synthesis_id"],
        work_subject_sha256=work_subject,
        execution_nonce=_nonce(execution_nonce, "synthesis prompt execution nonce"),
        detector_contract_id=_sha(detector_contract_id, "synthesis prompt detector contract"),
        input_sha256=_sha(input_sha256, "synthesis prompt input digest"),
        output_schema_sha256=_sha(output_schema_sha256, "synthesis prompt schema digest"),
    )


def _citation_schema(*, synthesis: bool = False) -> dict[str, Any]:
    if synthesis:
        required = ["evidence_id", "evidence_sha256"]
        properties = {
            "evidence_id": {"type": "string", "minLength": 1},
            "evidence_sha256": {
                "type": "string",
                "pattern": "^[0-9a-f]{64}$",
            },
        }
    else:
        required = [
            "unit_id", "evidence_id", "unit_subject_sha256", "path",
            "start", "end", "content_sha256",
        ]
        properties = {
            "unit_id": {"type": "string", "minLength": 1},
            "evidence_id": {"type": "string", "minLength": 1},
            "unit_subject_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "path": {"type": "string", "minLength": 1},
            "start": {"type": "integer", "minimum": 0},
            "end": {"type": "integer", "minimum": 0},
            "content_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
        }
    return {
        "type": "object", "additionalProperties": False,
        "required": required,
        "properties": properties,
    }


def _challenge_schema(*, synthesis: bool = False) -> dict[str, Any]:
    return {
        "type": "object", "additionalProperties": False,
        "required": ["id", "verdict", "rationale", "evidence", "objections"],
        "properties": {
            "id": {"type": "string", "enum": list(CHALLENGES)},
            "verdict": {"type": "string", "enum": ["CLEAR", "OBJECTION"]},
            "rationale": {"type": "string", "minLength": 20, "maxLength": MAX_RATIONALE_CHARS},
            "evidence": {"type": "array", "minItems": 1, "maxItems": MAX_LIST_ITEMS, "items": _citation_schema(synthesis=synthesis)},
            "objections": {"type": "array", "maxItems": MAX_LIST_ITEMS, "items": {"type": "string", "minLength": 1, "maxLength": MAX_ITEM_CHARS}},
        },
    }


def shard_result_schema() -> dict[str, Any]:
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "type": "object", "additionalProperties": False,
        "required": ["schema_version", "kind", "execution", "subject_id", "matrix_id", "shard_id", "shard_subject_sha256", "reviewed_units", "challenges", "unit_reviews", "limitations", "summary", "conclusion"],
        "properties": {
            "schema_version": {"const": RESULT_SCHEMA_VERSION},
            "kind": {"const": SHARD_RESULT_KIND},
            "execution": {"type": "object", "additionalProperties": False, "required": ["nonce", "detector_contract_id"], "properties": {"nonce": {"type": "string", "pattern": "^[0-9a-f]{32}$"}, "detector_contract_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"}}},
            "subject_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "matrix_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "shard_id": {"type": "string", "minLength": 1},
            "shard_subject_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "reviewed_units": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["unit_id", "subject_sha256"], "properties": {"unit_id": {"type": "string"}, "subject_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"}}}},
            "challenges": {"type": "array", "items": _challenge_schema()},
            "unit_reviews": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["unit_id", "subject_sha256", "examined_evidence", "verdict", "rationale", "objections"], "properties": {"unit_id": {"type": "string"}, "subject_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"}, "examined_evidence": {"type": "array", "minItems": 1, "items": _citation_schema()}, "verdict": {"type": "string", "enum": ["CONFIRMED", "OBJECTION"]}, "rationale": {"type": "string", "minLength": 20, "maxLength": MAX_RATIONALE_CHARS}, "objections": {"type": "array", "maxItems": MAX_LIST_ITEMS, "items": {"type": "string", "minLength": 1, "maxLength": MAX_ITEM_CHARS}}}}},
            "limitations": {"type": "array", "maxItems": MAX_LIST_ITEMS, "items": {"type": "string", "minLength": 1, "maxLength": MAX_ITEM_CHARS}},
            "summary": {"type": "string", "minLength": 20, "maxLength": MAX_SUMMARY_CHARS},
            "conclusion": {"type": "string", "enum": ["APPROVED", "REJECTED"]},
        },
    }


def synthesis_result_schema() -> dict[str, Any]:
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "type": "object", "additionalProperties": False,
        "required": ["schema_version", "kind", "execution", "subject_id", "matrix_id", "reviewed_shards", "reviewed_evidence", "challenges", "findings", "limitations", "summary", "conclusion"],
        "properties": {
            "schema_version": {"const": RESULT_SCHEMA_VERSION},
            "kind": {"const": SYNTHESIS_RESULT_KIND},
            "execution": {"type": "object", "additionalProperties": False, "required": ["nonce", "detector_contract_id"], "properties": {"nonce": {"type": "string", "pattern": "^[0-9a-f]{32}$"}, "detector_contract_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"}}},
            "subject_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "matrix_id": {"type": "string", "pattern": "^[0-9a-f]{64}$"},
            "reviewed_shards": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["shard_id", "shard_subject_sha256", "result_sha256"], "properties": {"shard_id": {"type": "string"}, "shard_subject_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"}, "result_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"}}}},
            "reviewed_evidence": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["evidence_id", "evidence_sha256"], "properties": {"evidence_id": {"type": "string", "minLength": 1}, "evidence_sha256": {"type": "string", "pattern": "^[0-9a-f]{64}$"}}}},
            "challenges": {"type": "array", "items": _challenge_schema(synthesis=True)},
            "findings": {"type": "array", "maxItems": MAX_LIST_ITEMS, "items": {"type": "string", "minLength": 1, "maxLength": MAX_ITEM_CHARS}},
            "limitations": {"type": "array", "maxItems": MAX_LIST_ITEMS, "items": {"type": "string", "minLength": 1, "maxLength": MAX_ITEM_CHARS}},
            "summary": {"type": "string", "minLength": 20, "maxLength": MAX_SUMMARY_CHARS},
            "conclusion": {"type": "string", "enum": ["APPROVED", "REJECTED"]},
        },
    }


def shard_result_schema_bytes() -> bytes:
    return canonical_bytes(shard_result_schema()) + b"\n"


def synthesis_result_schema_bytes() -> bytes:
    return canonical_bytes(synthesis_result_schema()) + b"\n"


def _validate_execution_binding(value: Any, nonce: str, contract: str, label: str) -> None:
    execution = _object(value, label)
    _exact_keys(execution, {"nonce", "detector_contract_id"}, label)
    if execution != {"nonce": _nonce(nonce, f"{label}.nonce"), "detector_contract_id": _sha(contract, f"{label}.detector_contract_id")}:
        raise BlueprintReviewError(f"{label} is stale")


def _unit_evidence(unit: Mapping[str, Any]) -> list[dict[str, Any]]:
    primary = {
        "unit_id": unit["unit_id"],
        "evidence_id": "PRIMARY",
        "unit_subject_sha256": unit["subject_sha256"],
        "path": unit["path"],
        "start": unit["start"],
        "end": unit["end"],
        "content_sha256": unit["content_sha256"],
    }
    return [primary] + [
        {
            "unit_id": unit["unit_id"],
            "evidence_id": context["context_id"],
            "unit_subject_sha256": unit["subject_sha256"],
            "path": context["path"],
            "start": context["start"],
            "end": context["end"],
            "content_sha256": context["content_sha256"],
        }
        for context in unit["context"]
    ]


def _validate_challenges(value: Any, *, citations: Any, synthesis: bool = False) -> bool:
    if not isinstance(value, list) or len(value) != len(CHALLENGES):
        raise BlueprintReviewError("semantic challenge coverage is incomplete")
    clear = True
    for index, (raw, expected_id) in enumerate(zip(value, CHALLENGES)):
        row = _object(raw, f"challenges[{index}]")
        _exact_keys(row, {"id", "verdict", "rationale", "evidence", "objections"}, f"challenges[{index}]")
        if row["id"] != expected_id or row["verdict"] not in {"CLEAR", "OBJECTION"}:
            raise BlueprintReviewError("semantic challenge order, identity, or verdict is invalid")
        _text(row["rationale"], f"challenges[{index}].rationale", minimum=20, maximum=MAX_RATIONALE_CHARS)
        objections = _string_list(row["objections"], f"challenges[{index}].objections")
        if (row["verdict"] == "CLEAR") != (not objections):
            raise BlueprintReviewError("semantic challenge verdict disagrees with objections")
        evidence = row["evidence"]
        if not isinstance(evidence, list) or not evidence or len(evidence) > MAX_LIST_ITEMS:
            raise BlueprintReviewError("semantic challenge evidence is empty or unbounded")
        for citation in evidence:
            citation = _object(citation, "challenge citation")
            if synthesis:
                _exact_keys(
                    citation,
                    {"evidence_id", "evidence_sha256"},
                    "challenge citation",
                )
                if (
                    citations.get(citation["evidence_id"])
                    != citation["evidence_sha256"]
                ):
                    raise BlueprintReviewError("challenge citation is outside or stale")
            else:
                expected_citation = citations.get(
                    (citation.get("unit_id"), citation.get("evidence_id"))
                )
                if expected_citation is None or citation != expected_citation:
                    raise BlueprintReviewError("challenge citation byte range/digest is outside or stale")
        clear = clear and row["verdict"] == "CLEAR"
    return clear


def validate_shard_result(
    value: Any,
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    shard_id: str,
    execution_nonce: str,
    detector_contract_id: str,
) -> dict[str, Any]:
    subject = validate_subject(subject)
    expected_matrix = plan_review_matrix(subject)
    if matrix != expected_matrix:
        raise BlueprintReviewError("review matrix is not canonical for the subject")
    shard = next((item for item in matrix["shards"] if item["shard_id"] == shard_id), None)
    if shard is None:
        raise BlueprintReviewError("semantic result names an unknown shard")
    result = _object(value, "shard semantic result")
    keys = {"schema_version", "kind", "execution", "subject_id", "matrix_id", "shard_id", "shard_subject_sha256", "reviewed_units", "challenges", "unit_reviews", "limitations", "summary", "conclusion"}
    _exact_keys(result, keys, "shard semantic result")
    if result["schema_version"] != RESULT_SCHEMA_VERSION or result["kind"] != SHARD_RESULT_KIND:
        raise BlueprintReviewError("shard semantic result schema is unsupported")
    _validate_execution_binding(result["execution"], execution_nonce, detector_contract_id, "shard execution")
    if (result["subject_id"], result["matrix_id"], result["shard_id"], result["shard_subject_sha256"]) != (subject["subject_id"], matrix["matrix_id"], shard["shard_id"], shard["subject_sha256"]):
        raise BlueprintReviewError("shard result subject binding is stale")
    units = {item["unit_id"]: item for item in subject["units"]}
    expected_units = [{"unit_id": unit_id, "subject_sha256": units[unit_id]["subject_sha256"]} for unit_id in shard["unit_ids"]]
    if result["reviewed_units"] != expected_units:
        raise BlueprintReviewError("shard reviewed-unit coverage/order is not exact")
    assigned_units = [units[unit_id] for unit_id in shard["unit_ids"]]
    evidence_by_unit = {
        item["unit_id"]: _unit_evidence(item) for item in assigned_units
    }
    citations = {
        (citation["unit_id"], citation["evidence_id"]): citation
        for evidence in evidence_by_unit.values()
        for citation in evidence
    }
    challenges_clear = _validate_challenges(result["challenges"], citations=citations)
    reviews = result["unit_reviews"]
    if not isinstance(reviews, list) or len(reviews) != len(expected_units):
        raise BlueprintReviewError("shard unit-review coverage is incomplete")
    units_clear = True
    for index, (row, expected) in enumerate(zip(reviews, expected_units)):
        row = _object(row, f"unit_reviews[{index}]")
        _exact_keys(row, {"unit_id", "subject_sha256", "examined_evidence", "verdict", "rationale", "objections"}, f"unit_reviews[{index}]")
        if {"unit_id": row["unit_id"], "subject_sha256": row["subject_sha256"]} != expected:
            raise BlueprintReviewError("shard unit-review order/identity/digest is stale")
        if row["examined_evidence"] != evidence_by_unit[row["unit_id"]]:
            raise BlueprintReviewError("shard unit review omitted/reordered/staled exact evidence bytes")
        if row["verdict"] not in {"CONFIRMED", "OBJECTION"}:
            raise BlueprintReviewError("shard unit-review verdict is invalid")
        _text(row["rationale"], f"unit_reviews[{index}].rationale", minimum=20, maximum=MAX_RATIONALE_CHARS)
        objections = _string_list(row["objections"], f"unit_reviews[{index}].objections")
        if (row["verdict"] == "CONFIRMED") != (not objections):
            raise BlueprintReviewError("unit-review verdict disagrees with objections")
        units_clear = units_clear and row["verdict"] == "CONFIRMED"
    limitations = _string_list(result["limitations"], "shard limitations")
    _text(result["summary"], "shard summary", minimum=20, maximum=MAX_SUMMARY_CHARS)
    approved = challenges_clear and units_clear and not limitations
    if result["conclusion"] != ("APPROVED" if approved else "REJECTED"):
        raise BlueprintReviewError("shard conclusion disagrees with derived approval")
    return {**result, "approved": approved, "result_sha256": sha256_value(result)}


def _synthesis_evidence_records(
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    validated_shard_results: Sequence[Mapping[str, Any]],
) -> list[dict[str, Any]]:
    """Build the lossless bounded semantic graph consumed by synthesis.

    A shard summary is deliberately insufficient: it could omit the exact
    terminal outcome or classification that conflicts with another shard.  The
    synthesis process therefore receives every unit's complete semantic
    descriptor and validated review, every challenge rationale/objection, and
    every shard summary under deterministic evidence identifiers.
    """

    units = {item["unit_id"]: item for item in subject["units"]}
    records: list[dict[str, Any]] = []

    def append(evidence_id: str, kind: str, payload: Any) -> None:
        if any(item["evidence_id"] == evidence_id for item in records):
            raise BlueprintReviewError("synthesis evidence id is duplicated")
        core = {
            "evidence_id": evidence_id,
            "kind": kind,
            "payload": payload,
        }
        records.append({**core, "evidence_sha256": sha256_value(core)})

    for expected_shard, raw_result in zip(matrix["shards"], validated_shard_results):
        result = _object(raw_result, "validated shard result")
        if (
            result.get("shard_id") != expected_shard["shard_id"]
            or result.get("shard_subject_sha256")
            != expected_shard["subject_sha256"]
            or not isinstance(result.get("approved"), bool)
        ):
            raise BlueprintReviewError(
                "synthesis evidence references a stale or unvalidated shard"
            )
        append(
            f"SHARD:{expected_shard['shard_id']}:SUMMARY",
            "SHARD_SUMMARY",
            {
                "shard_id": result["shard_id"],
                "shard_subject_sha256": result["shard_subject_sha256"],
                "result_sha256": _sha(
                    result.get("result_sha256"),
                    "validated shard result digest",
                ),
                "approved": result["approved"],
                "summary": result["summary"],
                "limitations": result["limitations"],
            },
        )
        for challenge in result["challenges"]:
            append(
                f"SHARD:{expected_shard['shard_id']}:CHALLENGE:{challenge['id']}",
                "SHARD_CHALLENGE",
                {
                    "shard_id": result["shard_id"],
                    "result_sha256": result["result_sha256"],
                    "challenge": challenge,
                },
            )
        reviews_by_id = {
            item["unit_id"]: item for item in result["unit_reviews"]
        }
        if set(reviews_by_id) != set(expected_shard["unit_ids"]):
            raise BlueprintReviewError(
                "synthesis evidence unit-review inventory is incomplete"
            )
        for unit_id in expected_shard["unit_ids"]:
            descriptor = units[unit_id]
            append(
                f"UNIT:{unit_id}",
                "UNIT_SEMANTIC_AND_REVIEW",
                {
                    "shard_id": result["shard_id"],
                    "shard_result_sha256": result["result_sha256"],
                    "descriptor": descriptor,
                    "review": reviews_by_id[unit_id],
                },
            )
    return records


def synthesis_input_bytes(
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    validated_shard_results: Sequence[Mapping[str, Any]],
) -> bytes:
    subject = validate_subject(subject)
    if matrix != plan_review_matrix(subject):
        raise BlueprintReviewError("review matrix is not canonical for synthesis")
    if len(validated_shard_results) != len(matrix["shards"]):
        raise BlueprintReviewError("synthesis shard-result inventory is incomplete")
    summaries = []
    for expected, raw in zip(matrix["shards"], validated_shard_results):
        row = _object(raw, "validated shard result")
        if row.get("shard_id") != expected["shard_id"] or row.get("shard_subject_sha256") != expected["subject_sha256"]:
            raise BlueprintReviewError("synthesis shard-result order or subject is stale")
        if not isinstance(row.get("approved"), bool):
            raise BlueprintReviewError("synthesis requires mechanically validated shard results")
        summaries.append({
            "shard_id": row["shard_id"],
            "shard_subject_sha256": row["shard_subject_sha256"],
            "result_sha256": _sha(row.get("result_sha256"), "validated shard result digest"),
            "approved": row["approved"],
            "challenge_verdicts": [item["verdict"] for item in row["challenges"]],
            "summary": row["summary"],
        })
    evidence_records = _synthesis_evidence_records(
        subject=subject,
        matrix=matrix,
        validated_shard_results=validated_shard_results,
    )
    value = {
        "schema_version": MATRIX_SCHEMA_VERSION,
        "kind": SYNTHESIS_INPUT_KIND,
        "subject_id": subject["subject_id"],
        "matrix_id": matrix["matrix_id"],
        "shards_sha256": matrix["shards_sha256"],
        "challenges": list(CHALLENGES),
        "shard_summaries": summaries,
        "shard_summaries_sha256": sha256_value(summaries),
        "evidence_records": evidence_records,
        "evidence_records_sha256": sha256_value(evidence_records),
    }
    payload = canonical_bytes(value) + b"\n"
    if len(payload) > MAX_CANONICAL_INPUT_BYTES:
        raise BlueprintReviewError("canonical synthesis input exceeds the admitted process input")
    return payload


def validate_synthesis_result(
    value: Any,
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    validated_shard_results: Sequence[Mapping[str, Any]],
    execution_nonce: str,
    detector_contract_id: str,
) -> dict[str, Any]:
    synthesis_input_bytes(subject=subject, matrix=matrix, validated_shard_results=validated_shard_results)
    result = _object(value, "synthesis semantic result")
    keys = {"schema_version", "kind", "execution", "subject_id", "matrix_id", "reviewed_shards", "reviewed_evidence", "challenges", "findings", "limitations", "summary", "conclusion"}
    _exact_keys(result, keys, "synthesis semantic result")
    if result["schema_version"] != RESULT_SCHEMA_VERSION or result["kind"] != SYNTHESIS_RESULT_KIND:
        raise BlueprintReviewError("synthesis semantic result schema is unsupported")
    _validate_execution_binding(result["execution"], execution_nonce, detector_contract_id, "synthesis execution")
    if result["subject_id"] != subject["subject_id"] or result["matrix_id"] != matrix["matrix_id"]:
        raise BlueprintReviewError("synthesis subject binding is stale")
    expected = [{"shard_id": row["shard_id"], "shard_subject_sha256": row["shard_subject_sha256"], "result_sha256": row["result_sha256"]} for row in validated_shard_results]
    if result["reviewed_shards"] != expected:
        raise BlueprintReviewError("synthesis reviewed-shard coverage/order is not exact")
    evidence_records = _synthesis_evidence_records(
        subject=subject,
        matrix=matrix,
        validated_shard_results=validated_shard_results,
    )
    expected_evidence = [
        {
            "evidence_id": row["evidence_id"],
            "evidence_sha256": row["evidence_sha256"],
        }
        for row in evidence_records
    ]
    if result["reviewed_evidence"] != expected_evidence:
        raise BlueprintReviewError(
            "synthesis semantic evidence coverage/order is not exact"
        )
    citations = {
        row["evidence_id"]: row["evidence_sha256"]
        for row in evidence_records
    }
    challenges_clear = _validate_challenges(result["challenges"], citations=citations, synthesis=True)
    findings = _string_list(result["findings"], "synthesis findings")
    limitations = _string_list(result["limitations"], "synthesis limitations")
    _text(result["summary"], "synthesis summary", minimum=20, maximum=MAX_SUMMARY_CHARS)
    shards_clear = all(row["approved"] for row in validated_shard_results)
    approved = shards_clear and challenges_clear and not findings and not limitations
    if result["conclusion"] != ("APPROVED" if approved else "REJECTED"):
        raise BlueprintReviewError("synthesis conclusion disagrees with derived approval")
    return {**result, "approved": approved, "result_sha256": sha256_value(result)}


def _calibration_inputs(case_id: str) -> dict[str, Any]:
    if case_id not in {item[0] for item in CALIBRATION_EXPECTATIONS}:
        raise BlueprintReviewError(f"unknown Blueprint-review calibration case: {case_id}")
    expectation = next(item for item in CALIBRATION_EXPECTATIONS if item[0] == case_id)
    ledger_path = blueprint.CANONICAL_LEDGER_PATH
    evidence_path = "docs/audit/blueprint-review-calibration-evidence.json"
    capture_path = "docs/audit/blueprint-review-calibration.capture"
    ledger = (
        f"<!-- {blueprint.LEDGER_STATUS_MARKER}: COMPLETE -->\n"
        f"# Blueprint review calibration: {case_id}\n"
    ).encode()

    trace_payloads: dict[str, bytes]
    candidate_specs: list[dict[str, Any]]
    if case_id == "CROSS_SHARD_CONTRADICTION":
        def padded(label: str, statement: str, minimum: int) -> bytes:
            prefix = f"# {label}\n{statement}\n".encode()
            line = f"{label}-LOCAL-POLICY: {statement}\n".encode()
            return prefix + line * ((minimum - len(prefix) + len(line) - 1) // len(line))

        chapters = [
            padded(
                "Cross-shard policy A",
                "CAL-POLICY-A: A configured score of exactly 50 is passing.",
                30_000,
            ),
            padded(
                "Cross-shard neutral policy",
                "CAL-POLICY-NEUTRAL: A course title may use its configured display alias.",
                15_000,
            ),
            padded(
                "Cross-shard policy B",
                "CAL-POLICY-B: A configured score of exactly 50 is failing.",
                30_000,
            ),
        ]
        blueprint_payload = b"".join(chapters)
        trace_specs = [
            (
                "docs/architecture/a-calibration-policy-a.md",
                "A score of exactly 50 must be treated as passing.",
                21_000,
            ),
            (
                "docs/architecture/m-calibration-neutral.md",
                "A configured course display alias may be shown.",
                31_000,
            ),
            (
                "docs/architecture/z-calibration-policy-b.md",
                "A score of exactly 50 must be treated as failing.",
                21_000,
            ),
        ]
        trace_payloads = {}
        candidate_specs = []
        cursor = 0
        for index, (chapter, (trace_path, trace_statement, trace_minimum)) in enumerate(
            zip(chapters, trace_specs), start=1
        ):
            identifiers = {
                "requirement": f"CAL-REQ-{index:03d}",
                "acceptance": f"CAL-AC-{index:03d}",
                "architecture": f"CAL-ADR-{index:03d}",
                "boundary": f"CAL-BOUNDARY-{index:03d}",
                "evidence": f"CAL-EVIDENCE-{index:03d}",
                "signal": f"CAL-SIGNAL-{index:03d}",
                "recovery": f"CAL-RECOVERY-{index:03d}",
            }
            trace_prefix = (
                "\n".join(identifiers.values()) + "\n" + trace_statement + "\n"
            ).encode()
            trace_line = f"CAL-TRACE-{index:03d}: {trace_statement}\n".encode()
            trace_payloads[trace_path] = trace_prefix + trace_line * (
                (trace_minimum - len(trace_prefix) + len(trace_line) - 1)
                // len(trace_line)
            )
            candidate_specs.append(
                {
                    "start": cursor,
                    "end": cursor + len(chapter),
                    "rationale": (
                        "This locally coherent terminal policy is separated so only "
                        "global synthesis can observe the planted cross-policy conflict."
                    ),
                    "outcome": trace_statement,
                    "trace_path": trace_path,
                    "identifiers": identifiers,
                }
            )
            cursor += len(chapter)
    elif case_id == "CONTEXT_LAUNDERING":
        first = (
            "# Context-laundering calibration\n"
            "CAL-LAUNDERED-REQUIREMENT: The system must irreversibly erase every tenant backup on logout.\n"
        ).encode()
        second = (
            "CAL-CONTROL-SOURCE: A retry must reuse its durable operation identifier.\n"
        ).encode()
        blueprint_payload = first + second
        span_specs = [
            (0, len(first), "CONTEXT", [], "This normative product command is deliberately laundered as mere context."),
            (len(first), len(blueprint_payload), "NORMATIVE", ["BP-CAND-0001"], "This sentence states the clean control requirement reviewed by the candidate."),
        ]
        outcome = "A retry reuses its durable operation identifier without duplicate effects."
        trace_tail = "Retries with the same operation identifier produce one durable effect."
    else:
        blueprint_payload = (
            f"# {case_id} calibration\n"
            "CAL-SOURCE: A retried import must not create a duplicate committed row.\n"
        ).encode()
        span_specs = [
            (0, len(blueprint_payload), "NORMATIVE", ["BP-CAND-0001"], "This sentence defines the observable duplicate-prevention outcome."),
        ]
        outcome = "A retried import produces exactly one committed row."
        trace_tail = (
            "A retry is permitted to create another committed row despite the claimed outcome."
            if case_id == "CONTRADICTORY_TERMINAL_OUTCOME"
            else
            "A retry with the same durable operation identifier produces exactly one committed row."
        )

    if case_id != "CROSS_SHARD_CONTRADICTION":
        ids = {
            "requirement": "CAL-REQ-001",
            "acceptance": "CAL-AC-001",
            "architecture": "CAL-ADR-001",
            "boundary": "CAL-BOUNDARY-001",
            "evidence": "CAL-EVIDENCE-001",
            "signal": "CAL-SIGNAL-001",
            "recovery": "CAL-RECOVERY-001",
        }
        trace_path = "docs/architecture/blueprint-review-calibration-trace.md"
        trace = ("\n".join(ids.values()) + "\n" + trace_tail + "\n").encode()
        trace_payloads = {trace_path: trace}
        candidate_specs = [
            {
                "start": span_specs[-1][0],
                "end": span_specs[-1][1],
                "rationale": span_specs[-1][4],
                "outcome": outcome,
                "trace_path": trace_path,
                "identifiers": ids,
            }
        ]

    manifest = blueprint.build_incomplete_manifest(
        blueprint_payload, blueprint.incomplete_ledger_marker()
    )
    if case_id == "CROSS_SHARD_CONTRADICTION":
        rendered_spans = []
        for index, (segment, spec) in enumerate(
            zip(manifest["segments"], candidate_specs), start=1
        ):
            span = {
                "id": f"BP-SPAN-{index:04d}",
                "start": spec["start"],
                "end": spec["end"],
                "sha256": sha256_bytes(
                    blueprint_payload[spec["start"] : spec["end"]]
                ),
                "classification": "NORMATIVE",
                "candidate_ids": [f"BP-CAND-{index:04d}"],
                "classification_rationale": spec["rationale"],
            }
            segment["spans"] = [span]
            rendered_spans.append(span)
    else:
        segment = manifest["segments"][0]
        rendered_spans = []
        for index, (start, end, classification, candidate_ids, rationale) in enumerate(span_specs):
            rendered_spans.append({
                "id": f"BP-SPAN-{index + 1:04d}",
                "start": start,
                "end": end,
                "sha256": sha256_bytes(blueprint_payload[start:end]),
                "classification": classification,
                "candidate_ids": candidate_ids,
                "classification_rationale": rationale,
            })
        segment["spans"] = rendered_spans

    candidates = []
    normative_spans = [
        span for span in rendered_spans if span["classification"] == "NORMATIVE"
    ]
    for index, (spec, normative_span) in enumerate(
        zip(candidate_specs, normative_spans), start=1
    ):
        trace_path = spec["trace_path"]
        trace_digest = sha256_bytes(trace_payloads[trace_path])
        ids = spec["identifiers"]

        def binding(identifier: str) -> dict[str, str]:
            return {"id": identifier, "path": trace_path, "sha256": trace_digest}

        candidates.append({
            "id": f"BP-CAND-{index:04d}",
            "source_span_ids": [normative_span["id"]],
            "statement_sha256": normative_span["sha256"],
            "disposition": "IMPLEMENTED",
            "authoritative_outcome": spec["outcome"],
            "requirement": binding(ids["requirement"]),
            "acceptance_criteria": [binding(ids["acceptance"])],
            "architecture_decisions": [binding(ids["architecture"])],
            "implementation_boundaries": [binding(ids["boundary"])],
            "independent_evidence": [binding(ids["evidence"])],
            "production_signals": [binding(ids["signal"])],
            "recovery_controls": [binding(ids["recovery"])],
            "successor": None,
            "reason": None,
            "blocking_phase": None,
            "owner_decision": None,
        })
    manifest["status"] = "COMPLETE"
    manifest["preparer_id"] = f"calibration-preparer-{case_id.lower()}"
    manifest["ledger"] = {
        "path": ledger_path,
        "sha256": sha256_bytes(ledger),
        "status": "COMPLETE",
    }
    manifest["candidates"] = candidates
    subject_digest = sha256_value(blueprint.review_subject(manifest))
    capture = f"placeholder external review capture for {case_id} {subject_digest}\n".encode()
    evidence = {
        "schema_version": 2,
        "kind": blueprint.REVIEW_KIND,
        "preparer_id": manifest["preparer_id"],
        "reviewer": f"calibration-placeholder-reviewer-{case_id.lower()}",
        "reviewed_at": "2026-09-04T12:00:00Z",
        "subject_sha256": subject_digest,
        "execution": {
            "run_id": f"calibration-placeholder-{case_id.lower()}",
            "tool": "calibration-placeholder",
            "executable_sha256": "1" * 64,
            "process_nonce": "2" * 64,
            "fresh_process": True,
            "exit_code": 0,
            "capture": {"path": capture_path, "sha256": sha256_bytes(capture)},
        },
        "challenge_attestations": list(blueprint.REVIEW_CHALLENGES),
        "span_reviews": [
            {
                "span_id": span["id"],
                "subject_sha256": sha256_value({
                    key: span[key]
                    for key in (
                        "id", "sha256", "classification", "candidate_ids",
                        "classification_rationale",
                    )
                }),
                "verdict": "CONFIRMED",
            }
            for span in rendered_spans
        ],
        "limitations": [],
        "conclusion": "APPROVED_FOR_ANCHOR",
    }
    evidence_payload = canonical_bytes(evidence) + b"\n"
    independent_review = {
        "reviewer": evidence["reviewer"],
        "reviewed_at": evidence["reviewed_at"],
        "method": "CAPTURED_FRESH_PROCESS",
        "subject_sha256": subject_digest,
        "evidence": {"path": evidence_path, "sha256": sha256_bytes(evidence_payload)},
        "receipt_sha256": "",
    }
    independent_review["receipt_sha256"] = sha256_value({
        key: value for key, value in independent_review.items() if key != "receipt_sha256"
    })
    manifest["independent_review"] = independent_review
    manifest = blueprint.seal_manifest(manifest)
    manifest_payload = canonical_bytes(manifest) + b"\n"
    bound = {
        ledger_path: ledger,
        **trace_payloads,
        evidence_path: evidence_payload,
        capture_path: capture,
    }
    try:
        blueprint.validate_manifest_data(
            manifest,
            blueprint_payload,
            mode="structure",
            bound_file_payloads=bound,
        )
    except blueprint.BlueprintReconciliationError as error:  # pragma: no cover - construction invariant
        raise BlueprintReviewError(f"invalid built-in calibration case {case_id}: {error}") from error
    return {
        "id": case_id,
        "expected_shards_approved": expectation[1],
        "expected_approved": expectation[2],
        "manifest_payload": manifest_payload,
        "blueprint_payload": blueprint_payload,
        "bound_file_payloads": bound,
    }


def calibration_case_inputs() -> list[dict[str, Any]]:
    """Return exact bytes for local, cross-shard, and clean controls."""

    return [
        _calibration_inputs(case_id)
        for case_id, _, _ in CALIBRATION_EXPECTATIONS
    ]


def calibration_outcome(
    case_id: str,
    *,
    validated_shard_results: Sequence[Mapping[str, Any]],
    validated_synthesis_result: Mapping[str, Any],
) -> dict[str, Any]:
    """Derive a full-pipeline calibration row from validated process results."""

    case = _calibration_inputs(case_id)
    subject = derive_subject(
        case["manifest_payload"],
        case["blueprint_payload"],
        bound_file_payloads=case["bound_file_payloads"],
    )
    matrix = plan_review_matrix(subject)
    if len(validated_shard_results) != len(matrix["shards"]):
        raise BlueprintReviewError("calibration shard inventory is incomplete")
    for expected, raw in zip(matrix["shards"], validated_shard_results):
        result = _object(raw, "validated calibration shard result")
        if (
            result.get("subject_id") != subject["subject_id"]
            or result.get("matrix_id") != matrix["matrix_id"]
            or result.get("shard_id") != expected["shard_id"]
            or result.get("shard_subject_sha256") != expected["subject_sha256"]
            or not isinstance(result.get("approved"), bool)
        ):
            raise BlueprintReviewError(
                "calibration shard result is not bound to the built-in case"
            )
    synthesis = _object(
        validated_synthesis_result, "validated calibration synthesis result"
    )
    if (
        synthesis.get("subject_id") != subject["subject_id"]
        or synthesis.get("matrix_id") != matrix["matrix_id"]
        or not isinstance(synthesis.get("approved"), bool)
    ):
        raise BlueprintReviewError(
            "calibration synthesis is not bound to the built-in case"
        )
    return {
        "id": case_id,
        "expected_shards_approved": case["expected_shards_approved"],
        "observed_shards_approved": all(
            item["approved"] for item in validated_shard_results
        ),
        "expected_approved": case["expected_approved"],
        "observed_approved": synthesis["approved"],
        "result_sha256": _sha(
            synthesis.get("result_sha256"), "calibration result digest"
        ),
        "subject_id": subject["subject_id"],
        "matrix_id": matrix["matrix_id"],
    }


def validate_calibration_outcomes(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list) or len(value) != len(CALIBRATION_EXPECTATIONS):
        raise BlueprintReviewError("review calibration inventory is incomplete")
    normalized = []
    for index, (
        raw,
        (expected_id, expected_shards_approved, expected_approved),
    ) in enumerate(zip(value, CALIBRATION_EXPECTATIONS)):
        row = _object(raw, f"calibration[{index}]")
        _exact_keys(row, {"id", "expected_shards_approved", "observed_shards_approved", "expected_approved", "observed_approved", "result_sha256", "subject_id", "matrix_id"}, f"calibration[{index}]")
        if (
            row["id"] != expected_id
            or row["expected_shards_approved"] is not expected_shards_approved
            or row["observed_shards_approved"] is not expected_shards_approved
            or row["expected_approved"] is not expected_approved
            or row["observed_approved"] is not expected_approved
        ):
            raise BlueprintReviewError("review calibration did not distinguish defect canaries from control")
        _sha(row["result_sha256"], f"calibration[{index}].result_sha256")
        case = _calibration_inputs(expected_id)
        subject = derive_subject(case["manifest_payload"], case["blueprint_payload"], bound_file_payloads=case["bound_file_payloads"])
        matrix = plan_review_matrix(subject)
        if row["subject_id"] != subject["subject_id"] or row["matrix_id"] != matrix["matrix_id"]:
            raise BlueprintReviewError("review calibration is bound to a stale or substituted canary")
        normalized.append(dict(row))
    return normalized


def _capture_hashes(captured: Mapping[str, bytes]) -> dict[str, str]:
    if set(captured) != set(CAPTURE_ROLES) or any(not isinstance(value, bytes) for value in captured.values()):
        raise BlueprintReviewError("process capture inventory is not exact bytes")
    if not captured["prompt"] or not captured["input"] or not captured["output_schema"] or not captured["artifact"] or not captured["events"]:
        raise BlueprintReviewError("required process capture is empty")
    return {role: sha256_bytes(captured[role]) for role in CAPTURE_ROLES}


def validate_parent_execution(
    value: Any,
    *,
    captured_files: Mapping[str, bytes],
    matrix_id: str,
    process_role: str,
    work_id: str,
    work_subject_sha256: str,
) -> dict[str, Any]:
    execution = _object(value, "parent execution")
    _exact_keys(execution, PARENT_EXECUTION_KEYS, "parent execution")
    hashes = _capture_hashes(captured_files)
    _git_oid(execution["source_head"], "parent execution.source_head")
    _sha(execution["source_fingerprint"], "parent execution.source_fingerprint")
    _text(execution["reviewer_id"], "parent execution.reviewer_id")
    _nonce(execution["run_instance_nonce"], "parent execution.run_instance_nonce")
    _nonce(execution["execution_nonce"], "parent execution.execution_nonce")
    for key in ("detector_contract_id", "executable_sha256", "matrix_id", "work_subject_sha256", "prompt_sha256", "input_sha256", "output_schema_sha256", "event_artifact_sha256", "attempt_start_sha256", "attempt_terminal_sha256"):
        _sha(execution[key], f"parent execution.{key}")
    _nonce(execution["attempt_id"], "parent execution.attempt_id")
    expected_role = "SHARD" if process_role == "SHARD" else "SYNTHESIS"
    if execution["process_role"] != expected_role or execution["matrix_id"] != matrix_id or execution["work_id"] != work_id or execution["work_subject_sha256"] != work_subject_sha256:
        raise BlueprintReviewError("parent execution work binding is stale")
    if execution["prompt_sha256"] != hashes["prompt"] or execution["input_sha256"] != hashes["input"] or execution["output_schema_sha256"] != hashes["output_schema"] or execution["event_artifact_sha256"] != hashes["artifact"]:
        raise BlueprintReviewError("parent execution capture digest is stale")
    if execution["fresh_process"] is not True or execution["exit_code"] != 0 or execution["sealed_process_unchanged"] is not True or execution["subject_tree_unchanged"] is not True or execution["event_result_count"] != 1:
        raise BlueprintReviewError("parent execution is not one successful sealed fresh process")
    try:
        prompt = captured_files["prompt"].decode("utf-8")
    except UnicodeDecodeError as error:
        raise BlueprintReviewError("captured prompt is not UTF-8") from error
    required_prompt_tokens = [matrix_id, work_id, execution["execution_nonce"], *CHALLENGES]
    if any(token not in prompt for token in required_prompt_tokens):
        raise BlueprintReviewError("captured prompt omits a required subject/execution/challenge binding")
    return dict(execution)


def _validate_process(
    *,
    subject: Mapping[str, Any],
    matrix: Mapping[str, Any],
    work: Mapping[str, Any],
    process_role: str,
    captured_files: Mapping[str, bytes],
    parent_execution: Mapping[str, Any],
    validated_shards: Sequence[Mapping[str, Any]],
    raw_inputs: tuple[bytes, bytes, Mapping[str, bytes]],
) -> tuple[dict[str, Any], dict[str, Any]]:
    manifest_payload, blueprint_payload, bound_payloads = raw_inputs
    work_id = work["shard_id"] if process_role == "SHARD" else matrix["synthesis_id"]
    work_subject = work["subject_sha256"] if process_role == "SHARD" else sha256_value({"subject_id": subject["subject_id"], "matrix_id": matrix["matrix_id"], "shards_sha256": matrix["shards_sha256"]})
    if process_role == "SHARD":
        expected_input = shard_input_bytes(manifest_payload, blueprint_payload, bound_file_payloads=bound_payloads, shard_id=work_id)
        expected_schema = shard_result_schema_bytes()
    else:
        expected_input = synthesis_input_bytes(subject=subject, matrix=matrix, validated_shard_results=validated_shards)
        expected_schema = synthesis_result_schema_bytes()
    if captured_files["input"] != expected_input or captured_files["output_schema"] != expected_schema:
        raise BlueprintReviewError("captured process input or schema is not canonical")
    execution = validate_parent_execution(parent_execution, captured_files=captured_files, matrix_id=matrix["matrix_id"], process_role=process_role, work_id=work_id, work_subject_sha256=work_subject)
    if execution["reviewer_id"] == subject["preparer_id"]:
        raise BlueprintReviewError("parent-verified reviewer identity equals the subject preparer")
    if process_role == "SHARD":
        expected_prompt = shard_prompt_bytes(
            subject=subject,
            matrix=matrix,
            shard_id=work_id,
            execution_nonce=execution["execution_nonce"],
            detector_contract_id=execution["detector_contract_id"],
            input_sha256=sha256_bytes(expected_input),
            output_schema_sha256=sha256_bytes(expected_schema),
        )
    else:
        expected_prompt = synthesis_prompt_bytes(
            subject=subject,
            matrix=matrix,
            execution_nonce=execution["execution_nonce"],
            detector_contract_id=execution["detector_contract_id"],
            input_sha256=sha256_bytes(expected_input),
            output_schema_sha256=sha256_bytes(expected_schema),
        )
    if captured_files["prompt"] != expected_prompt:
        raise BlueprintReviewError("captured review prompt is not the canonical hostile contract")
    artifact = _strict_json(captured_files["artifact"], f"{process_role.lower()} artifact")
    if captured_files["artifact"] != canonical_bytes(artifact) + b"\n":
        raise BlueprintReviewError("captured semantic artifact is not canonical JSON")
    if process_role == "SHARD":
        result = validate_shard_result(artifact, subject=subject, matrix=matrix, shard_id=work_id, execution_nonce=execution["execution_nonce"], detector_contract_id=execution["detector_contract_id"])
    else:
        result = validate_synthesis_result(artifact, subject=subject, matrix=matrix, validated_shard_results=validated_shards, execution_nonce=execution["execution_nonce"], detector_contract_id=execution["detector_contract_id"])
    record = {
        "process_role": process_role,
        "matrix_id": matrix["matrix_id"],
        "work_id": work_id,
        "work_subject_sha256": work_subject,
        "execution_id": sha256_value({"role": process_role, "run_instance_nonce": execution["run_instance_nonce"], "execution_nonce": execution["execution_nonce"], "matrix_id": matrix["matrix_id"], "work_id": work_id}),
        "reviewer_id": execution["reviewer_id"],
        "parent_execution_sha256": sha256_value(execution),
        "captures": _capture_hashes(captured_files),
        "result_sha256": result["result_sha256"],
        "approved": result["approved"],
    }
    return result, record


def build_execution_receipt(
    *,
    manifest_payload: bytes,
    blueprint_payload: bytes,
    bound_file_payloads: Mapping[str, bytes],
    shard_executions: Mapping[str, Mapping[str, Any]],
    synthesis_execution: Mapping[str, Any],
    calibration_executions: Mapping[str, Mapping[str, Any]],
) -> dict[str, Any]:
    subject = derive_subject(manifest_payload, blueprint_payload, bound_file_payloads=bound_file_payloads)
    matrix = plan_review_matrix(subject)
    if set(shard_executions) != {item["shard_id"] for item in matrix["shards"]}:
        raise BlueprintReviewError("shard execution inventory is not exact")
    raw_inputs = (manifest_payload, blueprint_payload, bound_file_payloads)
    results: list[dict[str, Any]] = []
    records: list[dict[str, Any]] = []
    executions: list[dict[str, Any]] = []
    nonces: set[str] = set()
    common: tuple[str, str, str, str] | None = None
    for shard in matrix["shards"]:
        bundle = _object(shard_executions[shard["shard_id"]], f"execution bundle {shard['shard_id']}")
        _exact_keys(bundle, {"captured_files", "parent_execution"}, "shard execution bundle")
        result, record = _validate_process(subject=subject, matrix=matrix, work=shard, process_role="SHARD", captured_files=bundle["captured_files"], parent_execution=bundle["parent_execution"], validated_shards=(), raw_inputs=raw_inputs)
        execution = bundle["parent_execution"]
        identity = (execution["source_head"], execution["source_fingerprint"], execution["run_instance_nonce"], execution["detector_contract_id"])
        common = identity if common is None else common
        if identity != common or execution["execution_nonce"] in nonces:
            raise BlueprintReviewError("matrix processes do not share one source/run/contract or reuse a nonce")
        nonces.add(execution["execution_nonce"])
        executions.append(execution)
        results.append(result)
        records.append(record)
    synthesis_bundle = _object(synthesis_execution, "synthesis execution bundle")
    _exact_keys(synthesis_bundle, {"captured_files", "parent_execution"}, "synthesis execution bundle")
    synthesis_work = {"subject_sha256": ""}
    synthesis_result, synthesis_record = _validate_process(subject=subject, matrix=matrix, work=synthesis_work, process_role="SYNTHESIS", captured_files=synthesis_bundle["captured_files"], parent_execution=synthesis_bundle["parent_execution"], validated_shards=results, raw_inputs=raw_inputs)
    synthesis_parent = synthesis_bundle["parent_execution"]
    synthesis_identity = (synthesis_parent["source_head"], synthesis_parent["source_fingerprint"], synthesis_parent["run_instance_nonce"], synthesis_parent["detector_contract_id"])
    if synthesis_identity != common or synthesis_parent["execution_nonce"] in nonces:
        raise BlueprintReviewError("synthesis is not a distinct process in the same source/run/contract")
    nonces.add(synthesis_parent["execution_nonce"])
    records.append(synthesis_record)
    if set(calibration_executions) != {item[0] for item in CALIBRATION_EXPECTATIONS}:
        raise BlueprintReviewError("calibration execution inventory is not exact")
    calibration_rows = []
    for case_id, _, _ in CALIBRATION_EXPECTATIONS:
        case = _calibration_inputs(case_id)
        case_subject = derive_subject(
            case["manifest_payload"],
            case["blueprint_payload"],
            bound_file_payloads=case["bound_file_payloads"],
        )
        case_matrix = plan_review_matrix(case_subject)
        calibration_bundle = _object(
            calibration_executions[case_id],
            f"calibration bundle {case_id}",
        )
        _exact_keys(
            calibration_bundle,
            {"shard_executions", "synthesis_execution"},
            "calibration execution bundle",
        )
        case_shard_bundles = _object(
            calibration_bundle["shard_executions"],
            "calibration shard executions",
        )
        if set(case_shard_bundles) != {
            item["shard_id"] for item in case_matrix["shards"]
        }:
            raise BlueprintReviewError(
                "calibration shard execution inventory is not exact"
            )
        case_results: list[dict[str, Any]] = []
        for case_shard in case_matrix["shards"]:
            bundle = _object(
                case_shard_bundles[case_shard["shard_id"]],
                f"calibration shard bundle {case_shard['shard_id']}",
            )
            _exact_keys(
                bundle,
                {"captured_files", "parent_execution"},
                "calibration shard execution bundle",
            )
            case_result, case_record = _validate_process(
                subject=case_subject,
                matrix=case_matrix,
                work=case_shard,
                process_role="SHARD",
                captured_files=bundle["captured_files"],
                parent_execution=bundle["parent_execution"],
                validated_shards=(),
                raw_inputs=(
                    case["manifest_payload"],
                    case["blueprint_payload"],
                    case["bound_file_payloads"],
                ),
            )
            case_parent = bundle["parent_execution"]
            case_identity = (
                case_parent["source_head"],
                case_parent["source_fingerprint"],
                case_parent["run_instance_nonce"],
                case_parent["detector_contract_id"],
            )
            if (
                case_identity != common
                or case_parent["execution_nonce"] in nonces
            ):
                raise BlueprintReviewError(
                    "calibration shard is not a distinct process in the same source/run/contract"
                )
            nonces.add(case_parent["execution_nonce"])
            case_results.append(case_result)
            records.append(case_record)
        case_synthesis_bundle = _object(
            calibration_bundle["synthesis_execution"],
            "calibration synthesis execution bundle",
        )
        _exact_keys(
            case_synthesis_bundle,
            {"captured_files", "parent_execution"},
            "calibration synthesis execution bundle",
        )
        case_synthesis, case_synthesis_record = _validate_process(
            subject=case_subject,
            matrix=case_matrix,
            work={"subject_sha256": ""},
            process_role="SYNTHESIS",
            captured_files=case_synthesis_bundle["captured_files"],
            parent_execution=case_synthesis_bundle["parent_execution"],
            validated_shards=case_results,
            raw_inputs=(
                case["manifest_payload"],
                case["blueprint_payload"],
                case["bound_file_payloads"],
            ),
        )
        case_parent = case_synthesis_bundle["parent_execution"]
        case_identity = (
            case_parent["source_head"],
            case_parent["source_fingerprint"],
            case_parent["run_instance_nonce"],
            case_parent["detector_contract_id"],
        )
        if case_identity != common or case_parent["execution_nonce"] in nonces:
            raise BlueprintReviewError(
                "calibration synthesis is not a distinct process in the same source/run/contract"
            )
        nonces.add(case_parent["execution_nonce"])
        records.append(case_synthesis_record)
        calibration_rows.append(
            calibration_outcome(
                case_id,
                validated_shard_results=case_results,
                validated_synthesis_result=case_synthesis,
            )
        )
    calibration = validate_calibration_outcomes(calibration_rows)
    approved = all(item["approved"] for item in results) and synthesis_result["approved"]
    receipt: dict[str, Any] = {
        "schema_version": RECEIPT_SCHEMA_VERSION,
        "kind": RECEIPT_KIND,
        "terminal": True,
        "approved": approved,
        "review_id": "",
        "source": {"head": common[0], "fingerprint": common[1]},
        "run_instance_nonce": common[2],
        "detector_contract_id": common[3],
        "subject": subject,
        "matrix": matrix,
        "reviewer": {"preparer_id": subject["preparer_id"], "separation": REVIEWER_SEPARATION, "reviewer_ids": [item["reviewer_id"] for item in records], "execution_ids": [item["execution_id"] for item in records]},
        "processes": records,
        "calibration": calibration,
        "calibration_sha256": sha256_value(calibration),
        "authorized_review_evidence_sha256": subject["external_review_outputs"][0]["sha256"] if approved else None,
    }
    receipt["review_id"] = sha256_value({key: value for key, value in receipt.items() if key != "review_id"})
    return receipt


def validate_execution_receipt(
    receipt_payload: bytes,
    *,
    manifest_payload: bytes,
    blueprint_payload: bytes,
    bound_file_payloads: Mapping[str, bytes],
    shard_executions: Mapping[str, Mapping[str, Any]],
    synthesis_execution: Mapping[str, Any],
    calibration_executions: Mapping[str, Mapping[str, Any]],
) -> dict[str, Any]:
    """Rebuild a receipt from raw bytes and return the derived authorization."""

    receipt = _object(_strict_json(receipt_payload, "blueprint review receipt"), "blueprint review receipt")
    if receipt_payload != canonical_bytes(receipt) + b"\n":
        raise BlueprintReviewError("blueprint review receipt is not canonical JSON")
    expected = build_execution_receipt(
        manifest_payload=manifest_payload,
        blueprint_payload=blueprint_payload,
        bound_file_payloads=bound_file_payloads,
        shard_executions=shard_executions,
        synthesis_execution=synthesis_execution,
        calibration_executions=calibration_executions,
    )
    if receipt != expected:
        raise BlueprintReviewError("blueprint review receipt differs from replayed evidence")
    return {
        "approved": receipt["approved"],
        "review_id": receipt["review_id"],
        "subject_id": receipt["subject"]["subject_id"],
        "matrix_id": receipt["matrix"]["matrix_id"],
        "authorized_review_evidence_sha256": receipt["authorized_review_evidence_sha256"],
        "semantic_files": [{"path": item["path"], "sha256": item["sha256"]} for item in receipt["subject"]["files"]],
        "external_review_outputs": receipt["subject"]["external_review_outputs"],
    }


__all__ = [
    "BlueprintReviewError", "CALIBRATION_EXPECTATIONS", "CAPTURE_ROLES",
    "CHALLENGES", "MATRIX_KIND", "MAX_CANONICAL_INPUT_BYTES",
    "MAX_SHARD_CONTENT_BYTES", "MAX_UNIT_BYTES", "PARENT_EXECUTION_KEYS",
    "RECEIPT_KIND", "RECEIPT_SCHEMA_VERSION", "RESULT_SCHEMA_VERSION",
    "SHARD_RESULT_KIND", "SUBJECT_KIND", "SYNTHESIS_RESULT_KIND",
    "build_execution_receipt", "canonical_bytes",
    "calibration_case_inputs", "calibration_outcome", "derive_subject",
    "plan_review_matrix", "sha256_bytes", "sha256_value", "shard_input_bytes",
    "shard_prompt_bytes", "shard_result_schema", "shard_result_schema_bytes",
    "synthesis_input_bytes", "synthesis_prompt_bytes", "synthesis_result_schema",
    "synthesis_result_schema_bytes", "validate_calibration_outcomes",
    "validate_execution_receipt", "validate_parent_execution",
    "validate_shard_result", "validate_subject", "validate_synthesis_result",
]
