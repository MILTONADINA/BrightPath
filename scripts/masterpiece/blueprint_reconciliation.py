#!/usr/bin/env python3
"""Fail-closed structural and anchor validation for BLUEPRINT reconciliation.

Structure mode is deliberately useful while the ledger is still being refined:
it proves source identity and exhaustive byte classification without pretending
that unclassified bytes are ready for an anchor.  Anchor mode adds the semantic
completion, terminal-disposition, traceability, and independent-review gates.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import stat
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from typing import Any, Collection, Mapping


SCHEMA_VERSION = 2
KIND = "BRIGHTPATH_BLUEPRINT_RECONCILIATION"
REVIEW_KIND = "BRIGHTPATH_BLUEPRINT_CAPTURED_INDEPENDENT_REVIEW"
OWNER_DECISION_KIND = "BRIGHTPATH_BLUEPRINT_OWNER_DECISION"
CANONICAL_BLUEPRINT_PATH = "BLUEPRINT.md"
CANONICAL_MANIFEST_PATH = "docs/architecture/BLUEPRINT_RECONCILIATION.json"
CANONICAL_LEDGER_PATH = "docs/architecture/BLUEPRINT_RECONCILIATION.md"
SEGMENTATION_ALGORITHM = "H1_UTF8_NEWLINE_MAX_48000_V1"
MAX_SEGMENT_BYTES = 48_000
LEDGER_STATUS_MARKER = "BRIGHTPATH_BLUEPRINT_RECONCILIATION_STATUS"

SPAN_CLASSES = frozenset(
    {
        "UNCLASSIFIED",
        "NORMATIVE",
        "CONTEXT",
        "EXAMPLE",
        "DATED_IMPLEMENTATION_SKETCH",
        "FORMAT_ONLY",
    }
)
DISPOSITIONS = frozenset(
    {
        "ACCEPTED",
        "IMPLEMENTED",
        "SUPERSEDED",
        "CONFLICT",
        "OUT_OF_SCOPE",
        "N/A",
        "CANDIDATE",
    }
)
ANCHOR_TERMINAL_DISPOSITIONS = frozenset(
    {"ACCEPTED", "IMPLEMENTED", "SUPERSEDED", "OUT_OF_SCOPE", "N/A"}
)
REVIEW_CHALLENGES = (
    "AUTHORITY_CONFLICTS_CHALLENGED",
    "ASSUMPTIONS_CHALLENGED",
    "STALE_CLAIMS_CHALLENGED",
    "IMPLEMENTATION_NOT_TREATED_AS_INTENT",
)
TRACE_ARRAY_KEYS = (
    "acceptance_criteria",
    "architecture_decisions",
    "implementation_boundaries",
    "independent_evidence",
    "production_signals",
    "recovery_controls",
)
TRACE_BINDING_KEYS = frozenset({"id", "path", "sha256"})
FILE_BINDING_KEYS = frozenset({"path", "sha256"})


class BlueprintReconciliationError(ValueError):
    """The blueprint reconciliation cannot support the requested claim."""


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode("utf-8")


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_value(value: Any) -> str:
    return sha256_bytes(canonical_bytes(value))


def _reject_duplicate_pairs(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    value: dict[str, Any] = {}
    for key, item in pairs:
        if key in value:
            raise BlueprintReconciliationError(f"duplicate JSON key: {key}")
        value[key] = item
    return value


def strict_json(payload: bytes, label: str) -> Any:
    try:
        return json.loads(payload, object_pairs_hook=_reject_duplicate_pairs)
    except BlueprintReconciliationError:
        raise
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise BlueprintReconciliationError(f"{label} is not strict UTF-8 JSON: {error}") from error


def _object(value: Any, label: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise BlueprintReconciliationError(f"{label} must be an object")
    return value


def _exact_keys(value: Mapping[str, Any], keys: set[str], label: str) -> None:
    if set(value) != keys:
        missing = sorted(keys - set(value))
        extra = sorted(set(value) - keys)
        raise BlueprintReconciliationError(
            f"{label} keys are not exact (missing={missing}, extra={extra})"
        )


def _string(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise BlueprintReconciliationError(f"{label} must be a non-empty string")
    return value


def _sha256(value: Any, label: str) -> str:
    if not isinstance(value, str) or re.fullmatch(r"[0-9a-f]{64}", value) is None:
        raise BlueprintReconciliationError(f"{label} must be a lowercase SHA-256")
    return value


def _relative(value: Any, label: str) -> str:
    text = _string(value, label)
    path = PurePosixPath(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise BlueprintReconciliationError(f"{label} must be a normalized repository path")
    return text


def _real_file(path: Path, label: str) -> Path:
    try:
        metadata = path.lstat()
    except OSError as error:
        raise BlueprintReconciliationError(f"{label} is missing: {path}") from error
    if stat.S_ISLNK(metadata.st_mode) or not stat.S_ISREG(metadata.st_mode):
        raise BlueprintReconciliationError(f"{label} must be a real regular file: {path}")
    return path


def _repository_file(root: Path, relative: str, label: str) -> Path:
    """Resolve a binding without allowing a repository-relative path to escape."""
    repository_root = root.resolve()
    path = _real_file(repository_root / relative, label)
    try:
        path.resolve(strict=True).relative_to(repository_root)
    except (OSError, ValueError) as error:
        raise BlueprintReconciliationError(
            f"{label} escapes the repository root: {relative}"
        ) from error
    return path


def _bound_payload(
    relative: str,
    label: str,
    *,
    root: Path | None,
    bound_file_payloads: Mapping[str, bytes] | None,
) -> bytes:
    if root is not None:
        return _repository_file(root, relative, label).read_bytes()
    if bound_file_payloads is None or relative not in bound_file_payloads:
        raise BlueprintReconciliationError(
            f"{label} bytes are unavailable for self-contained validation"
        )
    payload = bound_file_payloads[relative]
    if not isinstance(payload, bytes):
        raise BlueprintReconciliationError(f"{label} retained payload must be bytes")
    return payload


def _timestamp(value: Any, label: str) -> datetime:
    text = _string(value, label)
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError as error:
        raise BlueprintReconciliationError(f"{label} is not ISO-8601") from error
    if parsed.tzinfo is None:
        raise BlueprintReconciliationError(f"{label} requires a timezone")
    return parsed.astimezone(timezone.utc)


def ledger_status(payload: bytes) -> str:
    try:
        text = payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise BlueprintReconciliationError(
            "BLUEPRINT_RECONCILIATION.md is not UTF-8"
        ) from error
    matches = re.findall(
        rf"<!--\s*{LEDGER_STATUS_MARKER}:\s*(INCOMPLETE|COMPLETE)\s*-->",
        text,
    )
    if len(matches) != 1:
        raise BlueprintReconciliationError(
            "BLUEPRINT_RECONCILIATION.md must contain exactly one machine status marker"
        )
    return matches[0]


def incomplete_ledger_marker() -> bytes:
    return f"<!-- {LEDGER_STATUS_MARKER}: INCOMPLETE -->\n".encode("utf-8")


def _file_binding(
    value: Any,
    label: str,
    *,
    root: Path | None,
    payload: bytes | None = None,
    bound_file_payloads: Mapping[str, bytes] | None = None,
) -> tuple[dict[str, str], bytes]:
    binding = _object(value, label)
    _exact_keys(binding, set(FILE_BINDING_KEYS), label)
    relative = _relative(binding["path"], f"{label}.path")
    digest = _sha256(binding["sha256"], f"{label}.sha256")
    if payload is None:
        payload = _bound_payload(
            relative,
            label,
            root=root,
            bound_file_payloads=bound_file_payloads,
        )
    if not isinstance(payload, bytes):
        raise BlueprintReconciliationError(f"{label} retained payload must be bytes")
    if sha256_bytes(payload) != digest:
        raise BlueprintReconciliationError(f"{label}.sha256 is stale")
    return {"path": relative, "sha256": digest}, payload


def _trace_binding(
    value: Any,
    label: str,
    *,
    root: Path | None,
    bound_file_payloads: Mapping[str, bytes] | None,
) -> dict[str, str]:
    binding = _object(value, label)
    _exact_keys(binding, set(TRACE_BINDING_KEYS), label)
    identifier = _string(binding["id"], f"{label}.id")
    file_binding, payload = _file_binding(
        {"path": binding["path"], "sha256": binding["sha256"]},
        label,
        root=root,
        bound_file_payloads=bound_file_payloads,
    )
    if identifier.encode("utf-8") not in payload:
        raise BlueprintReconciliationError(
            f"{label}.id is absent from its content-addressed target"
        )
    return {"id": identifier, **file_binding}


def _trace_array(
    value: Any,
    label: str,
    *,
    root: Path | None,
    bound_file_payloads: Mapping[str, bytes] | None,
    nonempty: bool,
) -> list[dict[str, str]]:
    if not isinstance(value, list) or (nonempty and not value):
        qualifier = "non-empty " if nonempty else ""
        raise BlueprintReconciliationError(
            f"{label} must be a {qualifier}content-addressed binding array"
        )
    result = [
        _trace_binding(
            item,
            f"{label}[{index}]",
            root=root,
            bound_file_payloads=bound_file_payloads,
        )
        for index, item in enumerate(value)
    ]
    identities = [(item["id"], item["path"], item["sha256"]) for item in result]
    if len(identities) != len(set(identities)):
        raise BlueprintReconciliationError(f"{label} contains duplicate bindings")
    return result


def _line_count(payload: bytes) -> int:
    try:
        text = payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise BlueprintReconciliationError("BLUEPRINT.md is not UTF-8") from error
    return len(text.splitlines())


def deterministic_segments(payload: bytes) -> list[dict[str, Any]]:
    """Return chapter-aware, bounded, exactly reconstructable byte segments."""
    try:
        payload.decode("utf-8")
    except UnicodeDecodeError as error:
        raise BlueprintReconciliationError("BLUEPRINT.md is not UTF-8") from error
    chapter_starts: list[tuple[int, str]] = []
    offset = 0
    for raw_line in payload.splitlines(keepends=True):
        if raw_line.startswith(b"# "):
            heading = raw_line.rstrip(b"\r\n")[2:].decode("utf-8")
            chapter_starts.append((offset, heading))
        offset += len(raw_line)
    if not chapter_starts or chapter_starts[0][0] != 0:
        raise BlueprintReconciliationError(
            "BLUEPRINT.md must begin with a level-one heading"
        )

    segments: list[dict[str, Any]] = []
    for chapter_index, (chapter_start, heading) in enumerate(chapter_starts):
        chapter_end = (
            chapter_starts[chapter_index + 1][0]
            if chapter_index + 1 < len(chapter_starts)
            else len(payload)
        )
        cursor = chapter_start
        part = 0
        while cursor < chapter_end:
            hard_end = min(chapter_end, cursor + MAX_SEGMENT_BYTES)
            end = hard_end
            if hard_end < chapter_end:
                newline = payload.rfind(b"\n", cursor + 1, hard_end + 1)
                if newline <= cursor:
                    raise BlueprintReconciliationError(
                        f"chapter {chapter_index} has no newline within the segment limit"
                    )
                end = newline + 1
            chunk = payload[cursor:end]
            try:
                chunk.decode("utf-8")
            except UnicodeDecodeError as error:
                raise BlueprintReconciliationError(
                    f"chapter {chapter_index} split is not UTF-8 safe"
                ) from error
            segments.append(
                {
                    "id": f"BP-SEG-{len(segments) + 1:04d}",
                    "chapter_index": chapter_index,
                    "chapter_heading": heading,
                    "part": part,
                    "start": cursor,
                    "end": end,
                    "bytes": len(chunk),
                    "sha256": sha256_bytes(chunk),
                }
            )
            cursor = end
            part += 1
    if b"".join(payload[item["start"] : item["end"]] for item in segments) != payload:
        raise BlueprintReconciliationError("deterministic segments do not reconstruct BLUEPRINT.md")
    return segments


def review_subject(manifest: Mapping[str, Any]) -> dict[str, Any]:
    return {
        key: manifest[key]
        for key in (
            "schema_version",
            "kind",
            "status",
            "preparer_id",
            "source",
            "ledger",
            "segmentation",
            "segments",
            "candidates",
        )
    }


def seal_manifest(value: Mapping[str, Any]) -> dict[str, Any]:
    result = dict(value)
    result["manifest_id"] = sha256_value(
        {key: item for key, item in result.items() if key != "manifest_id"}
    )
    return result


def build_incomplete_manifest(
    payload: bytes, ledger_payload: bytes | None = None
) -> dict[str, Any]:
    ledger_payload = ledger_payload or incomplete_ledger_marker()
    if ledger_status(ledger_payload) != "INCOMPLETE":
        raise BlueprintReconciliationError(
            "an incomplete manifest requires an INCOMPLETE human ledger"
        )
    segments = deterministic_segments(payload)
    rendered = []
    for index, segment in enumerate(segments):
        rendered.append(
            {
                **segment,
                "spans": [
                    {
                        "id": f"BP-SPAN-{index + 1:04d}",
                        "start": segment["start"],
                        "end": segment["end"],
                        "sha256": segment["sha256"],
                        "classification": "UNCLASSIFIED",
                        "candidate_ids": [],
                        "classification_rationale": None,
                    }
                ],
            }
        )
    value = {
        "schema_version": SCHEMA_VERSION,
        "kind": KIND,
        "status": "INCOMPLETE",
        "preparer_id": None,
        "source": {
            "path": CANONICAL_BLUEPRINT_PATH,
            "sha256": sha256_bytes(payload),
            "bytes": len(payload),
            "lines": _line_count(payload),
        },
        "ledger": {
            "path": CANONICAL_LEDGER_PATH,
            "sha256": sha256_bytes(ledger_payload),
            "status": "INCOMPLETE",
        },
        "segmentation": {
            "algorithm": SEGMENTATION_ALGORITHM,
            "max_segment_bytes": MAX_SEGMENT_BYTES,
            "chapter_count": len({item["chapter_index"] for item in segments}),
            "segment_count": len(segments),
        },
        "segments": rendered,
        "candidates": [],
        "independent_review": None,
        "manifest_id": "",
    }
    return seal_manifest(value)


def _string_array(value: Any, label: str, *, nonempty: bool) -> list[str]:
    if (
        not isinstance(value, list)
        or (nonempty and not value)
        or any(not isinstance(item, str) or not item.strip() for item in value)
        or len(value) != len(set(value))
    ):
        requirement = "non-empty " if nonempty else ""
        raise BlueprintReconciliationError(
            f"{label} must be a {requirement}unique string array"
        )
    return value


def _register_bound_file(
    registry: dict[str, str], binding: Mapping[str, Any], label: str
) -> None:
    relative = _relative(binding["path"], f"{label}.path")
    digest = _sha256(binding["sha256"], f"{label}.sha256")
    prior = registry.get(relative)
    if prior is not None and prior != digest:
        raise BlueprintReconciliationError(
            f"{label} conflicts with another binding for {relative}"
        )
    registry[relative] = digest


def _register_candidate_files(
    registry: dict[str, str], candidate: Mapping[str, Any], label: str
) -> None:
    requirement = candidate["requirement"]
    if requirement is not None:
        _register_bound_file(registry, requirement, f"{label}.requirement")
    for key in TRACE_ARRAY_KEYS:
        for index, binding in enumerate(candidate[key]):
            _register_bound_file(registry, binding, f"{label}.{key}[{index}]")
    successor = candidate["successor"]
    if successor is not None:
        _register_bound_file(registry, successor, f"{label}.successor")
    owner_decision = candidate["owner_decision"]
    if owner_decision is not None:
        _register_bound_file(registry, owner_decision, f"{label}.owner_decision")


def _validate_candidate(
    candidate: Any,
    *,
    index: int,
    span_payloads: Mapping[str, bytes],
    span_order: Mapping[str, int],
    span_candidates: Mapping[str, list[str]],
    root: Path | None,
    bound_file_payloads: Mapping[str, bytes] | None,
    mode: str,
    cryptographically_verified_owner_receipts: Collection[str],
) -> dict[str, Any]:
    label = f"candidates[{index}]"
    candidate = _object(candidate, label)
    _exact_keys(
        candidate,
        {
            "id",
            "source_span_ids",
            "statement_sha256",
            "disposition",
            "authoritative_outcome",
            "requirement",
            *TRACE_ARRAY_KEYS,
            "successor",
            "reason",
            "blocking_phase",
            "owner_decision",
        },
        label,
    )
    candidate_id = _string(candidate["id"], f"{label}.id")
    if re.fullmatch(r"BP-CAND-[0-9]{4,}", candidate_id) is None:
        raise BlueprintReconciliationError(f"{label}.id is not a stable blueprint candidate id")
    span_ids = _string_array(
        candidate["source_span_ids"], f"{label}.source_span_ids", nonempty=True
    )
    if any(span_id not in span_payloads for span_id in span_ids):
        raise BlueprintReconciliationError(f"{label} references an unknown span")
    if span_ids != sorted(span_ids, key=span_order.__getitem__):
        raise BlueprintReconciliationError(f"{label}.source_span_ids are not in source order")
    if any(span_candidates[span_id] != [candidate_id] for span_id in span_ids):
        raise BlueprintReconciliationError(f"{label} does not map bidirectionally to its normative spans")
    if _sha256(candidate["statement_sha256"], f"{label}.statement_sha256") != sha256_bytes(
        b"".join(span_payloads[span_id] for span_id in span_ids)
    ):
        raise BlueprintReconciliationError(f"{label}.statement_sha256 is stale")
    disposition = candidate["disposition"]
    if disposition not in DISPOSITIONS:
        raise BlueprintReconciliationError(f"{label}.disposition is invalid")
    arrays = {
        key: _trace_array(
            candidate[key],
            f"{label}.{key}",
            root=root,
            bound_file_payloads=bound_file_payloads,
            nonempty=False,
        )
        for key in TRACE_ARRAY_KEYS
    }
    reason = candidate["reason"]
    blocking_phase = candidate["blocking_phase"]
    for key, item in (
        ("reason", reason),
        ("blocking_phase", blocking_phase),
        ("authoritative_outcome", candidate["authoritative_outcome"]),
    ):
        if item is not None and (not isinstance(item, str) or not item.strip()):
            raise BlueprintReconciliationError(f"{label}.{key} must be null or non-empty")

    successor = candidate["successor"]
    owner_decision = candidate["owner_decision"]
    requirement = candidate["requirement"]
    if disposition in ANCHOR_TERMINAL_DISPOSITIONS:
        _string(candidate["authoritative_outcome"], f"{label}.authoritative_outcome")
        requirement = _trace_binding(
            requirement,
            f"{label}.requirement",
            root=root,
            bound_file_payloads=bound_file_payloads,
        )
        if not arrays["acceptance_criteria"]:
            raise BlueprintReconciliationError(
                f"{label}.acceptance_criteria is required for {disposition}"
            )
    elif candidate["authoritative_outcome"] is not None or requirement is not None:
        raise BlueprintReconciliationError(
            f"{label}.authoritative_outcome and requirement must remain null while "
            f"{disposition} is nonterminal"
        )

    if disposition in {"ACCEPTED", "IMPLEMENTED"}:
        for key, items in arrays.items():
            if not items:
                raise BlueprintReconciliationError(
                    f"{label}.{key} is required for {disposition}"
                )
        if successor is not None or blocking_phase is not None or owner_decision is not None:
            raise BlueprintReconciliationError(f"{label} has fields incompatible with {disposition}")
    elif disposition == "SUPERSEDED":
        successor = _object(successor, f"{label}.successor")
        _exact_keys(successor, {"authority_id", "path", "sha256"}, f"{label}.successor")
        _string(successor["authority_id"], f"{label}.successor.authority_id")
        successor_path = _relative(successor["path"], f"{label}.successor.path")
        successor_sha = _sha256(successor["sha256"], f"{label}.successor.sha256")
        _string(reason, f"{label}.reason")
        _, successor_payload = _file_binding(
            {"path": successor_path, "sha256": successor_sha},
            f"{label}.successor",
            root=root,
            bound_file_payloads=bound_file_payloads,
        )
        if successor["authority_id"].encode("utf-8") not in successor_payload:
            raise BlueprintReconciliationError(
                f"{label}.successor.authority_id is absent from its target"
            )
        if blocking_phase is not None or owner_decision is not None:
            raise BlueprintReconciliationError(f"{label} has fields incompatible with SUPERSEDED")
    elif disposition in {"OUT_OF_SCOPE", "N/A"}:
        _string(reason, f"{label}.reason")
        if successor is not None or blocking_phase is not None:
            raise BlueprintReconciliationError(f"{label} has fields incompatible with {disposition}")
        if any(arrays[key] for key in TRACE_ARRAY_KEYS if key != "acceptance_criteria"):
            raise BlueprintReconciliationError(
                f"{label} may cite only exclusion acceptance criteria for {disposition}"
            )
        binding, receipt_payload = _file_binding(
            owner_decision,
            f"{label}.owner_decision",
            root=root,
            bound_file_payloads=bound_file_payloads,
        )
        receipt = _object(
            strict_json(receipt_payload, f"{label}.owner_decision"),
            f"{label}.owner_decision",
        )
        _exact_keys(
            receipt,
            {
                "schema_version",
                "kind",
                "decision_id",
                "owner_id",
                "key_id",
                "decided_at",
                "subject_sha256",
                "disposition",
                "reason",
                "signature",
            },
            f"{label}.owner_decision",
        )
        if receipt["schema_version"] != 1 or receipt["kind"] != OWNER_DECISION_KIND:
            raise BlueprintReconciliationError(
                f"{label}.owner_decision schema is unsupported"
            )
        for key in ("decision_id", "owner_id", "key_id", "signature"):
            _string(receipt[key], f"{label}.owner_decision.{key}")
        _timestamp(receipt["decided_at"], f"{label}.owner_decision.decided_at")
        owner_subject = {
            key: value
            for key, value in candidate.items()
            if key != "owner_decision"
        }
        if (
            receipt["subject_sha256"] != sha256_value(owner_subject)
            or receipt["disposition"] != disposition
            or receipt["reason"] != reason
        ):
            raise BlueprintReconciliationError(
                f"{label}.owner_decision does not authorize this exact exclusion"
            )
        if mode == "anchor" and binding["sha256"] not in cryptographically_verified_owner_receipts:
            raise BlueprintReconciliationError(
                f"{label}.owner_decision lacks verification against the pinned owner-key registry"
            )
    else:
        _string(reason, f"{label}.reason")
        _string(blocking_phase, f"{label}.blocking_phase")
        if (
            successor is not None
            or owner_decision is not None
            or any(arrays.values())
        ):
            raise BlueprintReconciliationError(f"{label} has terminal evidence while {disposition}")
    return candidate


def _validate_review(
    review: Any,
    *,
    manifest: Mapping[str, Any],
    spans: list[Mapping[str, Any]],
    root: Path | None,
    bound_file_payloads: Mapping[str, bytes] | None,
    evidence_payload: bytes | None,
    mode: str,
    verified_execution_receipts: Collection[str],
) -> list[dict[str, str]]:
    review = _object(review, "independent_review")
    _exact_keys(
        review,
        {
            "reviewer",
            "reviewed_at",
            "method",
            "subject_sha256",
            "evidence",
            "receipt_sha256",
        },
        "independent_review",
    )
    reviewer = _string(review["reviewer"], "independent_review.reviewer")
    reviewed_at = _string(review["reviewed_at"], "independent_review.reviewed_at")
    method = _string(review["method"], "independent_review.method")
    _timestamp(reviewed_at, "independent_review.reviewed_at")
    if method != "CAPTURED_FRESH_PROCESS":
        raise BlueprintReconciliationError(
            "independent_review.method must be CAPTURED_FRESH_PROCESS"
        )
    preparer = _string(manifest.get("preparer_id"), "preparer_id")
    if reviewer == preparer:
        raise BlueprintReconciliationError(
            "independent reviewer must differ from the manifest preparer"
        )
    subject_sha = _sha256(review["subject_sha256"], "independent_review.subject_sha256")
    expected_subject = sha256_value(review_subject(manifest))
    if subject_sha != expected_subject:
        raise BlueprintReconciliationError("independent-review subject is stale")
    evidence = _object(review["evidence"], "independent_review.evidence")
    _exact_keys(evidence, {"path", "sha256"}, "independent_review.evidence")
    evidence_binding, evidence_payload = _file_binding(
        evidence,
        "independent_review.evidence",
        root=root,
        payload=evidence_payload,
        bound_file_payloads=bound_file_payloads,
    )
    evidence_sha = evidence_binding["sha256"]
    if not evidence_payload:
        raise BlueprintReconciliationError("independent-review evidence is empty")
    evidence_value = _object(strict_json(evidence_payload, "independent-review evidence"), "independent-review evidence")
    _exact_keys(
        evidence_value,
        {
            "schema_version",
            "kind",
            "preparer_id",
            "reviewer",
            "reviewed_at",
            "subject_sha256",
            "execution",
            "challenge_attestations",
            "span_reviews",
            "limitations",
            "conclusion",
        },
        "independent-review evidence",
    )
    execution = _object(
        evidence_value["execution"], "independent-review evidence.execution"
    )
    _exact_keys(
        execution,
        {
            "run_id",
            "tool",
            "executable_sha256",
            "process_nonce",
            "fresh_process",
            "exit_code",
            "capture",
        },
        "independent-review evidence.execution",
    )
    _string(execution["run_id"], "independent-review evidence.execution.run_id")
    _string(execution["tool"], "independent-review evidence.execution.tool")
    _sha256(
        execution["executable_sha256"],
        "independent-review evidence.execution.executable_sha256",
    )
    _sha256(
        execution["process_nonce"],
        "independent-review evidence.execution.process_nonce",
    )
    if execution["fresh_process"] is not True or execution["exit_code"] != 0:
        raise BlueprintReconciliationError(
            "independent-review execution was not a successful fresh process"
        )
    capture_binding, _ = _file_binding(
        execution["capture"],
        "independent-review evidence.execution.capture",
        root=root,
        bound_file_payloads=bound_file_payloads,
    )
    challenge_attestations = _string_array(
        evidence_value["challenge_attestations"],
        "independent-review evidence.challenge_attestations",
        nonempty=True,
    )
    if challenge_attestations != list(REVIEW_CHALLENGES):
        raise BlueprintReconciliationError(
            "independent-review semantic challenges are incomplete"
        )
    span_reviews = evidence_value["span_reviews"]
    if not isinstance(span_reviews, list) or len(span_reviews) != len(spans):
        raise BlueprintReconciliationError(
            "independent-review span coverage is incomplete"
        )
    expected_span_reviews = []
    for span in spans:
        expected_span_reviews.append(
            {
                "span_id": span["id"],
                "subject_sha256": sha256_value(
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
        )
    if span_reviews != expected_span_reviews:
        raise BlueprintReconciliationError(
            "independent-review span classifications/rationales are stale or unconfirmed"
        )
    limitations = evidence_value["limitations"]
    if not isinstance(limitations, list) or any(
        not isinstance(item, str) or not item.strip() for item in limitations
    ):
        raise BlueprintReconciliationError(
            "independent-review evidence.limitations must be a string array"
        )
    if (
        evidence_value["schema_version"] != 2
        or evidence_value["kind"] != REVIEW_KIND
        or evidence_value["preparer_id"] != preparer
        or evidence_value["reviewer"] != reviewer
        or evidence_value["reviewed_at"] != reviewed_at
        or evidence_value["subject_sha256"] != subject_sha
        or evidence_value["conclusion"] != "APPROVED_FOR_ANCHOR"
    ):
        raise BlueprintReconciliationError("independent-review evidence does not approve this exact subject")
    if limitations:
        raise BlueprintReconciliationError(
            "independent-review evidence retains unresolved limitations"
        )
    if mode == "anchor" and evidence_sha not in verified_execution_receipts:
        raise BlueprintReconciliationError(
            "independent-review receipt lacks trusted fresh-process execution verification"
        )
    expected_receipt = sha256_value(
        {key: item for key, item in review.items() if key != "receipt_sha256"}
    )
    if _sha256(review["receipt_sha256"], "independent_review.receipt_sha256") != expected_receipt:
        raise BlueprintReconciliationError("independent-review receipt is stale")
    return [evidence_binding, capture_binding]


def validate_manifest_data(
    manifest: Any,
    blueprint_payload: bytes,
    *,
    mode: str,
    root: Path | None = None,
    review_evidence_payload: bytes | None = None,
    ledger_payload: bytes | None = None,
    bound_file_payloads: Mapping[str, bytes] | None = None,
    verified_review_execution_receipts: Collection[str] = (),
    cryptographically_verified_owner_receipts: Collection[str] = (),
) -> dict[str, Any]:
    if mode not in {"structure", "anchor"}:
        raise BlueprintReconciliationError("mode must be structure or anchor")
    manifest = _object(manifest, "blueprint reconciliation manifest")
    _exact_keys(
        manifest,
        {
            "schema_version",
            "kind",
            "status",
            "preparer_id",
            "source",
            "ledger",
            "segmentation",
            "segments",
            "candidates",
            "independent_review",
            "manifest_id",
        },
        "blueprint reconciliation manifest",
    )
    if manifest["schema_version"] != SCHEMA_VERSION or manifest["kind"] != KIND:
        raise BlueprintReconciliationError("unsupported blueprint reconciliation schema")
    if manifest["status"] not in {"INCOMPLETE", "COMPLETE"}:
        raise BlueprintReconciliationError("blueprint reconciliation status is invalid")
    if manifest["status"] == "COMPLETE":
        _string(manifest["preparer_id"], "preparer_id")
    elif manifest["preparer_id"] is not None:
        _string(manifest["preparer_id"], "preparer_id")
    expected_manifest_id = sha256_value(
        {key: item for key, item in manifest.items() if key != "manifest_id"}
    )
    if _sha256(manifest["manifest_id"], "manifest_id") != expected_manifest_id:
        raise BlueprintReconciliationError("blueprint reconciliation manifest_id is stale")

    source = _object(manifest["source"], "source")
    _exact_keys(source, {"path", "sha256", "bytes", "lines"}, "source")
    if source["path"] != CANONICAL_BLUEPRINT_PATH:
        raise BlueprintReconciliationError("source.path must be BLUEPRINT.md")
    if (
        source["sha256"] != sha256_bytes(blueprint_payload)
        or source["bytes"] != len(blueprint_payload)
        or source["lines"] != _line_count(blueprint_payload)
    ):
        raise BlueprintReconciliationError("BLUEPRINT.md source identity is stale")

    ledger = _object(manifest["ledger"], "ledger")
    _exact_keys(ledger, {"path", "sha256", "status"}, "ledger")
    if ledger["path"] != CANONICAL_LEDGER_PATH:
        raise BlueprintReconciliationError(
            "ledger.path must be docs/architecture/BLUEPRINT_RECONCILIATION.md"
        )
    ledger_binding, ledger_bytes = _file_binding(
        {"path": ledger["path"], "sha256": ledger["sha256"]},
        "ledger",
        root=root,
        payload=ledger_payload,
        bound_file_payloads=bound_file_payloads,
    )
    bound_files: dict[str, str] = {}
    _register_bound_file(bound_files, ledger_binding, "ledger")
    if ledger["status"] not in {"INCOMPLETE", "COMPLETE"}:
        raise BlueprintReconciliationError("ledger.status is invalid")
    if ledger_bytes is not None and ledger_status(ledger_bytes) != ledger["status"]:
        raise BlueprintReconciliationError("human ledger status binding is stale")
    if ledger["status"] != manifest["status"]:
        raise BlueprintReconciliationError(
            "human ledger and machine manifest status disagree"
        )

    expected_segments = deterministic_segments(blueprint_payload)
    segmentation = _object(manifest["segmentation"], "segmentation")
    _exact_keys(
        segmentation,
        {"algorithm", "max_segment_bytes", "chapter_count", "segment_count"},
        "segmentation",
    )
    expected_segmentation = {
        "algorithm": SEGMENTATION_ALGORITHM,
        "max_segment_bytes": MAX_SEGMENT_BYTES,
        "chapter_count": len({item["chapter_index"] for item in expected_segments}),
        "segment_count": len(expected_segments),
    }
    if segmentation != expected_segmentation:
        raise BlueprintReconciliationError("segmentation contract is stale")
    segments = manifest["segments"]
    if not isinstance(segments, list) or len(segments) != len(expected_segments):
        raise BlueprintReconciliationError("segment inventory is incomplete")

    span_payloads: dict[str, bytes] = {}
    span_order: dict[str, int] = {}
    span_candidates: dict[str, list[str]] = {}
    normalized_spans: list[dict[str, Any]] = []
    unclassified: list[str] = []
    for index, (raw, expected) in enumerate(zip(segments, expected_segments)):
        label = f"segments[{index}]"
        segment = _object(raw, label)
        _exact_keys(segment, {*expected.keys(), "spans"}, label)
        if {key: segment[key] for key in expected} != expected:
            raise BlueprintReconciliationError(f"{label} identity/range/hash is stale")
        spans = segment["spans"]
        if not isinstance(spans, list) or not spans:
            raise BlueprintReconciliationError(f"{label}.spans must be non-empty")
        cursor = expected["start"]
        for raw_span in spans:
            span_index = len(span_order)
            span_label = f"{label}.spans[{len(span_order)}]"
            span = _object(raw_span, span_label)
            _exact_keys(
                span,
                {
                    "id",
                    "start",
                    "end",
                    "sha256",
                    "classification",
                    "candidate_ids",
                    "classification_rationale",
                },
                span_label,
            )
            expected_id = f"BP-SPAN-{span_index + 1:04d}"
            if span["id"] != expected_id or span["id"] in span_order:
                raise BlueprintReconciliationError("span ids must be globally contiguous and ordered")
            if (
                isinstance(span["start"], bool)
                or not isinstance(span["start"], int)
                or isinstance(span["end"], bool)
                or not isinstance(span["end"], int)
                or span["start"] != cursor
                or span["end"] <= span["start"]
                or span["end"] > expected["end"]
            ):
                raise BlueprintReconciliationError(f"{span_label} creates a gap, overlap, or invalid range")
            payload = blueprint_payload[span["start"] : span["end"]]
            if _sha256(span["sha256"], f"{span_label}.sha256") != sha256_bytes(payload):
                raise BlueprintReconciliationError(f"{span_label}.sha256 is stale")
            classification = span["classification"]
            if classification not in SPAN_CLASSES:
                raise BlueprintReconciliationError(f"{span_label}.classification is invalid")
            candidate_ids = _string_array(
                span["candidate_ids"], f"{span_label}.candidate_ids", nonempty=False
            )
            if classification == "NORMATIVE" and len(candidate_ids) != 1:
                raise BlueprintReconciliationError(
                    f"{span_label} normative span must map to exactly one candidate"
                )
            if classification != "NORMATIVE" and candidate_ids:
                raise BlueprintReconciliationError(
                    f"{span_label} non-normative span cannot map to a candidate"
                )
            if classification == "UNCLASSIFIED":
                unclassified.append(span["id"])
                if span["classification_rationale"] is not None:
                    raise BlueprintReconciliationError(
                        f"{span_label}.classification_rationale must be null while unclassified"
                    )
            else:
                rationale = _string(
                    span["classification_rationale"],
                    f"{span_label}.classification_rationale",
                )
                if len(rationale) < 20:
                    raise BlueprintReconciliationError(
                        f"{span_label}.classification_rationale is not substantive"
                    )
            span_order[span["id"]] = span_index
            span_payloads[span["id"]] = payload
            span_candidates[span["id"]] = candidate_ids
            normalized_spans.append(span)
            cursor = span["end"]
        if cursor != expected["end"]:
            raise BlueprintReconciliationError(f"{label}.spans leave a byte gap")

    candidates = manifest["candidates"]
    if not isinstance(candidates, list):
        raise BlueprintReconciliationError("candidates must be an array")
    candidate_ids: list[str] = []
    normalized_candidates = []
    for index, candidate in enumerate(candidates):
        normalized = _validate_candidate(
            candidate,
            index=index,
            span_payloads=span_payloads,
            span_order=span_order,
            span_candidates=span_candidates,
            root=root,
            bound_file_payloads=bound_file_payloads,
            mode=mode,
            cryptographically_verified_owner_receipts=(
                cryptographically_verified_owner_receipts
            ),
        )
        candidate_ids.append(normalized["id"])
        normalized_candidates.append(normalized)
        _register_candidate_files(bound_files, normalized, f"candidates[{index}]")
    if candidate_ids != sorted(set(candidate_ids)):
        raise BlueprintReconciliationError("candidate ids must be ordered and unique")
    normative_candidate_ids = sorted(
        {
            candidate_ids_for_span[0]
        for span_id, candidate_ids_for_span in span_candidates.items()
        if candidate_ids_for_span
        }
    )
    if normative_candidate_ids != candidate_ids:
        raise BlueprintReconciliationError("normative spans and candidate inventory differ")

    review = manifest["independent_review"]
    if review is not None:
        review_file_bindings = _validate_review(
            review,
            manifest=manifest,
            spans=normalized_spans,
            root=root,
            bound_file_payloads=bound_file_payloads,
            evidence_payload=review_evidence_payload,
            mode=mode,
            verified_execution_receipts=verified_review_execution_receipts,
        )
        for index, binding in enumerate(review_file_bindings):
            _register_bound_file(
                bound_files, binding, f"independent_review.bound_files[{index}]"
            )
    if mode == "anchor":
        if manifest["status"] != "COMPLETE":
            raise BlueprintReconciliationError("blueprint reconciliation remains INCOMPLETE")
        if unclassified:
            raise BlueprintReconciliationError(
                f"blueprint reconciliation contains unclassified spans: {unclassified[:3]}"
            )
        if not normalized_candidates:
            raise BlueprintReconciliationError("complete blueprint reconciliation has no normative candidates")
        nonterminal = [
            item["id"]
            for item in normalized_candidates
            if item["disposition"] not in ANCHOR_TERMINAL_DISPOSITIONS
        ]
        if nonterminal:
            raise BlueprintReconciliationError(
                f"anchor-scope blueprint candidates are nonterminal: {nonterminal[:3]}"
            )
        if review is None:
            raise BlueprintReconciliationError("independent-review receipt is missing")

    review_binding = None
    if review is not None:
        review_binding = {
            "path": review["evidence"]["path"],
            "sha256": review["evidence"]["sha256"],
            "receipt_sha256": review["receipt_sha256"],
            "subject_sha256": review["subject_sha256"],
        }
    return {
        "status": manifest["status"],
        "manifest_id": manifest["manifest_id"],
        "source": dict(source),
        "ledger": {
            **ledger_binding,
            "status": ledger["status"],
        },
        "segment_count": len(segments),
        "span_count": len(span_order),
        "candidate_count": len(candidates),
        "unclassified_count": len(unclassified),
        "review": review_binding,
        "bound_files": [
            {"path": path, "sha256": digest}
            for path, digest in sorted(bound_files.items())
        ],
    }


def validate_repository(
    root: Path | str,
    *,
    mode: str,
    manifest_path: Path | str | None = None,
    verified_review_execution_receipts: Collection[str] = (),
    cryptographically_verified_owner_receipts: Collection[str] = (),
) -> dict[str, Any]:
    root = Path(root).resolve()
    manifest_file = Path(manifest_path or root / CANONICAL_MANIFEST_PATH).resolve()
    if manifest_file != root / CANONICAL_MANIFEST_PATH:
        raise BlueprintReconciliationError("blueprint manifest must use its canonical repository path")
    manifest_bytes = _real_file(manifest_file, "blueprint reconciliation manifest").read_bytes()
    manifest = strict_json(manifest_bytes, "blueprint reconciliation manifest")
    blueprint_bytes = _real_file(root / CANONICAL_BLUEPRINT_PATH, "BLUEPRINT.md").read_bytes()
    ledger_bytes = _real_file(
        root / CANONICAL_LEDGER_PATH, "BLUEPRINT_RECONCILIATION.md"
    ).read_bytes()
    return _validate_repository_payloads(
        root,
        manifest,
        manifest_bytes,
        blueprint_bytes,
        ledger_bytes,
        mode=mode,
        verified_review_execution_receipts=verified_review_execution_receipts,
        cryptographically_verified_owner_receipts=(
            cryptographically_verified_owner_receipts
        ),
    )


def _validate_repository_payloads(
    root: Path,
    manifest: Any,
    manifest_bytes: bytes,
    blueprint_bytes: bytes,
    ledger_bytes: bytes,
    *,
    mode: str,
    verified_review_execution_receipts: Collection[str] = (),
    cryptographically_verified_owner_receipts: Collection[str] = (),
) -> dict[str, Any]:
    """The exact validation validate_repository applies to the canonical bytes."""
    result = validate_manifest_data(
        manifest,
        blueprint_bytes,
        mode=mode,
        root=root,
        ledger_payload=ledger_bytes,
        verified_review_execution_receipts=verified_review_execution_receipts,
        cryptographically_verified_owner_receipts=(
            cryptographically_verified_owner_receipts
        ),
    )
    result["manifest"] = {
        "path": CANONICAL_MANIFEST_PATH,
        "sha256": sha256_bytes(manifest_bytes),
    }
    return result


class _SelftestFixtureError(Exception):
    """A hostile fixture could not be derived; the case is reported as failed."""


def _flip_hex(value: str) -> str:
    return ("1" if value[0] == "0" else "0") + value[1:]


def _multi_span_segment(manifest: dict[str, Any]) -> dict[str, Any]:
    for segment in manifest["segments"]:
        if len(segment["spans"]) >= 2:
            return segment
    raise _SelftestFixtureError("no segment has two or more spans")


def _first_span(manifest: dict[str, Any], classification: str) -> dict[str, Any]:
    for segment in manifest["segments"]:
        for span in segment["spans"]:
            if span["classification"] == classification:
                return span
    raise _SelftestFixtureError(f"no {classification} span")


def _hostile_status_ledger(
    manifest: dict[str, Any], ledger: bytes
) -> tuple[dict[str, Any], bytes]:
    current = ledger_status(ledger)
    other = "INCOMPLETE" if current == "COMPLETE" else "COMPLETE"
    mutated = re.sub(
        rf"(<!--\s*{LEDGER_STATUS_MARKER}:\s*){current}(\s*-->)",
        rf"\g<1>{other}\g<2>",
        ledger.decode("utf-8"),
    ).encode("utf-8")
    if mutated == ledger:
        raise _SelftestFixtureError("ledger status marker was not rewritten")
    manifest["ledger"]["sha256"] = sha256_bytes(mutated)
    return manifest, mutated


def _structure_selftest_cases() -> list[tuple[str, str, Any]]:
    """(name, expected rejection fragment, mutate(manifest, blueprint, ledger)).

    mutate returns (manifest, blueprint, ledger, reseal).  Resealing recomputes
    manifest_id with the real seal_manifest so the targeted check is reached.
    """

    def tampered_manifest_id(m, b, l):
        m["manifest_id"] = _flip_hex(m["manifest_id"])
        return m, b, l, False

    def tampered_blueprint_source(m, b, l):
        return m, b + b"\n", l, True

    def tampered_ledger_digest(m, b, l):
        m["ledger"]["sha256"] = _flip_hex(m["ledger"]["sha256"])
        return m, b, l, True

    def ledger_status_mismatch(m, b, l):
        m, l = _hostile_status_ledger(m, l)
        return m, b, l, True

    def missing_segment(m, b, l):
        del m["segments"][-1]
        return m, b, l, True

    def tampered_segment_hash(m, b, l):
        m["segments"][0]["sha256"] = _flip_hex(m["segments"][0]["sha256"])
        return m, b, l, True

    def overlapping_span(m, b, l):
        _multi_span_segment(m)["spans"][1]["start"] -= 1
        return m, b, l, True

    def out_of_range_span(m, b, l):
        _multi_span_segment(m)["spans"][-1]["end"] += 1
        return m, b, l, True

    def span_byte_gap(m, b, l):
        del _multi_span_segment(m)["spans"][-1]
        return m, b, l, True

    def duplicate_span_id(m, b, l):
        spans = _multi_span_segment(m)["spans"]
        spans[1]["id"] = spans[0]["id"]
        return m, b, l, True

    def orphan_normative_span(m, b, l):
        _first_span(m, "NORMATIVE")["candidate_ids"] = []
        return m, b, l, True

    def stale_candidate_statement(m, b, l):
        if not m["candidates"]:
            raise _SelftestFixtureError("no candidates")
        candidate = m["candidates"][0]
        candidate["statement_sha256"] = _flip_hex(candidate["statement_sha256"])
        return m, b, l, True

    def duplicate_candidate_id(m, b, l):
        if not m["candidates"]:
            raise _SelftestFixtureError("no candidates")
        m["candidates"].insert(1, json.loads(json.dumps(m["candidates"][0])))
        return m, b, l, True

    return [
        ("tampered_manifest_id", "manifest_id is stale", tampered_manifest_id),
        ("tampered_blueprint_source", "source identity is stale", tampered_blueprint_source),
        ("tampered_ledger_digest", "ledger.sha256 is stale", tampered_ledger_digest),
        ("ledger_status_mismatch", "human ledger status binding is stale", ledger_status_mismatch),
        ("missing_segment", "segment inventory is incomplete", missing_segment),
        ("tampered_segment_hash", "identity/range/hash is stale", tampered_segment_hash),
        ("overlapping_span", "creates a gap, overlap, or invalid range", overlapping_span),
        ("out_of_range_span", "creates a gap, overlap, or invalid range", out_of_range_span),
        ("span_byte_gap", "spans leave a byte gap", span_byte_gap),
        ("duplicate_span_id", "span ids must be globally contiguous", duplicate_span_id),
        ("orphan_normative_span", "must map to exactly one candidate", orphan_normative_span),
        ("stale_candidate_statement", "candidates[0].statement_sha256 is stale", stale_candidate_statement),
        ("duplicate_candidate_id", "candidate ids must be ordered and unique", duplicate_candidate_id),
    ]


def _selftest_classify(
    root: Path, manifest_bytes: bytes, blueprint: bytes, ledger: bytes
) -> dict[str, Any]:
    """Classify in-memory bytes through the real structure-mode validation."""
    return _validate_repository_payloads(
        root,
        strict_json(manifest_bytes, "blueprint reconciliation manifest"),
        manifest_bytes,
        blueprint,
        ledger,
        mode="structure",
    )


def selftest(root: Path | str) -> tuple[list[str], int]:
    """Return (failed case names, hostile case count) for --structure.

    Inputs are the real repository bytes, read once and never written; every
    hostile case mutates a fresh in-memory copy.
    """
    root = Path(root).resolve()
    failed: list[str] = []
    try:
        manifest_bytes = _real_file(
            root / CANONICAL_MANIFEST_PATH, "blueprint reconciliation manifest"
        ).read_bytes()
        blueprint = _real_file(root / CANONICAL_BLUEPRINT_PATH, "BLUEPRINT.md").read_bytes()
        ledger = _real_file(
            root / CANONICAL_LEDGER_PATH, "BLUEPRINT_RECONCILIATION.md"
        ).read_bytes()
    except BlueprintReconciliationError:
        return ["load_repository_inputs"], 0
    try:
        _selftest_classify(root, manifest_bytes, blueprint, ledger)
    except Exception:  # noqa: BLE001 - any rejection of clean inputs is a failure
        failed.append("clean_repository_inputs")
    cases = _structure_selftest_cases()
    for name, expected, mutate in cases:
        try:
            manifest = strict_json(manifest_bytes, "blueprint reconciliation manifest")
            manifest, hostile_blueprint, hostile_ledger, reseal = mutate(
                manifest, blueprint, ledger
            )
            if reseal:
                manifest = seal_manifest(manifest)
            hostile_bytes = canonical_bytes(manifest)
        except Exception:  # noqa: BLE001 - an underivable fixture proves nothing
            failed.append(name)
            continue
        try:
            _selftest_classify(root, hostile_bytes, hostile_blueprint, hostile_ledger)
        except BlueprintReconciliationError as error:
            if expected not in str(error):
                failed.append(name)
            continue
        except Exception:  # noqa: BLE001 - only a classified rejection counts
            failed.append(name)
            continue
        failed.append(name)
    return failed, len(cases)


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root")
    parser.add_argument("--manifest")
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--structure", action="store_true")
    modes.add_argument("--anchor", action="store_true")
    modes.add_argument("--selftest", action="store_true")
    return parser


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    # argv None: argparse reads the process arguments itself.  This frozen
    # review-runtime module may import only the stdlib allowlisted in
    # control_plane.py, which does not include the interpreter module.
    return _parser().parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)
    if args.selftest:
        root = args.root if args.root is not None else Path(__file__).resolve().parents[2]
        failed, count = selftest(root)
        if failed:
            # parser.exit writes to stderr and exits with the given status.
            _parser().exit(
                1,
                "".join(
                    f"blueprint-reconciliation: SELFTEST FAIL {name}\n" for name in failed
                ),
            )
        print(f"blueprint-reconciliation: SELFTEST PASS {count} hostile cases classified")
        return 0
    mode = "structure" if args.structure else "anchor"
    try:
        result = validate_repository(
            args.root if args.root is not None else ".",
            mode=mode,
            manifest_path=args.manifest,
        )
    except BlueprintReconciliationError as error:
        print(f"FAIL: {error}")
        return 1
    print(
        "PASS: blueprint reconciliation "
        f"mode={mode} status={result['status']} manifest_id={result['manifest_id']} "
        f"segments={result['segment_count']} spans={result['span_count']} "
        f"candidates={result['candidate_count']} unclassified={result['unclassified_count']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
