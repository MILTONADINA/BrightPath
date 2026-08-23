#!/usr/bin/env python3
"""Fail-closed receipts and transitions for the masterpiece audit loop.

This module deliberately does not infer completion from prose, filenames, or a
counter in state.json.  Every transition is derived from content-addressed
inputs and is written atomically.  The commands are safe to exercise against
fixtures; none of them dispatches agents, commits, deploys, or applies data.
"""

from __future__ import annotations

import argparse
import fnmatch
import hashlib
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any, Iterable


LANE_RECEIPT_VERSION = 1
LANE_DRAFT_VERSION = 1
LANE_REDUCER_VERSION = 2
AUDIT_LEDGER_VERSION = 2
ANCHOR_VERSION = 2
QUALIFICATION_VERSION = 2
MAX_TASK_FILES = 40
PARTITION_PLAN_VERSION = 3
MATRIX_CONTRACT_VERSION = 1
FLEET_IMPORT_VERSION = 1
R122_FLEET_OUTPUTS = 70
R122_FLEET_COMPLETED = 21
R122_FLEET_CANDIDATES = 66
R122_FLEET_INPUT_FILENAME = "r122-fleet-candidates.json"
LANE_IDS = tuple(f"L{number:02d}" for number in range(51))
SHA256_LENGTH = 64
MUTABLE_CONTROL_OUTPUTS = frozenset(
    {
        "scripts/masterpiece/state.json",
        "scripts/masterpiece/audited_files.json",
    }
)

# INV-VERIFY-027: these source surfaces are part of a complete audit question
# even though several are absent from the runtime reachability inventory.  A
# manifest-derived matrix must cover every tracked path in each surface.
MANDATORY_SURFACES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("database_migrations", ("supabase/migrations/**",)),
    ("ci_workflows", (".github/workflows/**",)),
    ("repository_scripts", ("scripts/**",)),
    ("shared_contract_packages", ("packages/**",)),
    (
        "native_release_config",
        (
            "apps/flutter/pubspec.yaml",
            "apps/flutter/pubspec.lock",
            "apps/flutter/android/**",
            "apps/flutter/ios/**",
        ),
    ),
)


class ContractError(ValueError):
    """An input failed a fail-closed control-plane contract."""


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ContractError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def read_json(path: Path | str) -> Any:
    path = Path(path)
    try:
        return json.loads(path.read_text(), object_pairs_hook=_reject_duplicate_keys)
    except (OSError, json.JSONDecodeError) as error:
        raise ContractError(f"cannot read strict JSON {path}: {error}") from error


def canonical_bytes(value: Any) -> bytes:
    return json.dumps(
        value, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def sha256_value(value: Any) -> str:
    return sha256_bytes(canonical_bytes(value))


def sha256_file(path: Path | str) -> str:
    path = Path(path)
    try:
        return sha256_bytes(path.read_bytes())
    except OSError as error:
        raise ContractError(f"cannot hash {path}: {error}") from error


def is_sha256(value: Any) -> bool:
    return (
        isinstance(value, str)
        and len(value) == SHA256_LENGTH
        and all(character in "0123456789abcdef" for character in value)
    )


def is_git_oid(value: Any) -> bool:
    return (
        isinstance(value, str)
        and len(value) in {40, 64}
        and all(character in "0123456789abcdef" for character in value)
    )


def atomic_json(path: Path | str, value: Any) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
    )
    try:
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(canonical_bytes(value) + b"\n")
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
        directory = os.open(path.parent, os.O_RDONLY)
        try:
            os.fsync(directory)
        finally:
            os.close(directory)
    except Exception:
        try:
            os.unlink(temporary)
        except OSError:
            pass
        raise


def atomic_bytes(path: Path | str, value: bytes) -> None:
    path = Path(path)
    descriptor, temporary = tempfile.mkstemp(
        prefix=f".{path.name}.", suffix=".tmp", dir=path.parent
    )
    try:
        with os.fdopen(descriptor, "wb") as handle:
            handle.write(value)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    except Exception:
        try:
            os.unlink(temporary)
        except OSError:
            pass
        raise


def require_object(value: Any, label: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ContractError(f"{label} must be an object")
    return value


def require_nonempty_string(value: Any, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ContractError(f"{label} must be a non-empty string")
    return value


def safe_identifier(value: Any, label: str) -> str:
    text = require_nonempty_string(value, label)
    if (
        len(text) > 80
        or text in {".", ".."}
        or any(character not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-" for character in text)
    ):
        raise ContractError(f"{label} must contain only letters, digits, '_' or '-'")
    return text


def require_exact_keys(value: dict[str, Any], keys: set[str], label: str) -> None:
    actual = set(value)
    if actual != keys:
        missing = sorted(keys - actual)
        extra = sorted(actual - keys)
        raise ContractError(
            f"{label} keys differ (missing={missing}, extra={extra})"
        )


def safe_relative(value: Any, label: str) -> str:
    text = require_nonempty_string(value, label)
    path = Path(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise ContractError(f"{label} must be a normalized relative path")
    return text


def bound_file(
    base: Path, item: Any, label: str, *, require_nonempty: bool = False
) -> dict[str, str]:
    item = require_object(item, label)
    require_exact_keys(item, {"path", "sha256"}, label)
    relative = safe_relative(item["path"], f"{label}.path")
    digest = item["sha256"]
    if not is_sha256(digest):
        raise ContractError(f"{label}.sha256 is not a lowercase SHA-256")
    path = (base / relative).resolve()
    try:
        path.relative_to(base.resolve())
    except ValueError as error:
        raise ContractError(f"{label}.path escapes its evidence root") from error
    if not path.is_file():
        raise ContractError(f"{label} is missing: {relative}")
    if require_nonempty and path.stat().st_size == 0:
        raise ContractError(f"{label} is empty: {relative}")
    if sha256_file(path) != digest:
        raise ContractError(f"{label} digest does not match: {relative}")
    return {"path": relative, "sha256": digest}


def git_output(root: Path, *arguments: str) -> bytes:
    try:
        return subprocess.run(
            ["git", *arguments],
            cwd=root,
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        ).stdout
    except subprocess.CalledProcessError as error:
        message = error.stderr.decode(errors="replace").strip()
        raise ContractError(f"git {' '.join(arguments)} failed: {message}") from error


def source_snapshot(
    root: Path | str, *, explicit_paths: Iterable[str] = ()
) -> dict[str, Any]:
    """Bind tracked source plus explicitly declared derived runtime inputs."""
    root = Path(root).resolve()
    git_root = Path(git_output(root, "rev-parse", "--show-toplevel").decode().strip()).resolve()
    if root != git_root:
        raise ContractError(f"root must be the repository root ({git_root})")
    head = git_output(root, "rev-parse", "HEAD").decode().strip()
    tracked_paths = {
        part.decode("utf-8", "surrogateescape")
        for part in git_output(root, "ls-files", "-z").split(b"\0")
        if part
    }
    declared_paths = {
        safe_relative(path, f"explicit source path {index}")
        for index, path in enumerate(explicit_paths)
    }
    paths = sorted(tracked_paths | declared_paths)
    manifest = []
    for relative in paths:
        path = root / relative
        try:
            payload = os.fsencode(os.readlink(path)) if path.is_symlink() else path.read_bytes()
        except OSError as error:
            raise ContractError(f"tracked source is unreadable: {relative}: {error}") from error
        manifest.append({"path": relative, "sha256": sha256_bytes(payload)})
    status = git_output(root, "status", "--porcelain=v1", "-z", "--untracked-files=all")
    fingerprint = sha256_value({"head": head, "files": manifest})
    return {
        "head": head,
        "clean": not status,
        "status_sha256": sha256_bytes(status),
        "fingerprint": fingerprint,
        "manifest": manifest,
    }


def require_clean_snapshot(
    root: Path | str, *, explicit_paths: Iterable[str] = ()
) -> dict[str, Any]:
    snapshot = source_snapshot(root, explicit_paths=explicit_paths)
    if not snapshot["clean"]:
        raise ContractError("the audited source tree is not clean")
    return snapshot


def lane_source_snapshot(root: Path | str) -> dict[str, Any]:
    """Clean code/input identity that survives atomic control-output commits."""
    snapshot = require_clean_snapshot(root)
    manifest = [
        item for item in snapshot["manifest"] if item["path"] not in MUTABLE_CONTROL_OUTPUTS
    ]
    return {
        "head": snapshot["head"],
        "clean": True,
        "fingerprint": sha256_value({"files": manifest}),
        "manifest": manifest,
    }


def require_lane_origin(
    root: Path, origin_head: str, current: dict[str, Any]
) -> None:
    """Prove the receipt's commit exists and differs only in control outputs."""
    if not is_git_oid(origin_head):
        raise ContractError("lane receipt source.head is not a full git object id")
    try:
        resolved = git_output(root, "rev-parse", "--verify", f"{origin_head}^{{commit}}")
    except ContractError as error:
        raise ContractError("lane receipt source.head is not a reachable commit") from error
    if resolved.decode().strip() != origin_head:
        raise ContractError("lane receipt source.head is not an exact commit identity")
    cache = current.setdefault("_validated_lane_origins", set())
    if origin_head in cache:
        return
    command = [
        "git",
        "diff",
        "--quiet",
        origin_head,
        current["head"],
        "--",
        ".",
        *(f":(exclude){path}" for path in sorted(MUTABLE_CONTROL_OUTPUTS)),
    ]
    result = subprocess.run(command, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode == 1:
        raise ContractError("lane receipt source commit differs in a tracked audit input")
    if result.returncode != 0:
        raise ContractError(
            "cannot compare lane receipt source commit: "
            + result.stderr.decode(errors="replace").strip()
        )
    cache.add(origin_head)


def _validate_file_list(
    values: Any, base: Path, label: str, *, nonempty_files: bool = False
) -> list[dict[str, str]]:
    if not isinstance(values, list) or not values:
        raise ContractError(f"{label} must be a non-empty array")
    files = [
        bound_file(base, item, f"{label}[{index}]", require_nonempty=nonempty_files)
        for index, item in enumerate(values)
    ]
    paths = [item["path"] for item in files]
    if len(paths) != len(set(paths)):
        raise ContractError(f"{label} contains duplicate paths")
    return files


def _validate_command_proof(value: Any, evidence_root: Path, label: str) -> dict[str, Any]:
    value = require_object(value, label)
    require_exact_keys(value, {"argv", "exit_code", "log"}, label)
    argv = value["argv"]
    if not isinstance(argv, list) or not argv or any(
        not isinstance(part, str) or not part for part in argv
    ):
        raise ContractError(f"{label}.argv must be a non-empty string array")
    exit_code = value["exit_code"]
    if isinstance(exit_code, bool) or not isinstance(exit_code, int):
        raise ContractError(f"{label}.exit_code must be an integer")
    log = bound_file(evidence_root, value["log"], f"{label}.log", require_nonempty=True)
    return {"argv": argv, "exit_code": exit_code, "log": log}


def _lane_id_from_path(path: Path) -> str:
    name = path.name
    if not (name.startswith("lane_") and name.endswith(".json")):
        raise ContractError(f"invalid lane input filename: {name}")
    lane_id = name[len("lane_") : -len(".json")]
    if lane_id not in LANE_IDS:
        raise ContractError(f"unexpected lane id {lane_id}")
    return lane_id


def import_lane_drafts(
    inputs_dir: Path | str,
    drafts_dir: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Import archived candidates as non-terminal drafts, never as results.

    The staging directory is renamed only after all 51 inputs have parsed and
    hashed.  Drafts intentionally lack the receipt schema's ``complete``,
    ``source``, evidence, test and mutation fields, so neither ``validate-lane``
    nor ``reduce-lanes`` can mistake import for adjudication.
    """
    inputs_dir, drafts_dir = Path(inputs_dir).resolve(), Path(drafts_dir).resolve()
    found_inputs = {path.name for path in inputs_dir.glob("lane_L*.json")}
    expected_inputs = {f"lane_{lane_id}.json" for lane_id in LANE_IDS}
    if found_inputs != expected_inputs:
        raise ContractError(
            f"lane input set is not exact (missing={sorted(expected_inputs-found_inputs)}, "
            f"extra={sorted(found_inputs-expected_inputs)})"
        )
    if drafts_dir.exists():
        raise ContractError(f"draft destination already exists: {drafts_dir}")
    drafts_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(
        tempfile.mkdtemp(prefix=f".{drafts_dir.name}.", dir=drafts_dir.parent)
    )
    inventory = []
    try:
        for lane_id in LANE_IDS:
            input_path = inputs_dir / f"lane_{lane_id}.json"
            candidate = require_object(read_json(input_path), f"lane input {lane_id}")
            items = candidate.get("items")
            if not isinstance(items, list) or not items:
                raise ContractError(f"lane {lane_id} input has no candidate items")
            draft = {
                "schema_version": LANE_DRAFT_VERSION,
                "round": round_number,
                "lane_id": lane_id,
                "status": "DRAFT_UNADJUDICATED",
                "input": {
                    "file": input_path.name,
                    "sha256": sha256_file(input_path),
                },
                "candidate_metadata": {
                    key: value for key, value in candidate.items() if key != "items"
                },
                "items": [
                    {
                        "item_index": index,
                        "item_sha256": sha256_value(item),
                        "candidate": item,
                        "disposition": None,
                        "resolved_clause": None,
                        "rationale": None,
                        "required_evidence": {
                            "FIXED": "changed-file digests, passing tests, and revert-fail/restore-pass logs",
                            "FIXED_NOT_LIVE": "FIXED evidence plus explicit production owner actions",
                            "REFUTED": "content-addressed decisive evidence",
                            "OWNER_ACTION": "explicit unresolved owner action; blocks reduction",
                        },
                    }
                    for index, item in enumerate(items)
                ],
            }
            draft_path = staging / f"lane_{lane_id}.draft.json"
            atomic_json(draft_path, draft)
            inventory.append(
                {
                    "lane_id": lane_id,
                    "input_sha256": draft["input"]["sha256"],
                    "draft_sha256": sha256_file(draft_path),
                    "items": len(items),
                }
            )
        manifest = {
            "schema_version": LANE_DRAFT_VERSION,
            "round": round_number,
            "status": "DRAFT_UNADJUDICATED",
            "complete": False,
            "source_directory": str(inputs_dir),
            "expected_lanes": 51,
            "imported_lanes": len(inventory),
            "items": sum(item["items"] for item in inventory),
            "inventory": inventory,
            "inventory_fingerprint": sha256_value(inventory),
            "next_command": "complete explicit lane receipts, then run reduce-lanes",
        }
        atomic_json(staging / "_import.json", manifest)
        os.replace(staging, drafts_dir)
        return manifest
    except Exception:
        shutil.rmtree(staging, ignore_errors=True)
        raise


FLEET_FINDINGS_BLOCK = re.compile(
    r"<<<FINDINGS\s*\n(\{.*?\})\s*\nFINDINGS>>>", re.DOTALL
)


def import_fleet_candidates(
    outputs_dir: Path | str,
    output: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Recover only terminal fleet findings; prompt-only transcripts are not evidence."""
    outputs_dir, output = Path(outputs_dir).resolve(), Path(output)
    if output.name != R122_FLEET_INPUT_FILENAME:
        raise ContractError(
            f"fleet candidate output must be named {R122_FLEET_INPUT_FILENAME}"
        )
    if output.exists():
        raise ContractError(f"fleet candidate destination already exists: {output}")
    files = sorted(outputs_dir.glob("*.txt"))
    if len(files) != R122_FLEET_OUTPUTS or any(
        not re.fullmatch(r"T\d{3}[ABC]\.txt", path.name) for path in files
    ):
        raise ContractError(
            f"R122 fleet output inventory must be exactly {R122_FLEET_OUTPUTS} transcripts"
        )
    inventory = []
    candidates = []
    completed = 0
    for path in files:
        payload = path.read_bytes()
        text = payload.decode("utf-8", errors="replace")
        blocks = FLEET_FINDINGS_BLOCK.findall(text)
        if len(blocks) == 1:
            status = "PROMPT_ONLY_OR_FAILED"
            findings: list[Any] = []
            final_sha256 = None
        elif len(blocks) == 3 and blocks[-1] == blocks[-2]:
            status = "TERMINAL_FINDINGS"
            completed += 1
            try:
                final_value = json.loads(
                    blocks[-1], object_pairs_hook=_reject_duplicate_keys
                )
            except json.JSONDecodeError as error:
                raise ContractError(
                    f"fleet output {path.name} final findings are not strict JSON: {error}"
                ) from error
            final = require_object(
                final_value, f"fleet output {path.name} final findings"
            )
            require_exact_keys(final, {"dir", "findings"}, f"fleet output {path.name}")
            require_nonempty_string(final["dir"], f"fleet output {path.name}.dir")
            findings = final["findings"]
            if not isinstance(findings, list):
                raise ContractError(f"fleet output {path.name}.findings must be an array")
            final_sha256 = sha256_value(final)
        else:
            raise ContractError(
                f"fleet output {path.name} has ambiguous terminal marker count {len(blocks)}"
            )
        output_sha256 = sha256_bytes(payload)
        inventory.append(
            {
                "file": path.name,
                "sha256": output_sha256,
                "status": status,
                "final_sha256": final_sha256,
                "findings": len(findings),
            }
        )
        for finding_index, raw in enumerate(findings):
            finding = require_object(
                raw, f"fleet output {path.name}.findings[{finding_index}]"
            )
            require_exact_keys(
                finding,
                {"file", "line", "clause", "severity", "mechanism", "trigger"},
                f"fleet output {path.name}.findings[{finding_index}]",
            )
            for key in ("file", "clause", "severity", "mechanism", "trigger"):
                require_nonempty_string(
                    finding[key],
                    f"fleet output {path.name}.findings[{finding_index}].{key}",
                )
            if (
                isinstance(finding["line"], bool)
                or not isinstance(finding["line"], int)
                or finding["line"] < 1
            ):
                raise ContractError(
                    f"fleet output {path.name}.findings[{finding_index}].line is invalid"
                )
            finding_sha256 = sha256_value(finding)
            candidates.append(
                {
                    "id": f"F{len(candidates):03d}",
                    "output_file": path.name,
                    "output_sha256": output_sha256,
                    "finding_index": finding_index,
                    "finding_sha256": finding_sha256,
                    **finding,
                }
            )
    if completed != R122_FLEET_COMPLETED or len(candidates) != R122_FLEET_CANDIDATES:
        raise ContractError(
            "R122 fleet recovery count changed "
            f"(completed={completed}/{R122_FLEET_COMPLETED}, "
            f"candidates={len(candidates)}/{R122_FLEET_CANDIDATES})"
        )
    result = {
        "schema_version": FLEET_IMPORT_VERSION,
        "round": round_number,
        "id": "FLEET",
        "surface": "archived_directory_fleet",
        "status": "DRAFT_UNADJUDICATED",
        "complete": False,
        "coverage_eligible": False,
        "source_directory": str(outputs_dir),
        "expected_outputs": R122_FLEET_OUTPUTS,
        "completed_outputs": completed,
        "prompt_only_or_failed_outputs": R122_FLEET_OUTPUTS - completed,
        "outputs": inventory,
        "outputs_fingerprint": sha256_value(inventory),
        "candidate_count": len(candidates),
        "items": candidates,
        "candidates_fingerprint": sha256_value(candidates),
    }
    atomic_json(output, result)
    return result


def validate_fleet_input(path: Path | str, *, expected_round: int = 122) -> dict[str, Any]:
    if Path(path).name != R122_FLEET_INPUT_FILENAME:
        raise ContractError(
            f"fleet candidate input must be named {R122_FLEET_INPUT_FILENAME}"
        )
    value = require_object(read_json(path), "R122 fleet candidate input")
    require_exact_keys(
        value,
        {
            "schema_version",
            "round",
            "id",
            "surface",
            "status",
            "complete",
            "coverage_eligible",
            "source_directory",
            "expected_outputs",
            "completed_outputs",
            "prompt_only_or_failed_outputs",
            "outputs",
            "outputs_fingerprint",
            "candidate_count",
            "items",
            "candidates_fingerprint",
        },
        "R122 fleet candidate input",
    )
    outputs, items = value["outputs"], value["items"]
    if (
        value["schema_version"] != FLEET_IMPORT_VERSION
        or value["round"] != expected_round
        or value["id"] != "FLEET"
        or value["surface"] != "archived_directory_fleet"
        or value["status"] != "DRAFT_UNADJUDICATED"
        or value["complete"] is not False
        or value["coverage_eligible"] is not False
        or value["expected_outputs"] != R122_FLEET_OUTPUTS
        or value["completed_outputs"] != R122_FLEET_COMPLETED
        or value["prompt_only_or_failed_outputs"]
        != R122_FLEET_OUTPUTS - R122_FLEET_COMPLETED
        or not isinstance(outputs, list)
        or len(outputs) != R122_FLEET_OUTPUTS
        or value["outputs_fingerprint"] != sha256_value(outputs)
        or not isinstance(items, list)
        or len(items) != R122_FLEET_CANDIDATES
        or value["candidate_count"] != len(items)
        or value["candidates_fingerprint"] != sha256_value(items)
    ):
        raise ContractError("R122 fleet candidate input is incomplete or stale")
    expected_ids = [f"F{number:03d}" for number in range(R122_FLEET_CANDIDATES)]
    if [item.get("id") if isinstance(item, dict) else None for item in items] != expected_ids:
        raise ContractError("R122 fleet candidate ids are not exact and contiguous")
    require_nonempty_string(value["source_directory"], "R122 fleet source_directory")
    output_by_name: dict[str, dict[str, Any]] = {}
    terminal_count = 0
    inventory_findings = 0
    for index, raw in enumerate(outputs):
        item = require_object(raw, f"R122 fleet outputs[{index}]")
        require_exact_keys(
            item,
            {"file", "sha256", "status", "final_sha256", "findings"},
            f"R122 fleet outputs[{index}]",
        )
        name = require_nonempty_string(item["file"], f"R122 fleet outputs[{index}].file")
        if not re.fullmatch(r"T\d{3}[ABC]\.txt", name) or name in output_by_name:
            raise ContractError("R122 fleet output names are not unique terminal-task transcripts")
        if not is_sha256(item["sha256"]):
            raise ContractError(f"R122 fleet output {name} has an invalid content digest")
        findings = item["findings"]
        if isinstance(findings, bool) or not isinstance(findings, int) or findings < 0:
            raise ContractError(f"R122 fleet output {name} has an invalid finding count")
        if item["status"] == "PROMPT_ONLY_OR_FAILED":
            if item["final_sha256"] is not None or findings != 0:
                raise ContractError(
                    f"R122 fleet prompt-only output {name} cannot count as findings or coverage"
                )
        elif item["status"] == "TERMINAL_FINDINGS":
            terminal_count += 1
            if not is_sha256(item["final_sha256"]):
                raise ContractError(f"R122 fleet terminal output {name} lacks a final digest")
        else:
            raise ContractError(f"R122 fleet output {name} has an invalid status")
        inventory_findings += findings
        output_by_name[name] = item
    if terminal_count != R122_FLEET_COMPLETED or inventory_findings != R122_FLEET_CANDIDATES:
        raise ContractError("R122 fleet output inventory counts are incomplete or stale")

    finding_keys = {"file", "line", "clause", "severity", "mechanism", "trigger"}
    seen_locations: set[tuple[str, int]] = set()
    per_output_indexes: dict[str, list[int]] = {}
    for index, raw in enumerate(items):
        item = require_object(raw, f"R122 fleet items[{index}]")
        require_exact_keys(
            item,
            {
                "id",
                "output_file",
                "output_sha256",
                "finding_index",
                "finding_sha256",
                *finding_keys,
            },
            f"R122 fleet items[{index}]",
        )
        output_name = require_nonempty_string(
            item["output_file"], f"R122 fleet items[{index}].output_file"
        )
        bound_output = output_by_name.get(output_name)
        if bound_output is None or bound_output["status"] != "TERMINAL_FINDINGS":
            raise ContractError(f"R122 fleet item {index} is not bound to a terminal output")
        if item["output_sha256"] != bound_output["sha256"]:
            raise ContractError(f"R122 fleet item {index} changed its output digest")
        finding_index = item["finding_index"]
        if (
            isinstance(finding_index, bool)
            or not isinstance(finding_index, int)
            or finding_index < 0
            or finding_index >= bound_output["findings"]
            or (output_name, finding_index) in seen_locations
        ):
            raise ContractError(f"R122 fleet item {index} has an invalid finding index")
        seen_locations.add((output_name, finding_index))
        per_output_indexes.setdefault(output_name, []).append(finding_index)
        finding = {key: item[key] for key in finding_keys}
        for key in finding_keys - {"line"}:
            require_nonempty_string(finding[key], f"R122 fleet items[{index}].{key}")
        if (
            isinstance(finding["line"], bool)
            or not isinstance(finding["line"], int)
            or finding["line"] < 1
            or item["finding_sha256"] != sha256_value(finding)
        ):
            raise ContractError(f"R122 fleet item {index} changed its terminal finding")
    for name, output_item in output_by_name.items():
        if output_item["status"] != "TERMINAL_FINDINGS":
            continue
        if sorted(per_output_indexes.get(name, [])) != list(range(output_item["findings"])):
            raise ContractError(f"R122 fleet terminal output {name} dropped a finding")
    return value


def validate_lane_receipt(
    input_path: Path | str,
    receipt_path: Path | str,
    root: Path | str,
    *,
    expected_round: int = 122,
    expected_source: dict[str, Any] | None = None,
    expected_lane_id: str | None = None,
) -> dict[str, Any]:
    """Validate one lane receipt against every exact candidate item."""
    input_path, receipt_path, root = Path(input_path), Path(receipt_path), Path(root).resolve()
    lane_id = expected_lane_id or _lane_id_from_path(input_path)
    candidate = require_object(read_json(input_path), f"lane input {lane_id}")
    items = candidate.get("items")
    if not isinstance(items, list) or not items:
        raise ContractError(f"lane {lane_id} input has no candidate items")
    receipt = require_object(read_json(receipt_path), f"lane receipt {lane_id}")
    require_exact_keys(
        receipt,
        {
            "schema_version",
            "round",
            "lane_id",
            "input",
            "source",
            "complete",
            "changed_files",
            "items",
        },
        f"lane receipt {lane_id}",
    )
    if receipt["schema_version"] != LANE_RECEIPT_VERSION:
        raise ContractError(f"lane {lane_id} receipt schema is unsupported")
    if receipt["round"] != expected_round or receipt["lane_id"] != lane_id:
        raise ContractError(f"lane {lane_id} receipt is bound to the wrong lane/round")
    if receipt["complete"] is not True:
        raise ContractError(f"lane {lane_id} receipt is not terminal")
    input_binding = require_object(receipt["input"], f"lane {lane_id}.input")
    require_exact_keys(input_binding, {"file", "sha256"}, f"lane {lane_id}.input")
    if input_binding["file"] != input_path.name or input_binding["sha256"] != sha256_file(input_path):
        raise ContractError(f"lane {lane_id} receipt is not bound to its exact input")
    source = require_object(receipt["source"], f"lane {lane_id}.source")
    require_exact_keys(source, {"head", "fingerprint"}, f"lane {lane_id}.source")
    if not is_sha256(source.get("fingerprint")) or not is_git_oid(source.get("head")):
        raise ContractError(f"lane {lane_id} has invalid source binding")
    current = expected_source or lane_source_snapshot(root)
    if source.get("fingerprint") != current["fingerprint"]:
        raise ContractError(f"lane {lane_id} receipt is stale for the current clean source")
    require_lane_origin(Path(root).resolve(), source["head"], current)
    changed_files = _validate_file_list(
        receipt["changed_files"], root, f"lane {lane_id}.changed_files"
    ) if receipt["changed_files"] else []
    changed_paths = {item["path"] for item in changed_files}
    decisions = receipt["items"]
    if not isinstance(decisions, list):
        raise ContractError(f"lane {lane_id}.items must be an array")
    by_index: dict[int, dict[str, Any]] = {}
    for position, raw in enumerate(decisions):
        decision = require_object(raw, f"lane {lane_id}.items[{position}]")
        require_exact_keys(
            decision,
            {
                "item_index",
                "item_sha256",
                "input_clause",
                "resolved_clause",
                "disposition",
                "rationale",
                "evidence",
                "changed_files",
                "tests",
                "mutation",
                "owner_actions",
            },
            f"lane {lane_id}.items[{position}]",
        )
        index = decision["item_index"]
        if isinstance(index, bool) or not isinstance(index, int) or index < 0 or index >= len(items):
            raise ContractError(f"lane {lane_id} has an out-of-range item_index {index!r}")
        if index in by_index:
            raise ContractError(f"lane {lane_id} duplicates item_index {index}")
        original = require_object(items[index], f"lane {lane_id} candidate {index}")
        if decision["item_sha256"] != sha256_value(original):
            raise ContractError(f"lane {lane_id} item {index} is not bound to its candidate")
        original_clause = original.get("clause")
        if decision["input_clause"] != original_clause:
            raise ContractError(f"lane {lane_id} item {index} changed its input clause")
        require_nonempty_string(decision["resolved_clause"], f"lane {lane_id} item {index}.resolved_clause")
        require_nonempty_string(decision["rationale"], f"lane {lane_id} item {index}.rationale")
        evidence = _validate_file_list(
            decision["evidence"], receipt_path.parent, f"lane {lane_id} item {index}.evidence",
            nonempty_files=True,
        )
        item_changed = decision["changed_files"]
        if not isinstance(item_changed, list) or any(not isinstance(path, str) for path in item_changed):
            raise ContractError(f"lane {lane_id} item {index}.changed_files must be a string array")
        if len(item_changed) != len(set(item_changed)) or not set(item_changed).issubset(changed_paths):
            raise ContractError(f"lane {lane_id} item {index} cites unbound changed files")
        tests = decision["tests"]
        if not isinstance(tests, list):
            raise ContractError(f"lane {lane_id} item {index}.tests must be an array")
        validated_tests = [
            _validate_command_proof(test, receipt_path.parent, f"lane {lane_id} item {index}.tests[{number}]")
            for number, test in enumerate(tests)
        ]
        disposition = decision["disposition"]
        if disposition not in {"FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION"}:
            raise ContractError(f"lane {lane_id} item {index} has invalid disposition")
        owner_actions = decision["owner_actions"]
        if not isinstance(owner_actions, list) or any(
            not isinstance(action, str) or not action.strip() for action in owner_actions
        ) or len(owner_actions) != len(set(owner_actions)):
            raise ContractError(f"lane {lane_id} item {index}.owner_actions must be unique non-empty strings")
        mutation = decision["mutation"]
        if disposition in {"FIXED", "FIXED_NOT_LIVE"}:
            if not item_changed or not validated_tests or any(test["exit_code"] != 0 for test in validated_tests):
                raise ContractError(f"lane {lane_id} fixed item {index} lacks passing change/test proof")
            mutation = require_object(mutation, f"lane {lane_id} item {index}.mutation")
            require_exact_keys(mutation, {"revert_fail", "restore_pass"}, f"lane {lane_id} item {index}.mutation")
            fail = _validate_command_proof(mutation["revert_fail"], receipt_path.parent, f"lane {lane_id} item {index}.mutation.revert_fail")
            restore = _validate_command_proof(mutation["restore_pass"], receipt_path.parent, f"lane {lane_id} item {index}.mutation.restore_pass")
            if fail["exit_code"] == 0 or restore["exit_code"] != 0:
                raise ContractError(f"lane {lane_id} item {index} mutation proof did not fail then pass")
        elif mutation is not None:
            raise ContractError(f"lane {lane_id} non-fixed item {index} must not invent mutation proof")
        if disposition in {"FIXED_NOT_LIVE", "OWNER_ACTION"} and not owner_actions:
            raise ContractError(f"lane {lane_id} item {index} must name its owner action")
        if disposition in {"FIXED", "REFUTED"} and owner_actions:
            raise ContractError(f"lane {lane_id} item {index} invents an owner action")
        by_index[index] = {**decision, "evidence": evidence}
    expected_indexes = set(range(len(items)))
    if set(by_index) != expected_indexes:
        missing = sorted(expected_indexes - set(by_index))
        raise ContractError(f"lane {lane_id} receipt omits candidate indexes {missing}")
    return {
        "lane_id": lane_id,
        "item_count": len(items),
        "dispositions": {
            status: sum(item["disposition"] == status for item in by_index.values())
            for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
        },
        "owner_actions": [
            {"item_index": index, "disposition": item["disposition"], "actions": item["owner_actions"]}
            for index, item in sorted(by_index.items()) if item["owner_actions"]
        ],
        "input_sha256": sha256_file(input_path),
        "receipt_sha256": sha256_file(receipt_path),
        "source": source,
    }


def validate_fleet_receipt(
    input_path: Path | str,
    receipt_path: Path | str,
    root: Path | str,
    *,
    expected_round: int = 122,
    expected_source: dict[str, Any] | None = None,
) -> dict[str, Any]:
    validate_fleet_input(input_path, expected_round=expected_round)
    result = validate_lane_receipt(
        input_path,
        receipt_path,
        root,
        expected_round=expected_round,
        expected_source=expected_source,
        expected_lane_id="FLEET",
    )
    if result["item_count"] != R122_FLEET_CANDIDATES:
        raise ContractError("R122 fleet receipt does not adjudicate all 66 candidates")
    return {**result, "candidate_set_id": "FLEET"}


def reduce_lanes(
    inputs_dir: Path | str,
    receipts_dir: Path | str,
    supplemental_input: Path | str,
    supplemental_receipt: Path | str,
    root: Path | str,
    output: Path | str,
    *,
    round_number: int = 122,
) -> dict[str, Any]:
    """Atomically reduce L00..L50 plus all terminal killed-fleet findings."""
    inputs_dir, receipts_dir = Path(inputs_dir), Path(receipts_dir)
    found_inputs = {path.name for path in inputs_dir.glob("lane_L*.json")}
    expected_inputs = {f"lane_{lane_id}.json" for lane_id in LANE_IDS}
    if found_inputs != expected_inputs:
        raise ContractError(
            f"lane input set is not exact (missing={sorted(expected_inputs-found_inputs)}, "
            f"extra={sorted(found_inputs-expected_inputs)})"
        )
    expected_receipts = {f"lane_{lane_id}.receipt.json" for lane_id in LANE_IDS}
    found_receipts = {path.name for path in receipts_dir.glob("lane_L*.receipt.json")}
    if found_receipts != expected_receipts:
        raise ContractError(
            f"lane receipt set is not exact (missing={sorted(expected_receipts-found_receipts)}, "
            f"extra={sorted(found_receipts-expected_receipts)})"
        )
    snapshot = lane_source_snapshot(root)
    lanes = []
    for lane_id in LANE_IDS:
        lanes.append(
            validate_lane_receipt(
                inputs_dir / f"lane_{lane_id}.json",
                receipts_dir / f"lane_{lane_id}.receipt.json",
                root,
                expected_round=round_number,
                expected_source=snapshot,
            )
        )
    fleet = validate_fleet_receipt(
        supplemental_input,
        supplemental_receipt,
        root,
        expected_round=round_number,
        expected_source=snapshot,
    )
    all_sources = [*lanes, fleet]
    owner_actions = sum(
        source["dispositions"]["OWNER_ACTION"] for source in all_sources
    )
    if owner_actions:
        raise ContractError(f"R{round_number} still has {owner_actions} OWNER_ACTION item(s)")
    total_items = sum(source["item_count"] for source in all_sources)
    totals = {
        status: sum(source["dispositions"][status] for source in all_sources)
        for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
    }
    post_snapshot = lane_source_snapshot(root)
    if post_snapshot["fingerprint"] != snapshot["fingerprint"]:
        raise ContractError("source moved while R122 lane receipts were reduced")
    for lane in lanes:
        lane_id = lane["lane_id"]
        if sha256_file(inputs_dir / f"lane_{lane_id}.json") != lane["input_sha256"]:
            raise ContractError(f"lane {lane_id} input moved while reducing")
        if sha256_file(receipts_dir / f"lane_{lane_id}.receipt.json") != lane["receipt_sha256"]:
            raise ContractError(f"lane {lane_id} receipt moved while reducing")
    if sha256_file(supplemental_input) != fleet["input_sha256"]:
        raise ContractError("R122 fleet candidate input moved while reducing")
    if sha256_file(supplemental_receipt) != fleet["receipt_sha256"]:
        raise ContractError("R122 fleet receipt moved while reducing")
    summary = {
        "schema_version": LANE_REDUCER_VERSION,
        "round": round_number,
        "complete": True,
        "expected_lanes": len(LANE_IDS),
        "completed_lanes": len(lanes),
        "expected_supplemental_candidate_sets": 1,
        "completed_supplemental_candidate_sets": 1,
        "total_items": total_items,
        "lane_items": sum(lane["item_count"] for lane in lanes),
        "supplemental_items": fleet["item_count"],
        "dispositions": totals,
        "production_owner_actions": [
            {"lane_id": lane["lane_id"], **action}
            for lane in all_sources for action in lane["owner_actions"]
            if action["disposition"] == "FIXED_NOT_LIVE"
        ],
        "source": {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]},
        "inputs_dir": str(inputs_dir.resolve()),
        "receipts_dir": str(receipts_dir.resolve()),
        "supplemental_input": str(Path(supplemental_input).resolve()),
        "supplemental_receipt": str(Path(supplemental_receipt).resolve()),
        "supplemental_input_sha256": fleet["input_sha256"],
        "supplemental_receipt_sha256": fleet["receipt_sha256"],
        "inputs_fingerprint": sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["input_sha256"]}
                    for lane in lanes
                ],
                {"lane_id": "FLEET", "sha256": fleet["input_sha256"]},
            ]
        ),
        "receipts_fingerprint": sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["receipt_sha256"]}
                    for lane in lanes
                ],
                {"lane_id": "FLEET", "sha256": fleet["receipt_sha256"]},
            ]
        ),
        "lanes": lanes,
        "supplemental_candidate_sets": [fleet],
    }
    atomic_json(output, summary)
    return summary


def load_reachable(path: Path | str) -> list[str]:
    data = read_json(path)
    if not isinstance(data, list) or not data or any(not isinstance(item, str) for item in data):
        raise ContractError("reachable inventory must be a non-empty string array")
    normalized = [safe_relative(item, "reachable path") for item in data]
    if len(normalized) != len(set(normalized)):
        raise ContractError("reachable inventory contains duplicate paths")
    return sorted(normalized)


def safe_glob(value: Any, label: str) -> str:
    """Validate a repository-relative POSIX glob without resolving it."""
    text = require_nonempty_string(value, label)
    path = Path(text)
    if path.is_absolute() or ".." in path.parts or path.as_posix() != text:
        raise ContractError(f"{label} must be a normalized repository-relative glob")
    return text


def _resolve_patterns(
    source_paths: Iterable[str], patterns: Iterable[str], label: str
) -> list[str]:
    """Resolve every declared pattern and reject a silently dead sub-scope."""
    paths = sorted(set(source_paths))
    resolved: set[str] = set()
    for index, raw in enumerate(patterns):
        pattern = safe_glob(raw, f"{label}.include[{index}]")
        matches = {path for path in paths if fnmatch.fnmatchcase(path, pattern)}
        if not matches:
            raise ContractError(f"{label} pattern resolves zero tracked files: {pattern}")
        resolved.update(matches)
    return sorted(resolved)


def _pinned_changed_paths(
    root: Path, pinned_ref: str, source_paths: Iterable[str]
) -> tuple[str, list[str]]:
    pinned = git_output(
        root, "rev-parse", "--verify", f"{pinned_ref}^{{commit}}"
    ).decode().strip()
    changed = sorted(
        set(
            git_output(
                root,
                "diff-tree",
                "--no-commit-id",
                "--name-only",
                "-r",
                f"{pinned}^",
                pinned,
            ).decode().splitlines()
        )
        & set(source_paths)
    )
    if not changed:
        raise ContractError("self-review pinned ref resolves no tracked changed files")
    return pinned, changed


def _build_partition_matrix(
    root: Path,
    source_digests: dict[str, str],
    reachable: list[str],
    angles_manifest: str,
    self_review_ref: str,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Resolve every declared angle independently and shard it at 40 files."""
    manifest_path = safe_relative(angles_manifest, "angles manifest")
    if source_digests.get(manifest_path) is None or not (root / manifest_path).is_file():
        raise ContractError(f"angles manifest is not a tracked source file: {manifest_path}")
    manifest = require_object(read_json(root / manifest_path), "angles manifest")
    require_exact_keys(manifest, {"schema_version", "tasks"}, "angles manifest")
    if manifest["schema_version"] != 1:
        raise ContractError("unsupported angles manifest schema")
    declared = manifest["tasks"]
    if not isinstance(declared, list) or not declared:
        raise ContractError("angles manifest must declare a non-empty task array")
    declared_ids = [
        item.get("id") if isinstance(item, dict) else None for item in declared
    ]
    expected_ids = [f"c{number}" for number in range(1, len(declared) + 1)]
    if declared_ids != expected_ids:
        raise ContractError("angles manifest ids must be contiguous and ordered")

    manifest_parent = Path(manifest_path).parent
    source_paths = sorted(source_digests)
    pinned, changed = _pinned_changed_paths(root, self_review_ref, source_paths)
    expanded: list[dict[str, Any]] = []
    angle_contracts: list[dict[str, Any]] = []
    self_reviews = 0
    sweep_union: set[str] = set()

    for position, raw in enumerate(declared):
        angle = require_object(raw, f"angles manifest task {position}")
        angle_id = safe_identifier(angle.get("id"), f"angle {position}.id")
        kind = angle.get("kind")
        if kind == "sweep":
            require_exact_keys(
                angle, {"id", "kind", "brief", "include"}, f"angle {angle_id}"
            )
            assignment = None
            pinned_ref = None
            candidates = source_paths
        elif kind == "self_review":
            require_exact_keys(
                angle,
                {"id", "kind", "brief", "pinned_ref", "assignment", "include"},
                f"angle {angle_id}",
            )
            if angle.get("assignment") != "pinned_diff":
                raise ContractError(
                    f"self-review angle {angle_id} must use pinned_diff assignment"
                )
            require_nonempty_string(
                angle.get("pinned_ref"), f"self-review angle {angle_id}.pinned_ref"
            )
            assignment = "pinned_diff"
            pinned_ref = pinned
            candidates = changed
            self_reviews += 1
        else:
            raise ContractError(f"angle {angle_id} has invalid kind")

        brief_name = safe_relative(angle.get("brief"), f"angle {angle_id}.brief")
        brief_path = (manifest_parent / brief_name).as_posix()
        if (
            source_digests.get(brief_path) is None
            or not (root / brief_path).is_file()
            or (root / brief_path).stat().st_size == 0
        ):
            raise ContractError(
                f"angle {angle_id} brief is not a non-empty tracked file: {brief_path}"
            )
        includes = angle.get("include")
        if (
            not isinstance(includes, list)
            or not includes
            or len(includes) != len(set(includes))
        ):
            raise ContractError(f"angle {angle_id}.include must be a non-empty unique array")
        resolved = _resolve_patterns(candidates, includes, f"angle {angle_id}")
        if kind == "sweep":
            sweep_union.update(resolved)
        scope_sha256 = sha256_value(resolved)
        task_ids: list[str] = []
        for shard, start in enumerate(range(0, len(resolved), MAX_TASK_FILES), start=1):
            paths = resolved[start : start + MAX_TASK_FILES]
            task_id = f"c{len(expanded) + 1}"
            task_ids.append(task_id)
            expanded.append(
                {
                    "id": task_id,
                    "angle_id": angle_id,
                    "shard": shard,
                    "angle_scope_sha256": scope_sha256,
                    "kind": kind,
                    "pinned_ref": pinned_ref,
                    "brief_path": brief_path,
                    "brief_sha256": source_digests[brief_path],
                    "assigned_paths": paths,
                }
            )
        angle_contracts.append(
            {
                "id": angle_id,
                "kind": kind,
                "brief_path": brief_path,
                "brief_sha256": source_digests[brief_path],
                "include": list(includes),
                "assignment": assignment,
                "pinned_ref": pinned_ref,
                "resolved_count": len(resolved),
                "resolved_paths_sha256": scope_sha256,
                "task_ids": task_ids,
            }
        )

    if self_reviews != 1:
        raise ContractError("angles manifest must declare exactly one hostile self_review")
    missing_reachable = sorted(set(reachable) - sweep_union)
    if missing_reachable:
        raise ContractError(
            "declared sweep angles omit reachable source paths: "
            f"{missing_reachable[:5]}"
        )

    mandatory = []
    for surface_id, patterns in MANDATORY_SURFACES:
        paths = _resolve_patterns(source_paths, patterns, f"mandatory surface {surface_id}")
        missing = sorted(set(paths) - sweep_union)
        if missing:
            raise ContractError(
                f"declared sweep angles omit mandatory surface {surface_id}: {missing[:5]}"
            )
        mandatory.append(
            {
                "id": surface_id,
                "patterns": list(patterns),
                "paths": paths,
                "count": len(paths),
                "paths_sha256": sha256_value(paths),
            }
        )

    contract = {
        "schema_version": MATRIX_CONTRACT_VERSION,
        "angle_manifest": {
            "path": manifest_path,
            "sha256": source_digests[manifest_path],
        },
        "angles": angle_contracts,
        "mandatory_surfaces": mandatory,
    }
    return contract, expanded


def _validate_matrix_contract(
    value: Any,
    tasks: list[dict[str, Any]],
    *,
    source_paths: Iterable[str] | None = None,
    reachable: Iterable[str] | None = None,
) -> dict[str, Any]:
    """Validate the self-contained declared-angle and mandatory-surface proof."""
    contract = require_object(value, "matrix contract")
    require_exact_keys(
        contract,
        {"schema_version", "angle_manifest", "angles", "mandatory_surfaces"},
        "matrix contract",
    )
    if contract["schema_version"] != MATRIX_CONTRACT_VERSION:
        raise ContractError("unsupported matrix contract schema")
    manifest = require_object(contract["angle_manifest"], "matrix angle_manifest")
    require_exact_keys(manifest, {"path", "sha256"}, "matrix angle_manifest")
    safe_relative(manifest.get("path"), "matrix angle_manifest.path")
    if not is_sha256(manifest.get("sha256")):
        raise ContractError("matrix angle manifest digest is invalid")

    task_ids = [task.get("id") for task in tasks]
    if task_ids != [f"c{number}" for number in range(1, len(tasks) + 1)]:
        raise ContractError("expanded matrix task ids must be contiguous and ordered")
    angles = contract["angles"]
    if not isinstance(angles, list) or not angles:
        raise ContractError("matrix contract has no declared angles")
    if [angle.get("id") if isinstance(angle, dict) else None for angle in angles] != [
        f"c{number}" for number in range(1, len(angles) + 1)
    ]:
        raise ContractError("matrix contract dropped or reordered a declared angle")
    accounted: list[str] = []
    sweep_union: set[str] = set()
    self_reviews = 0
    for position, raw in enumerate(angles):
        angle = require_object(raw, f"matrix angle {position}")
        require_exact_keys(
            angle,
            {
                "id",
                "kind",
                "brief_path",
                "brief_sha256",
                "include",
                "assignment",
                "pinned_ref",
                "resolved_count",
                "resolved_paths_sha256",
                "task_ids",
            },
            f"matrix angle {position}",
        )
        angle_id = angle["id"]
        kind = angle["kind"]
        if kind not in {"sweep", "self_review"}:
            raise ContractError(f"matrix angle {angle_id} has invalid kind")
        if kind == "self_review":
            self_reviews += 1
            if angle["assignment"] != "pinned_diff" or not is_git_oid(
                angle["pinned_ref"]
            ):
                raise ContractError(f"matrix self-review angle {angle_id} is not pinned")
        elif angle["assignment"] is not None or angle["pinned_ref"] is not None:
            raise ContractError(f"matrix sweep angle {angle_id} carries review state")
        brief_path = safe_relative(angle["brief_path"], f"matrix angle {angle_id} brief")
        if not is_sha256(angle["brief_sha256"]):
            raise ContractError(f"matrix angle {angle_id} brief digest is invalid")
        includes = angle["include"]
        if (
            not isinstance(includes, list)
            or not includes
            or len(includes) != len(set(includes))
        ):
            raise ContractError(f"matrix angle {angle_id} include scope is invalid")
        for index, pattern in enumerate(includes):
            safe_glob(pattern, f"matrix angle {angle_id}.include[{index}]")
        declared_task_ids = angle["task_ids"]
        if not isinstance(declared_task_ids, list) or not declared_task_ids:
            raise ContractError(f"matrix angle {angle_id} resolved no bounded tasks")
        selected = [task for task in tasks if task.get("angle_id") == angle_id]
        if [task.get("id") for task in selected] != declared_task_ids:
            raise ContractError(f"matrix angle {angle_id} task inventory is incomplete")
        resolved: list[str] = []
        for shard, task in enumerate(selected, start=1):
            if (
                task.get("shard") != shard
                or task.get("kind") != kind
                or task.get("brief_path") != brief_path
                or task.get("brief_sha256") != angle["brief_sha256"]
                or task.get("pinned_ref") != angle["pinned_ref"]
                or task.get("angle_scope_sha256")
                != angle["resolved_paths_sha256"]
            ):
                raise ContractError(f"matrix angle {angle_id} shard binding is stale")
            paths = task.get("assigned_paths")
            if (
                not isinstance(paths, list)
                or not 1 <= len(paths) <= MAX_TASK_FILES
                or len(paths) != len(set(paths))
            ):
                raise ContractError(
                    f"matrix task {task.get('id')} violates the 1..{MAX_TASK_FILES} file cap"
                )
            resolved.extend(paths)
        if resolved != sorted(resolved) or len(resolved) != len(set(resolved)):
            raise ContractError(f"matrix angle {angle_id} scope is not a stable partition")
        if (
            angle["resolved_count"] != len(resolved)
            or angle["resolved_paths_sha256"] != sha256_value(resolved)
        ):
            raise ContractError(f"matrix angle {angle_id} resolved scope binding is stale")
        if kind == "sweep":
            sweep_union.update(resolved)
        accounted.extend(declared_task_ids)
    if accounted != task_ids:
        raise ContractError("expanded tasks are not the exact declared-angle matrix")
    if self_reviews != 1:
        raise ContractError("expanded matrix must retain exactly one hostile self-review angle")

    surfaces = contract["mandatory_surfaces"]
    if not isinstance(surfaces, list):
        raise ContractError("matrix mandatory_surfaces must be an array")
    expected_surface_ids = [surface_id for surface_id, _ in MANDATORY_SURFACES]
    if [surface.get("id") if isinstance(surface, dict) else None for surface in surfaces] != expected_surface_ids:
        raise ContractError("matrix omitted or reordered a mandatory source surface")
    source_set = set(source_paths) if source_paths is not None else None
    for raw, (surface_id, expected_patterns) in zip(surfaces, MANDATORY_SURFACES):
        surface = require_object(raw, f"mandatory surface {surface_id}")
        require_exact_keys(
            surface,
            {"id", "patterns", "paths", "count", "paths_sha256"},
            f"mandatory surface {surface_id}",
        )
        if surface["patterns"] != list(expected_patterns):
            raise ContractError(f"mandatory surface {surface_id} patterns changed")
        paths = surface["paths"]
        if (
            not isinstance(paths, list)
            or not paths
            or paths != sorted(paths)
            or len(paths) != len(set(paths))
            or surface["count"] != len(paths)
            or surface["paths_sha256"] != sha256_value(paths)
        ):
            raise ContractError(f"mandatory surface {surface_id} binding is invalid")
        if any(
            not any(fnmatch.fnmatchcase(path, pattern) for pattern in expected_patterns)
            for path in paths
        ):
            raise ContractError(f"mandatory surface {surface_id} contains an out-of-scope path")
        if source_set is not None:
            expected = sorted(
                path
                for path in source_set
                if any(fnmatch.fnmatchcase(path, pattern) for pattern in expected_patterns)
            )
            if paths != expected:
                raise ContractError(f"mandatory surface {surface_id} is not source-complete")
        if not set(paths).issubset(sweep_union):
            raise ContractError(f"mandatory surface {surface_id} is absent from sweep tasks")
    if reachable is not None and not set(reachable).issubset(sweep_union):
        raise ContractError("expanded sweep matrix omits reachable source paths")
    return contract


def create_partition_plan(
    root: Path | str,
    reachable_path: Path | str,
    angles_manifest: str,
    self_review_ref: str,
    frozen_prompt_path: Path | str,
    output: Path | str,
) -> dict[str, Any]:
    """Create a bounded shard for every declared angle without pretending it is an anchor."""
    root = Path(root).resolve()
    reachable = load_reachable(reachable_path)
    snapshot = require_clean_snapshot(root, explicit_paths=reachable)
    source_digests = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    missing = sorted(set(reachable) - set(source_digests))
    if missing:
        raise ContractError(f"reachable inventory contains untracked/missing paths: {missing[:5]}")
    matrix_contract, tasks = _build_partition_matrix(
        root,
        source_digests,
        reachable,
        angles_manifest,
        self_review_ref,
    )
    prompt = Path(frozen_prompt_path).read_bytes()
    if not prompt.strip():
        raise ContractError("bounded partition prompt is empty")
    plan: dict[str, Any] = {
        "schema_version": PARTITION_PLAN_VERSION,
        "kind": "bounded_partition",
        "matrix_id": None,
        "source": {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]},
        "frozen_prompt": {"sha256": sha256_bytes(prompt), "text": prompt.decode("utf-8")},
        "reachable": {
            "inventory_path": str(Path(reachable_path).resolve()),
            "inventory_sha256": sha256_file(reachable_path),
            "count": len(reachable),
            "paths_sha256": sha256_value(reachable),
        },
        "matrix_contract": matrix_contract,
        "tasks": tasks,
    }
    plan["matrix_id"] = sha256_value({key: value for key, value in plan.items() if key != "matrix_id"})
    atomic_json(output, plan)
    return plan


def validate_partition_plan(path: Path | str, root: Path | str) -> dict[str, Any]:
    plan = require_object(read_json(path), "bounded partition plan")
    require_exact_keys(
        plan,
        {
            "schema_version",
            "kind",
            "matrix_id",
            "source",
            "frozen_prompt",
            "reachable",
            "matrix_contract",
            "tasks",
        },
        "bounded partition plan",
    )
    if (
        plan["schema_version"] != PARTITION_PLAN_VERSION
        or plan["kind"] != "bounded_partition"
    ):
        raise ContractError("unsupported bounded partition plan schema")
    expected_id = sha256_value({key: value for key, value in plan.items() if key != "matrix_id"})
    if plan["matrix_id"] != expected_id:
        raise ContractError("bounded partition matrix_id is stale")
    root = Path(root).resolve()
    prompt = require_object(plan["frozen_prompt"], "bounded partition frozen_prompt")
    require_exact_keys(prompt, {"sha256", "text"}, "bounded partition frozen_prompt")
    if not isinstance(prompt["text"], str) or not prompt["text"].strip() or sha256_bytes(prompt["text"].encode()) != prompt["sha256"]:
        raise ContractError("bounded partition prompt binding is invalid")
    reachable_block = require_object(plan["reachable"], "bounded partition reachable")
    require_exact_keys(
        reachable_block,
        {"inventory_path", "inventory_sha256", "count", "paths_sha256"},
        "bounded partition reachable",
    )
    inventory_path = Path(require_nonempty_string(reachable_block["inventory_path"], "reachable inventory_path"))
    reachable = load_reachable(inventory_path)
    if (
        reachable_block["inventory_sha256"] != sha256_file(inventory_path)
        or reachable_block["count"] != len(reachable)
        or reachable_block["paths_sha256"] != sha256_value(reachable)
    ):
        raise ContractError("bounded partition reachable binding is stale")
    snapshot = require_clean_snapshot(root, explicit_paths=reachable)
    if plan["source"] != {"head": snapshot["head"], "fingerprint": snapshot["fingerprint"]}:
        raise ContractError("bounded partition plan is stale for the clean source")
    source_digests = {item["path"]: item["sha256"] for item in snapshot["manifest"]}
    tasks = plan["tasks"]
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("bounded partition has no tasks")
    expected_ids = [f"c{number}" for number in range(1, len(tasks) + 1)]
    if [task.get("id") if isinstance(task, dict) else None for task in tasks] != expected_ids:
        raise ContractError("bounded partition task ids must be contiguous and ordered")
    sweep_paths = []
    self_reviews = 0
    for index, raw in enumerate(tasks):
        task = require_object(raw, f"bounded task {index}")
        require_exact_keys(
            task,
            {
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
                "assigned_paths",
            },
            f"bounded task {index}",
        )
        if task["kind"] not in {"sweep", "self_review"}:
            raise ContractError(f"bounded task {task['id']} has invalid kind")
        paths = task["assigned_paths"]
        if not isinstance(paths, list) or not 1 <= len(paths) <= MAX_TASK_FILES or len(paths) != len(set(paths)):
            raise ContractError(f"bounded task {task['id']} violates the 1..{MAX_TASK_FILES} file cap")
        for assigned in paths:
            safe_relative(assigned, f"bounded task {task['id']} path")
            if assigned not in source_digests:
                raise ContractError(f"bounded task {task['id']} assigns missing source {assigned}")
        brief = safe_relative(task["brief_path"], f"bounded task {task['id']} brief")
        if source_digests.get(brief) != task["brief_sha256"]:
            raise ContractError(f"bounded task {task['id']} brief is stale")
        if task["kind"] == "sweep":
            if task["pinned_ref"] is not None:
                raise ContractError(f"bounded sweep {task['id']} carries a pinned ref")
            sweep_paths.extend(paths)
        else:
            self_reviews += 1
            pinned = task["pinned_ref"]
            if not isinstance(pinned, str) or len(pinned) != 40 or any(
                character not in "0123456789abcdef" for character in pinned
            ):
                raise ContractError(f"bounded self-review {task['id']} has invalid pinned ref")
    if self_reviews == 0:
        raise ContractError("bounded partition omits hostile self-review")
    _validate_matrix_contract(
        plan["matrix_contract"],
        tasks,
        source_paths=source_digests,
        reachable=reachable,
    )
    self_review = next(
        angle
        for angle in plan["matrix_contract"]["angles"]
        if angle["kind"] == "self_review"
    )
    rebuilt_contract, rebuilt_tasks = _build_partition_matrix(
        root,
        source_digests,
        reachable,
        plan["matrix_contract"]["angle_manifest"]["path"],
        self_review["pinned_ref"],
    )
    if plan["matrix_contract"] != rebuilt_contract or tasks != rebuilt_tasks:
        raise ContractError("bounded partition is not the exact manifest-derived matrix")
    return plan


def _task_assigned_paths(task: dict[str, Any], label: str) -> list[str]:
    assigned = task.get("assigned_files")
    if not isinstance(assigned, list) or not assigned:
        raise ContractError(f"{label}.assigned_files must be non-empty")
    paths = []
    for index, item in enumerate(assigned):
        item = require_object(item, f"{label}.assigned_files[{index}]")
        path = safe_relative(item.get("path"), f"{label}.assigned_files[{index}].path")
        if not is_sha256(item.get("sha256")):
            raise ContractError(f"{label}.assigned_files[{index}] has invalid digest")
        paths.append(path)
    if len(paths) != len(set(paths)):
        raise ContractError(f"{label} assigns a file more than once")
    if len(paths) > MAX_TASK_FILES:
        raise ContractError(f"{label} assigns {len(paths)} files; maximum is {MAX_TASK_FILES}")
    return paths


def validate_partition_dispatch(
    dispatch_path: Path | str, reachable_path: Path | str, round_dir: Path | str | None = None
) -> dict[str, Any]:
    dispatch_path = Path(dispatch_path)
    dispatch = require_object(read_json(dispatch_path), "dispatch")
    if dispatch.get("outcome") != "COMPLETE" or dispatch.get("complete") is not True:
        raise ContractError("partition dispatch is not COMPLETE")
    source = require_object(dispatch.get("source"), "dispatch.source")
    if source.get("moved") is not False or source.get("pre_tree_fingerprint") != source.get("post_tree_fingerprint"):
        raise ContractError("partition source moved")
    qualification = require_object(dispatch.get("qualification"), "dispatch.qualification")
    if qualification.get("clean_source") is not True:
        raise ContractError("partition source was not clean")
    source_manifest = source.get("manifest")
    if not isinstance(source_manifest, list):
        raise ContractError("dispatch source manifest is missing")
    source_digests: dict[str, str] = {}
    for index, item in enumerate(source_manifest):
        item = require_object(item, f"source.manifest[{index}]")
        path, digest = item.get("path"), item.get("sha256")
        if not isinstance(path, str) or not is_sha256(digest) or path in source_digests:
            raise ContractError("source manifest has an invalid/duplicate entry")
        source_digests[path] = digest
    repo_root = Path(
        require_nonempty_string(source.get("repo_root"), "dispatch.source.repo_root")
    ).resolve()
    if not repo_root.is_dir():
        raise ContractError("dispatch source repository root is missing")
    reachable = load_reachable(reachable_path)
    current_source = require_clean_snapshot(repo_root, explicit_paths=reachable)
    if (
        source.get("head") != current_source["head"]
        or source.get("pre_tree_fingerprint") != current_source["fingerprint"]
        or source_manifest != current_source["manifest"]
    ):
        raise ContractError("partition dispatch is stale for the current clean source")
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("partition dispatch has no tasks")
    expected_ids = [f"c{number}" for number in range(1, len(tasks) + 1)]
    if [task.get("id") if isinstance(task, dict) else None for task in tasks] != expected_ids:
        raise ContractError("partition dispatch task ids must be contiguous and ordered")
    sweep_owners: dict[str, list[str]] = {}
    validated_tasks = []
    task_ids: set[str] = set()
    artifact_root = Path(round_dir or dispatch_path.parent).resolve()
    for position, raw in enumerate(tasks):
        task = require_object(raw, f"dispatch.tasks[{position}]")
        task_id = require_nonempty_string(task.get("id"), f"dispatch.tasks[{position}].id")
        if task_id in task_ids:
            raise ContractError(f"partition dispatch duplicates task id {task_id}")
        task_ids.add(task_id)
        kind = task.get("kind")
        if kind not in {"sweep", "self_review"}:
            raise ContractError(f"task {task_id} has invalid kind")
        if task.get("status") != "completed" or task.get("artifact_valid") is not True:
            raise ContractError(f"task {task_id} is not terminal and valid")
        brief_path = safe_relative(task.get("brief_path"), f"task {task_id}.brief_path")
        if not is_sha256(task.get("brief_sha256")) or source_digests.get(brief_path) != task.get("brief_sha256"):
            raise ContractError(f"task {task_id} brief is not source-bound")
        if kind == "self_review":
            pinned = task.get("pinned_ref")
            if not isinstance(pinned, str) or len(pinned) != 40 or any(
                character not in "0123456789abcdef" for character in pinned
            ):
                raise ContractError(f"task {task_id} self-review ref is invalid")
        paths = _task_assigned_paths(task, f"task {task_id}")
        for item in task["assigned_files"]:
            if source_digests.get(item["path"]) != item["sha256"]:
                raise ContractError(f"task {task_id} assignment is not source-bound: {item['path']}")
        if kind == "sweep":
            for path in paths:
                sweep_owners.setdefault(path, []).append(task_id)
        artifact_relative = safe_relative(task.get("artifact_path"), f"task {task_id}.artifact_path")
        artifact_path = artifact_root / artifact_relative
        if not artifact_path.is_file() or sha256_file(artifact_path) != task.get("artifact_sha256"):
            raise ContractError(f"task {task_id} artifact is missing or stale")
        result = require_object(read_json(artifact_path), f"task {task_id} artifact")
        examined = result.get("examined")
        if result.get("angle") != task_id or not isinstance(examined, list) or set(examined) != set(paths):
            raise ContractError(f"task {task_id} artifact is not an exact partition receipt")
        if not isinstance(result.get("findings"), list):
            raise ContractError(f"task {task_id} artifact findings are invalid")
        validated_tasks.append(
            {
                "id": task_id,
                "angle_id": safe_identifier(
                    task.get("angle_id"), f"task {task_id}.angle_id"
                ),
                "shard": task.get("shard"),
                "angle_scope_sha256": task.get("angle_scope_sha256"),
                "kind": kind,
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": paths,
            }
        )
    if not set(reachable).issubset(sweep_owners):
        raise ContractError(
            "sweep tasks do not cover the complete reachable inventory "
            f"(missing={sorted(set(reachable)-set(sweep_owners))[:5]})"
        )
    contract = _validate_matrix_contract(
        dispatch.get("matrix_contract"),
        validated_tasks,
        source_paths=source_digests,
        reachable=reachable,
    )
    manifest_binding = contract["angle_manifest"]
    if source_digests.get(manifest_binding["path"]) != manifest_binding["sha256"]:
        raise ContractError("dispatch angle manifest is not source-bound")
    self_review = next(
        angle for angle in contract["angles"] if angle["kind"] == "self_review"
    )
    rebuilt_contract, rebuilt_tasks = _build_partition_matrix(
        repo_root,
        source_digests,
        reachable,
        manifest_binding["path"],
        self_review["pinned_ref"],
    )
    if contract != rebuilt_contract or validated_tasks != rebuilt_tasks:
        raise ContractError("partition dispatch is not the exact manifest-derived matrix")
    return {
        "dispatch": dispatch,
        "dispatch_sha256": sha256_file(dispatch_path),
        "reachable": reachable,
        "source_digests": source_digests,
        "sweep_owner": {path: owners[0] for path, owners in sweep_owners.items()},
        "sweep_owners": sweep_owners,
        "matrix_contract": contract,
        "tasks": validated_tasks,
    }


def bootstrap_ledger(
    dispatch_path: Path | str,
    reachable_path: Path | str,
    output: Path | str,
    *,
    round_dir: Path | str | None = None,
) -> dict[str, Any]:
    validated = validate_partition_dispatch(dispatch_path, reachable_path, round_dir)
    dispatch = validated["dispatch"]
    audited = {
        path: {
            "digest": validated["source_digests"][path],
            "round": dispatch.get("round"),
            "task": validated["sweep_owner"][path],
            "tasks": validated["sweep_owners"][path],
            "source_fingerprint": dispatch["source"]["pre_tree_fingerprint"],
            "dispatch_sha256": validated["dispatch_sha256"],
        }
        for path in validated["reachable"]
    }
    ledger = {
        "version": AUDIT_LEDGER_VERSION,
        "audited": audited,
        "bootstrap": {
            "complete_partition": True,
            "max_task_files": MAX_TASK_FILES,
            "reachable_sha256": sha256_file(reachable_path),
            "dispatch_sha256": validated["dispatch_sha256"],
        },
    }
    atomic_json(output, ledger)
    return ledger


def validate_verification_plan(value: Any) -> dict[str, Any]:
    plan = require_object(value, "verification plan")
    require_exact_keys(plan, {"central", "power", "artifacts"}, "verification plan")
    central = plan["central"]
    if not isinstance(central, list) or not central:
        raise ContractError("verification plan.central must be non-empty")
    central_ids = set()
    for index, command in enumerate(central):
        command = require_object(command, f"central[{index}]")
        require_exact_keys(command, {"id", "argv"}, f"central[{index}]")
        command_id = safe_identifier(command["id"], f"central[{index}].id")
        if command_id in central_ids:
            raise ContractError("central verification ids must be unique")
        central_ids.add(command_id)
        if not isinstance(command["argv"], list) or not command["argv"] or any(
            not isinstance(part, str) or not part for part in command["argv"]
        ):
            raise ContractError(f"central[{index}].argv must be a non-empty string array")
    power = plan["power"]
    if not isinstance(power, list) or not power:
        raise ContractError("verification plan.power must be non-empty")
    cluster_ids = set()
    for index, cluster in enumerate(power):
        cluster = require_object(cluster, f"power[{index}]")
        require_exact_keys(cluster, {"name", "mutations"}, f"power[{index}]")
        name = safe_identifier(cluster["name"], f"power[{index}].name")
        if name in cluster_ids:
            raise ContractError("power cluster names must be unique")
        cluster_ids.add(name)
        mutations = cluster["mutations"]
        if not isinstance(mutations, list) or len(mutations) < 2:
            raise ContractError(f"power cluster {name} needs at least two mutations")
        mutation_ids = set()
        for number, mutation in enumerate(mutations):
            mutation = require_object(mutation, f"power[{index}].mutations[{number}]")
            require_exact_keys(
                mutation,
                {"id", "argv", "target", "target_sha256", "old", "new"},
                f"power[{index}].mutations[{number}]",
            )
            mutation_id = safe_identifier(mutation["id"], "mutation id")
            if mutation_id in mutation_ids:
                raise ContractError(f"power cluster {name} repeats mutation id {mutation_id}")
            mutation_ids.add(mutation_id)
            if not isinstance(mutation["argv"], list) or not mutation["argv"] or any(
                not isinstance(part, str) or not part for part in mutation["argv"]
            ):
                raise ContractError(f"power mutation {name}/{mutation_id} argv is invalid")
            safe_relative(mutation["target"], f"power mutation {name}/{mutation_id} target")
            if not is_sha256(mutation["target_sha256"]):
                raise ContractError(f"power mutation {name}/{mutation_id} target digest is invalid")
            old, new = mutation["old"], mutation["new"]
            if (
                not isinstance(old, str)
                or not old
                or not isinstance(new, str)
                or not new
                or old == new
            ):
                raise ContractError(f"power mutation {name}/{mutation_id} replacement is invalid")
    artifacts = plan["artifacts"]
    if not isinstance(artifacts, list) or not artifacts:
        raise ContractError("verification plan.artifacts must be non-empty")
    for index, artifact in enumerate(artifacts):
        artifact = require_object(artifact, f"artifacts[{index}]")
        require_exact_keys(artifact, {"path"}, f"artifacts[{index}]")
        safe_relative(artifact["path"], f"artifacts[{index}].path")
    if len({artifact["path"] for artifact in artifacts}) != len(artifacts):
        raise ContractError("verification artifacts contain duplicate paths")
    return plan


def audit_input_fingerprint(source_digests: dict[str, str]) -> str:
    return sha256_value(
        {
            "files": [
                {"path": path, "sha256": source_digests[path]}
                for path in sorted(source_digests)
                if path not in MUTABLE_CONTROL_OUTPUTS
            ]
        }
    )


def anchor_source_paths(anchor: dict[str, Any]) -> list[str]:
    """Return the exact frozen assignment union, including ignored derived inputs."""
    return sorted(
        {
            path
            for task in anchor["tasks"]
            for path in task["assigned_paths"]
        }
    )


def _question_contract(
    prompt_sha256: str,
    tasks: Iterable[dict[str, Any]],
    matrix_contract: dict[str, Any],
) -> dict[str, Any]:
    return {
        "frozen_prompt_sha256": prompt_sha256,
        "matrix_contract": matrix_contract,
        "tasks": [
            {
                "id": task["id"],
                "angle_id": task["angle_id"],
                "shard": task["shard"],
                "angle_scope_sha256": task["angle_scope_sha256"],
                "kind": task["kind"],
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": sorted(task["assigned_paths"]),
            }
            for task in tasks
        ],
    }


def freeze_anchor(
    dispatch_path: Path | str,
    reachable_path: Path | str,
    frozen_prompt_path: Path | str,
    verification_plan_path: Path | str,
    output: Path | str,
    *,
    round_dir: Path | str | None = None,
) -> dict[str, Any]:
    validated = validate_partition_dispatch(dispatch_path, reachable_path, round_dir)
    if not any(task["kind"] == "self_review" for task in validated["tasks"]):
        raise ContractError("a frozen anchor requires at least one bounded self_review task")
    prompt = Path(frozen_prompt_path).read_bytes()
    if not prompt.strip():
        raise ContractError("frozen prompt is empty")
    verification = validate_verification_plan(read_json(verification_plan_path))
    question = _question_contract(
        sha256_bytes(prompt),
        validated["tasks"],
        validated["matrix_contract"],
    )
    anchor: dict[str, Any] = {
        "schema_version": ANCHOR_VERSION,
        "anchor_id": None,
        "question_fingerprint": sha256_value(question),
        "frozen_prompt": {
            "sha256": sha256_bytes(prompt),
            "text": prompt.decode("utf-8"),
        },
        "tasks": question["tasks"],
        "matrix_contract": validated["matrix_contract"],
        "reachable": {
            "paths": validated["reachable"],
            "count": len(validated["reachable"]),
            "paths_sha256": sha256_value(validated["reachable"]),
            "inventory_sha256": sha256_file(reachable_path),
        },
        "verification": verification,
        "origin": {
            "source_fingerprint": validated["dispatch"]["source"]["pre_tree_fingerprint"],
            "audit_input_fingerprint": audit_input_fingerprint(
                validated["source_digests"]
            ),
            "dispatch_sha256": validated["dispatch_sha256"],
        },
    }
    anchor["anchor_id"] = sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
    atomic_json(output, anchor)
    return anchor


def validate_anchor(path: Path | str) -> dict[str, Any]:
    anchor = require_object(read_json(path), "anchor")
    require_exact_keys(
        anchor,
        {
            "schema_version",
            "anchor_id",
            "question_fingerprint",
            "frozen_prompt",
            "tasks",
            "matrix_contract",
            "reachable",
            "verification",
            "origin",
        },
        "anchor",
    )
    if anchor["schema_version"] != ANCHOR_VERSION:
        raise ContractError("unsupported anchor schema")
    expected_id = sha256_value({key: value for key, value in anchor.items() if key != "anchor_id"})
    if anchor["anchor_id"] != expected_id:
        raise ContractError("anchor_id does not match the frozen anchor")
    prompt = require_object(anchor["frozen_prompt"], "anchor.frozen_prompt")
    require_exact_keys(prompt, {"sha256", "text"}, "anchor.frozen_prompt")
    if not isinstance(prompt["text"], str) or not prompt["text"].strip() or sha256_bytes(prompt["text"].encode()) != prompt["sha256"]:
        raise ContractError("anchor frozen prompt digest is invalid")
    tasks = anchor["tasks"]
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("anchor has no tasks")
    ids = set()
    normalized = []
    sweep_paths: list[str] = []
    for index, task in enumerate(tasks):
        task = require_object(task, f"anchor.tasks[{index}]")
        require_exact_keys(
            task,
            {
                "id",
                "angle_id",
                "shard",
                "angle_scope_sha256",
                "kind",
                "pinned_ref",
                "brief_path",
                "brief_sha256",
                "assigned_paths",
            },
            f"anchor.tasks[{index}]",
        )
        task_id = require_nonempty_string(task["id"], f"anchor.tasks[{index}].id")
        if task_id in ids:
            raise ContractError("anchor task ids must be unique")
        ids.add(task_id)
        if task.get("kind") not in {"sweep", "self_review"}:
            raise ContractError(f"anchor task {task_id} has invalid kind")
        safe_relative(task.get("brief_path"), f"anchor task {task_id} brief_path")
        if not is_sha256(task.get("brief_sha256")):
            raise ContractError(f"anchor task {task_id} has invalid brief digest")
        if task["kind"] == "self_review":
            if not isinstance(task.get("pinned_ref"), str) or len(task["pinned_ref"]) != 40 or any(
                character not in "0123456789abcdef" for character in task["pinned_ref"]
            ):
                raise ContractError(f"anchor self-review task {task_id} has invalid pinned_ref")
        elif task.get("pinned_ref") is not None:
            raise ContractError(f"anchor sweep task {task_id} must not carry pinned_ref")
        paths = task["assigned_paths"]
        if not isinstance(paths, list) or not paths or len(paths) > MAX_TASK_FILES:
            raise ContractError(f"anchor task {task_id} violates the 1..{MAX_TASK_FILES} file bound")
        if len(paths) != len(set(paths)):
            raise ContractError(f"anchor task {task_id} repeats assigned paths")
        for value in paths:
            safe_relative(value, f"anchor task {task_id} assigned path")
        if task["kind"] == "sweep":
            sweep_paths.extend(paths)
        normalized.append(task)
    reachable = require_object(anchor["reachable"], "anchor.reachable")
    require_exact_keys(
        reachable,
        {"paths", "count", "paths_sha256", "inventory_sha256"},
        "anchor.reachable",
    )
    reachable_paths = reachable.get("paths")
    if (
        not isinstance(reachable_paths, list)
        or not reachable_paths
        or reachable_paths != sorted(reachable_paths)
        or len(reachable_paths) != len(set(reachable_paths))
        or reachable.get("count") != len(reachable_paths)
        or reachable.get("paths_sha256") != sha256_value(reachable_paths)
        or not is_sha256(reachable.get("inventory_sha256"))
    ):
        raise ContractError("anchor reachable partition binding is invalid")
    if not set(reachable_paths).issubset(sweep_paths):
        raise ContractError("anchor sweep tasks omit reachable source paths")
    origin = require_object(anchor["origin"], "anchor.origin")
    require_exact_keys(
        origin,
        {"source_fingerprint", "audit_input_fingerprint", "dispatch_sha256"},
        "anchor.origin",
    )
    if any(
        not is_sha256(origin.get(key))
        for key in ("source_fingerprint", "audit_input_fingerprint", "dispatch_sha256")
    ):
        raise ContractError("anchor origin binding is invalid")
    matrix_contract = _validate_matrix_contract(
        anchor["matrix_contract"], normalized, reachable=reachable_paths
    )
    expected_question = sha256_value(
        _question_contract(prompt["sha256"], normalized, matrix_contract)
    )
    if anchor["question_fingerprint"] != expected_question:
        raise ContractError("anchor question_fingerprint is invalid")
    validate_verification_plan(anchor["verification"])
    return anchor


def compare_repeat(dispatch_path: Path | str, anchor_path: Path | str) -> dict[str, Any]:
    dispatch_path, anchor_path = Path(dispatch_path), Path(anchor_path)
    dispatch = require_object(read_json(dispatch_path), "dispatch")
    anchor = validate_anchor(anchor_path)
    if dispatch.get("outcome") != "COMPLETE" or dispatch.get("complete") is not True:
        raise ContractError("repeat dispatch is not COMPLETE")
    if dispatch.get("mode") != "repeat_sweep":
        raise ContractError("only repeat_sweep dispatches can match an anchor")
    if (
        dispatch.get("anchor_id") != anchor["anchor_id"]
        or dispatch.get("question_fingerprint") != anchor["question_fingerprint"]
    ):
        raise ContractError("repeat dispatch is not bound to the frozen anchor identity")
    common_path = dispatch_path.parent / "_common.txt"
    if not common_path.is_file() or sha256_file(common_path) != anchor["frozen_prompt"]["sha256"]:
        raise ContractError("repeat common prompt is not the frozen anchor prompt")
    source = require_object(dispatch.get("source"), "repeat dispatch.source")
    manifest = source.get("manifest")
    if not isinstance(manifest, list):
        raise ContractError("repeat dispatch source manifest is missing")
    source_digests: dict[str, str] = {}
    for position, item in enumerate(manifest):
        item = require_object(item, f"repeat source manifest {position}")
        require_exact_keys(item, {"path", "sha256"}, f"repeat source manifest {position}")
        path = safe_relative(item["path"], f"repeat source manifest {position}.path")
        if path in source_digests or not is_sha256(item["sha256"]):
            raise ContractError("repeat source manifest contains a duplicate/invalid binding")
        source_digests[path] = item["sha256"]
    if audit_input_fingerprint(source_digests) != anchor["origin"]["audit_input_fingerprint"]:
        raise ContractError("repeat source differs from the frozen audit inputs")
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list):
        raise ContractError("repeat dispatch tasks are missing")
    actual = []
    for position, task in enumerate(tasks):
        task = require_object(task, f"repeat task {position}")
        paths = _task_assigned_paths(task, f"repeat task {task.get('id')}")
        actual.append(
            {
                "id": task.get("id"),
                "angle_id": task.get("angle_id"),
                "shard": task.get("shard"),
                "angle_scope_sha256": task.get("angle_scope_sha256"),
                "kind": task.get("kind"),
                "pinned_ref": task.get("pinned_ref"),
                "brief_path": task.get("brief_path"),
                "brief_sha256": task.get("brief_sha256"),
                "assigned_paths": sorted(paths),
            }
        )
    dispatch_contract = dispatch.get("matrix_contract")
    if dispatch_contract != anchor["matrix_contract"]:
        raise ContractError("repeat matrix contract differs from the frozen anchor")
    _validate_matrix_contract(
        dispatch_contract,
        actual,
        source_paths=source_digests,
        reachable=anchor["reachable"]["paths"],
    )
    question = sha256_value(
        _question_contract(
            anchor["frozen_prompt"]["sha256"], actual, dispatch_contract
        )
    )
    if question != anchor["question_fingerprint"] or actual != anchor["tasks"]:
        raise ContractError("repeat task/question matrix differs from the frozen anchor")
    return {
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": question,
        "matrix_fingerprint": dispatch.get("matrix_fingerprint"),
    }


def validate_reconciliation(
    path: Path | str, root: Path | str | None = None
) -> dict[str, Any]:
    receipt = require_object(read_json(path), "R122 reconciliation")
    require_exact_keys(
        receipt,
        {
            "schema_version",
            "round",
            "complete",
            "expected_lanes",
            "completed_lanes",
            "expected_supplemental_candidate_sets",
            "completed_supplemental_candidate_sets",
            "total_items",
            "lane_items",
            "supplemental_items",
            "dispositions",
            "production_owner_actions",
            "source",
            "inputs_dir",
            "receipts_dir",
            "supplemental_input",
            "supplemental_receipt",
            "supplemental_input_sha256",
            "supplemental_receipt_sha256",
            "inputs_fingerprint",
            "receipts_fingerprint",
            "lanes",
            "supplemental_candidate_sets",
        },
        "R122 reconciliation",
    )
    dispositions = require_object(receipt["dispositions"], "R122 dispositions")
    require_exact_keys(
        dispositions,
        {"FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION"},
        "R122 dispositions",
    )
    counters = (
        receipt["expected_lanes"],
        receipt["completed_lanes"],
        receipt["expected_supplemental_candidate_sets"],
        receipt["completed_supplemental_candidate_sets"],
        receipt["total_items"],
        receipt["lane_items"],
        receipt["supplemental_items"],
        *dispositions.values(),
    )
    if any(isinstance(count, bool) or not isinstance(count, int) for count in counters):
        raise ContractError("R122 reconciliation counters must be integers")
    if (
        receipt["schema_version"] != LANE_REDUCER_VERSION
        or receipt["round"] != 122
        or receipt["complete"] is not True
        or receipt["expected_lanes"] != 51
        or receipt["completed_lanes"] != 51
        or receipt["expected_supplemental_candidate_sets"] != 1
        or receipt["completed_supplemental_candidate_sets"] != 1
        or receipt["lane_items"] < 51
        or receipt["supplemental_items"] != R122_FLEET_CANDIDATES
        or receipt["total_items"]
        != receipt["lane_items"] + receipt["supplemental_items"]
        or any(count < 0 for count in dispositions.values())
        or sum(dispositions.values()) != receipt["total_items"]
        or dispositions["OWNER_ACTION"] != 0
    ):
        raise ContractError(
            "R122 reconciliation is not a derived, resolved 51-lane plus 66-fleet receipt"
        )
    lanes = receipt["lanes"]
    if (
        not isinstance(lanes, list)
        or any(not isinstance(lane, dict) for lane in lanes)
        or [lane.get("lane_id") for lane in lanes] != list(LANE_IDS)
    ):
        raise ContractError("R122 reconciliation lane inventory is not exact")
    supplemental_sets = receipt["supplemental_candidate_sets"]
    if (
        not isinstance(supplemental_sets, list)
        or len(supplemental_sets) != 1
        or not isinstance(supplemental_sets[0], dict)
        or supplemental_sets[0].get("candidate_set_id") != "FLEET"
        or supplemental_sets[0].get("lane_id") != "FLEET"
        or supplemental_sets[0].get("item_count") != R122_FLEET_CANDIDATES
    ):
        raise ContractError("R122 reconciliation supplemental candidate inventory is not exact")
    source_binding = require_object(receipt["source"], "R122 reconciliation source")
    require_exact_keys(source_binding, {"head", "fingerprint"}, "R122 reconciliation source")
    if not is_git_oid(source_binding["head"]) or not is_sha256(source_binding["fingerprint"]):
        raise ContractError("R122 reconciliation source binding is invalid")
    if not isinstance(receipt["production_owner_actions"], list):
        raise ContractError("R122 production_owner_actions must be an array")
    if root is not None:
        root = Path(root).resolve()
        snapshot = lane_source_snapshot(root)
        if receipt.get("source", {}).get("fingerprint") != snapshot["fingerprint"]:
            raise ContractError("R122 reconciliation is stale for the current clean source")
        inputs_dir = Path(require_nonempty_string(receipt.get("inputs_dir"), "R122 inputs_dir"))
        receipts_dir = Path(require_nonempty_string(receipt.get("receipts_dir"), "R122 receipts_dir"))
        derived = []
        for lane_id in LANE_IDS:
            derived.append(
                validate_lane_receipt(
                    inputs_dir / f"lane_{lane_id}.json",
                    receipts_dir / f"lane_{lane_id}.receipt.json",
                    root,
                    expected_round=122,
                    expected_source=snapshot,
                )
            )
        if derived != lanes:
            raise ContractError("R122 reconciliation no longer matches its lane receipts")
        supplemental_input = Path(
            require_nonempty_string(
                receipt["supplemental_input"], "R122 supplemental_input"
            )
        )
        supplemental_receipt = Path(
            require_nonempty_string(
                receipt["supplemental_receipt"], "R122 supplemental_receipt"
            )
        )
        fleet = validate_fleet_receipt(
            supplemental_input,
            supplemental_receipt,
            root,
            expected_round=122,
            expected_source=snapshot,
        )
        if [fleet] != supplemental_sets:
            raise ContractError(
                "R122 reconciliation no longer matches its supplemental fleet receipt"
            )
        all_sources = [*derived, fleet]
        expected_dispositions = {
            status: sum(source["dispositions"][status] for source in all_sources)
            for status in ("FIXED", "FIXED_NOT_LIVE", "REFUTED", "OWNER_ACTION")
        }
        expected_production_actions = [
            {"lane_id": source["lane_id"], **action}
            for source in all_sources
            for action in source["owner_actions"]
            if action["disposition"] == "FIXED_NOT_LIVE"
        ]
        if (
            receipt["lane_items"] != sum(lane["item_count"] for lane in derived)
            or receipt["supplemental_items"] != fleet["item_count"]
            or receipt["dispositions"] != expected_dispositions
            or receipt["production_owner_actions"] != expected_production_actions
        ):
            raise ContractError("R122 reconciliation derived totals are stale")
        if (
            receipt["supplemental_input_sha256"] != sha256_file(supplemental_input)
            or receipt["supplemental_input_sha256"] != fleet["input_sha256"]
        ):
            raise ContractError("R122 supplemental input digest is stale")
        if (
            receipt["supplemental_receipt_sha256"] != sha256_file(supplemental_receipt)
            or receipt["supplemental_receipt_sha256"] != fleet["receipt_sha256"]
        ):
            raise ContractError("R122 supplemental receipt digest is stale")
        if receipt.get("inputs_fingerprint") != sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["input_sha256"]}
                    for lane in derived
                ],
                {"lane_id": "FLEET", "sha256": fleet["input_sha256"]},
            ]
        ):
            raise ContractError("R122 input fingerprint is stale")
        if receipt.get("receipts_fingerprint") != sha256_value(
            [
                *[
                    {"lane_id": lane["lane_id"], "sha256": lane["receipt_sha256"]}
                    for lane in derived
                ],
                {"lane_id": "FLEET", "sha256": fleet["receipt_sha256"]},
            ]
        ):
            raise ContractError("R122 receipt fingerprint is stale")
    return receipt


def blocking_known_open(state: dict[str, Any]) -> list[Any]:
    entries = state.get("known_open", [])
    if not isinstance(entries, list):
        raise ContractError("state.known_open must be an array")
    return [entry for entry in entries if not isinstance(entry, dict) or entry.get("resolved") is not True]


class ExclusiveLock:
    def __init__(self, lock_dir: Path | str):
        self.path = Path(lock_dir)
        self.owner = f"{socket.gethostname()}:{os.getpid()}"
        self.token = secrets.token_hex(16)
        self.acquired = False

    def __enter__(self) -> dict[str, Any]:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        try:
            self.path.mkdir()
        except FileExistsError as error:
            raise ContractError(f"exclusive finalize lock is already held: {self.path}") from error
        (self.path / "owner").write_text(f"{self.owner}\n{self.token}\n")
        self.acquired = True
        return {
            "path": str(self.path.resolve()),
            "owner": self.owner,
            "token": self.token,
            "acquired_exclusively": True,
        }

    def __exit__(self, exc_type: Any, exc: Any, traceback: Any) -> None:
        if not self.acquired:
            return
        owner = self.path / "owner"
        try:
            lines = owner.read_text().splitlines()
            if len(lines) >= 2 and lines[1] == self.token:
                owner.unlink()
                self.path.rmdir()
        except OSError:
            pass


def _run_bound_command(root: Path, argv: list[str], log_path: Path) -> dict[str, Any]:
    result = subprocess.run(argv, cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    payload = b"COMMAND " + canonical_bytes(argv) + b"\n" + result.stdout
    if not payload.endswith(b"\n"):
        payload += b"\n"
    log_path.write_bytes(payload)
    return {
        "argv": argv,
        "argv_sha256": sha256_value(argv),
        "exit_code": result.returncode,
        "log": {"path": log_path.name, "sha256": sha256_file(log_path)},
    }


def _run_power_mutation(
    root: Path,
    cluster_name: str,
    mutation: dict[str, Any],
    evidence_dir: Path,
) -> dict[str, Any]:
    mutation_id = mutation["id"]
    relative = safe_relative(mutation["target"], "power mutation target")
    target = (root / relative).resolve()
    try:
        target.relative_to(root)
    except ValueError as error:
        raise ContractError("power mutation target escapes the repository") from error
    if not target.is_file() or sha256_file(target) != mutation["target_sha256"]:
        raise ContractError(f"power mutation target is missing/stale: {relative}")
    original = target.read_bytes()
    old = mutation["old"].encode()
    new = mutation["new"].encode()
    if original.count(old) != 1:
        raise ContractError(
            f"power mutation {cluster_name}/{mutation_id} old bytes must occur exactly once"
        )
    mutated = original.replace(old, new, 1)
    fail_result: dict[str, Any] | None = None
    mutated_written = False
    try:
        atomic_bytes(target, mutated)
        mutated_written = True
        fail_result = _run_bound_command(
            root,
            mutation["argv"],
            evidence_dir / f"power-{cluster_name}-{mutation_id}-fail.log",
        )
        if fail_result["exit_code"] == 0:
            raise ContractError(
                f"power mutation was not detected: {cluster_name}/{mutation_id}"
            )
    finally:
        if mutated_written:
            if not target.is_file() or target.read_bytes() != mutated:
                raise ContractError(
                    f"power mutation target moved concurrently: {cluster_name}/{mutation_id}"
                )
            atomic_bytes(target, original)
    restore_result = _run_bound_command(
        root,
        mutation["argv"],
        evidence_dir / f"power-{cluster_name}-{mutation_id}-restore.log",
    )
    if restore_result["exit_code"] != 0:
        raise ContractError(
            f"power mutation did not restore green: {cluster_name}/{mutation_id}"
        )
    return {
        "id": mutation_id,
        "target": relative,
        "target_sha256": mutation["target_sha256"],
        "old_sha256": sha256_bytes(old),
        "new_sha256": sha256_bytes(new),
        "fail": fail_result,
        "restore": restore_result,
    }


def _dispatch_zero(dispatch: dict[str, Any]) -> None:
    tasks = dispatch.get("tasks")
    if not isinstance(tasks, list) or not tasks:
        raise ContractError("dispatch has no completed task matrix")
    for task in tasks:
        result_path = safe_relative(task.get("artifact_path"), "task artifact_path")
        result = require_object(read_json(Path(dispatch["round_dir"]) / result_path), "task artifact")
        if result.get("findings") != []:
            raise ContractError("qualification requires exactly zero findings")


def write_qualification(
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    state_path: Path | str,
    lock_dir: Path | str,
) -> dict[str, Any]:
    """Run central checks under a fresh exclusive lock and write schema v2 evidence."""
    root, round_dir = Path(root).resolve(), Path(round_dir).resolve()
    dispatch_path = round_dir / "_dispatch.json"
    anchor_path, reconciliation_path, state_path = map(Path, (anchor_path, reconciliation_path, state_path))
    expected_lock = (round_dir.parent / ".run-round.lock").resolve()
    if Path(lock_dir).resolve() != expected_lock:
        raise ContractError(
            f"finalize lock must use the detector namespace {expected_lock}"
        )
    with ExclusiveLock(expected_lock) as lock:
        state = require_object(read_json(state_path), "state")
        open_items = blocking_known_open(state)
        if open_items:
            raise ContractError(f"known_open blocks qualification ({len(open_items)} unresolved)")
        reconciliation = validate_reconciliation(reconciliation_path, root)
        anchor = validate_anchor(anchor_path)
        control = require_object(
            state.get("masterpiece_control"), "state.masterpiece_control"
        )
        active = require_object(
            control.get("active_anchor"), "state.masterpiece_control.active_anchor"
        )
        if (
            active.get("path") != str(anchor_path.resolve())
            or active.get("sha256") != sha256_file(anchor_path)
            or active.get("anchor_id") != anchor["anchor_id"]
            or active.get("question_fingerprint") != anchor["question_fingerprint"]
        ):
            raise ContractError("qualification anchor is not the exact active state anchor")
        comparison = compare_repeat(dispatch_path, anchor_path)
        dispatch = require_object(read_json(dispatch_path), "dispatch")
        if dispatch.get("round_dir") != str(round_dir):
            raise ContractError("dispatch round_dir is not this exact directory")
        qualification = require_object(dispatch.get("qualification"), "dispatch.qualification")
        if (
            qualification.get("eligible") is not True
            or qualification.get("preconditions_met") is not True
            or qualification.get("active_writers_declared") != 0
            or qualification.get("recovery") is not False
            or qualification.get("reasons") != []
        ):
            raise ContractError("dispatch was not qualification-eligible")
        detection_lock = require_object(
            qualification.get("exclusive_lock"), "dispatch qualification.exclusive_lock"
        )
        if detection_lock.get("path") != str(expected_lock):
            raise ContractError("detection and finalization did not use the same lock namespace")
        _dispatch_zero(dispatch)
        explicit_paths = anchor_source_paths(anchor)
        pre = require_clean_snapshot(root, explicit_paths=explicit_paths)
        source = require_object(dispatch.get("source"), "dispatch.source")
        if pre["fingerprint"] != source.get("pre_tree_fingerprint") or source.get("pre_tree_fingerprint") != source.get("post_tree_fingerprint"):
            raise ContractError("current clean source is not the detection source")
        evidence_dir = round_dir / "_qualification-evidence"
        if evidence_dir.exists():
            shutil.rmtree(evidence_dir)
        evidence_dir.mkdir()
        central_results = []
        for command in anchor["verification"]["central"]:
            result = _run_bound_command(root, command["argv"], evidence_dir / f"central-{command['id']}.log")
            result["id"] = command["id"]
            central_results.append(result)
            if result["exit_code"] != 0:
                raise ContractError(f"central verification failed: {command['id']}")
        power_results = []
        for cluster in anchor["verification"]["power"]:
            mutations = []
            for mutation in cluster["mutations"]:
                mutations.append(
                    _run_power_mutation(
                        root, cluster["name"], mutation, evidence_dir
                    )
                )
            power_results.append({"name": cluster["name"], "mutations": mutations})
        artifacts = []
        for index, declaration in enumerate(anchor["verification"]["artifacts"]):
            relative = safe_relative(declaration["path"], f"artifact {index}")
            path = root / relative
            if not path.is_file() or path.stat().st_size == 0:
                raise ContractError(f"required verification artifact is missing/empty: {relative}")
            artifacts.append({"path": relative, "sha256": sha256_file(path), "bytes": path.stat().st_size})
        post = require_clean_snapshot(root, explicit_paths=explicit_paths)
        if pre != post:
            raise ContractError("source moved during central qualification")
        receipt = {
            "schema_version": QUALIFICATION_VERSION,
            "outcome": "QUALIFIED",
            "round": dispatch.get("round"),
            "round_dir": str(round_dir),
            "mode": "repeat_sweep",
            "source": {
                "head": pre["head"],
                "pre_fingerprint": pre["fingerprint"],
                "post_fingerprint": post["fingerprint"],
                "clean_pre": True,
                "clean_post": True,
            },
            "dispatch": {
                "sha256": sha256_file(dispatch_path),
                "matrix_fingerprint": dispatch.get("matrix_fingerprint"),
                "detection_lock": qualification.get("exclusive_lock"),
            },
            "anchor": {
                "path": str(anchor_path.resolve()),
                "sha256": sha256_file(anchor_path),
                **comparison,
            },
            "reconciliation": {
                "path": str(reconciliation_path.resolve()),
                "sha256": sha256_file(reconciliation_path),
                "receipts_fingerprint": reconciliation.get("receipts_fingerprint"),
            },
            "finalization_lock": lock,
            "central": central_results,
            "power": power_results,
            "artifacts": artifacts,
            "verification_plan_sha256": sha256_value(anchor["verification"]),
            "confirmed_findings": 0,
        }
        atomic_json(round_dir / "_qualification.json", receipt)
        return receipt


def validate_qualification_receipt(
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    state_path: Path | str,
) -> dict[str, Any]:
    root, round_dir = Path(root).resolve(), Path(round_dir).resolve()
    receipt_path = round_dir / "_qualification.json"
    receipt = require_object(read_json(receipt_path), "qualification")
    if receipt.get("schema_version") != QUALIFICATION_VERSION or receipt.get("outcome") != "QUALIFIED":
        raise ContractError("qualification is not a schema-v2 QUALIFIED receipt")
    dispatch_path = round_dir / "_dispatch.json"
    dispatch = require_object(read_json(dispatch_path), "dispatch")
    anchor = validate_anchor(anchor_path)
    reconciliation = validate_reconciliation(reconciliation_path, root)
    state = require_object(read_json(state_path), "state")
    if blocking_known_open(state):
        raise ContractError("known_open became unresolved after qualification")
    comparison = compare_repeat(dispatch_path, anchor_path)
    if receipt.get("round") != dispatch.get("round") or receipt.get("round_dir") != str(round_dir):
        raise ContractError("qualification round identity is wrong")
    current = require_clean_snapshot(
        root, explicit_paths=anchor_source_paths(anchor)
    )
    source = receipt.get("source")
    expected_source = {
        "head": current["head"],
        "pre_fingerprint": current["fingerprint"],
        "post_fingerprint": current["fingerprint"],
        "clean_pre": True,
        "clean_post": True,
    }
    if source != expected_source:
        raise ContractError("qualification source binding is stale")
    dispatch_binding = require_object(receipt.get("dispatch"), "qualification.dispatch")
    if (
        dispatch_binding.get("sha256") != sha256_file(dispatch_path)
        or dispatch_binding.get("matrix_fingerprint") != dispatch.get("matrix_fingerprint")
        or dispatch_binding.get("detection_lock") != dispatch.get("qualification", {}).get("exclusive_lock")
    ):
        raise ContractError("qualification dispatch/matrix/lock binding is stale")
    anchor_binding = require_object(receipt.get("anchor"), "qualification.anchor")
    if (
        anchor_binding.get("path") != str(Path(anchor_path).resolve())
        or anchor_binding.get("sha256") != sha256_file(anchor_path)
        or anchor_binding.get("anchor_id") != anchor["anchor_id"]
        or anchor_binding.get("question_fingerprint") != comparison["question_fingerprint"]
    ):
        raise ContractError("qualification anchor binding is stale")
    reconciliation_binding = require_object(receipt.get("reconciliation"), "qualification.reconciliation")
    if (
        reconciliation_binding.get("path") != str(Path(reconciliation_path).resolve())
        or reconciliation_binding.get("sha256") != sha256_file(reconciliation_path)
        or reconciliation_binding.get("receipts_fingerprint") != reconciliation.get("receipts_fingerprint")
    ):
        raise ContractError("qualification R122 reconciliation binding is stale")
    lock = require_object(receipt.get("finalization_lock"), "qualification.finalization_lock")
    if lock.get("acquired_exclusively") is not True or not lock.get("owner") or not lock.get("token") or not lock.get("path"):
        raise ContractError("qualification lacks finalization lock identity")
    if receipt.get("verification_plan_sha256") != sha256_value(anchor["verification"]):
        raise ContractError("qualification verification plan binding is stale")
    central = receipt.get("central")
    if not isinstance(central, list) or len(central) != len(anchor["verification"]["central"]):
        raise ContractError("qualification central result inventory is incomplete")
    evidence_root = round_dir / "_qualification-evidence"
    for declared, result in zip(anchor["verification"]["central"], central):
        if result.get("id") != declared["id"] or result.get("argv") != declared["argv"] or result.get("argv_sha256") != sha256_value(declared["argv"]) or result.get("exit_code") != 0:
            raise ContractError(f"central result is not bound/passing: {declared['id']}")
        bound_file(evidence_root, result.get("log"), f"central {declared['id']} log", require_nonempty=True)
    power = receipt.get("power")
    if not isinstance(power, list) or len(power) != len(anchor["verification"]["power"]):
        raise ContractError("qualification power result inventory is incomplete")
    for declared_cluster, result_cluster in zip(anchor["verification"]["power"], power):
        if result_cluster.get("name") != declared_cluster["name"]:
            raise ContractError("qualification power cluster identity changed")
        results = result_cluster.get("mutations")
        if not isinstance(results, list) or len(results) != len(declared_cluster["mutations"]):
            raise ContractError("qualification power mutation inventory is incomplete")
        for declared, result in zip(declared_cluster["mutations"], results):
            if (
                result.get("id") != declared["id"]
                or result.get("target") != declared["target"]
                or result.get("target_sha256") != declared["target_sha256"]
                or result.get("old_sha256") != sha256_bytes(declared["old"].encode())
                or result.get("new_sha256") != sha256_bytes(declared["new"].encode())
            ):
                raise ContractError(f"power mutation did not prove failure: {declared_cluster['name']}/{declared['id']}")
            fail = require_object(result.get("fail"), "power fail result")
            restore = require_object(result.get("restore"), "power restore result")
            if (
                fail.get("argv") != declared["argv"]
                or fail.get("argv_sha256") != sha256_value(declared["argv"])
                or fail.get("exit_code") == 0
                or restore.get("argv") != declared["argv"]
                or restore.get("argv_sha256") != sha256_value(declared["argv"])
                or restore.get("exit_code") != 0
            ):
                raise ContractError(f"power mutation did not fail then restore: {declared_cluster['name']}/{declared['id']}")
            bound_file(evidence_root, fail.get("log"), "power fail log", require_nonempty=True)
            bound_file(evidence_root, restore.get("log"), "power restore log", require_nonempty=True)
    actual_artifacts = []
    for declaration in anchor["verification"]["artifacts"]:
        relative = declaration["path"]
        path = root / relative
        if not path.is_file() or path.stat().st_size == 0:
            raise ContractError(f"required verification artifact is missing/empty: {relative}")
        actual_artifacts.append({"path": relative, "sha256": sha256_file(path), "bytes": path.stat().st_size})
    if receipt.get("artifacts") != actual_artifacts or receipt.get("confirmed_findings") != 0:
        raise ContractError("qualification artifact/zero binding is stale")
    _dispatch_zero(dispatch)
    return receipt


def activate_anchor(
    state_path: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    root: Path | str,
) -> dict[str, Any]:
    state_path, anchor_path = Path(state_path), Path(anchor_path)
    state = require_object(read_json(state_path), "state")
    if blocking_known_open(state):
        raise ContractError("known_open blocks anchor activation")
    validate_reconciliation(reconciliation_path, root)
    anchor = validate_anchor(anchor_path)
    snapshot = require_clean_snapshot(
        root, explicit_paths=anchor_source_paths(anchor)
    )
    source_digests = {
        item["path"]: item["sha256"] for item in snapshot["manifest"]
    }
    if (
        audit_input_fingerprint(source_digests)
        != anchor["origin"]["audit_input_fingerprint"]
    ):
        raise ContractError("active anchor differs from the current audit inputs")
    round_number = state.get("round")
    if isinstance(round_number, bool) or not isinstance(round_number, int):
        raise ContractError("state.round must be an integer")
    control = state.setdefault("masterpiece_control", {})
    if control.get("qualified_repeats"):
        raise ContractError("cannot replace an anchor after repeat qualification started")
    control["active_anchor"] = {
        "path": str(anchor_path.resolve()),
        "sha256": sha256_file(anchor_path),
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": anchor["question_fingerprint"],
        "first_repeat_round": round_number,
    }
    control["r122_reconciliation"] = {
        "path": str(Path(reconciliation_path).resolve()),
        "sha256": sha256_file(reconciliation_path),
    }
    control["qualified_repeats"] = []
    state["consecutive_zero_rounds"] = 0
    state["next_round_plan"] = {
        "round": round_number,
        "mode": "repeat_sweep",
        "anchor_path": str(anchor_path.resolve()),
        "anchor_id": anchor["anchor_id"],
        "question_fingerprint": anchor["question_fingerprint"],
        "status": "READY",
    }
    atomic_json(state_path, state)
    return state


def advance_round(
    state_path: Path | str,
    root: Path | str,
    round_dir: Path | str,
    anchor_path: Path | str,
    reconciliation_path: Path | str,
    lock_dir: Path | str,
) -> dict[str, Any]:
    """Validate, append one exact repeat, and atomically publish the next plan."""
    state_path, round_dir, anchor_path = Path(state_path), Path(round_dir), Path(anchor_path)
    expected_lock = (round_dir.resolve().parent / ".run-round.lock").resolve()
    if Path(lock_dir).resolve() != expected_lock:
        raise ContractError(f"round advancement must use the finalize lock {expected_lock}")
    with ExclusiveLock(expected_lock):
        state = require_object(read_json(state_path), "state")
        if blocking_known_open(state):
            raise ContractError("known_open blocks round advancement")
        receipt = validate_qualification_receipt(
            root, round_dir, anchor_path, reconciliation_path, state_path
        )
        anchor = validate_anchor(anchor_path)
        control = require_object(state.get("masterpiece_control"), "state.masterpiece_control")
        active = require_object(control.get("active_anchor"), "state.masterpiece_control.active_anchor")
        if (
            active.get("anchor_id") != anchor["anchor_id"]
            or active.get("question_fingerprint") != anchor["question_fingerprint"]
            or active.get("sha256") != sha256_file(anchor_path)
        ):
            raise ContractError("state active anchor differs from qualification anchor")
        current_round = state.get("round")
        if receipt.get("round") != current_round:
            raise ContractError("qualification round does not equal state.round")
        repeats = control.get("qualified_repeats")
        if not isinstance(repeats, list):
            raise ContractError("qualified_repeats must be an array")
        first_round = active.get("first_repeat_round")
        if isinstance(first_round, bool) or not isinstance(first_round, int):
            raise ContractError("active anchor lacks its first repeat round")
        if len(repeats) >= 2:
            raise ContractError("the active anchor already has two qualified repeats")
        expected_previous = list(range(first_round, current_round))
        if len(repeats) != len(expected_previous):
            raise ContractError("qualified repeat history length is not derived from the anchor")
        for expected_round, previous in zip(expected_previous, repeats):
            previous = require_object(previous, "qualified repeat history entry")
            previous_round_dir = Path(
                require_nonempty_string(previous.get("round_dir"), "qualified repeat round_dir")
            )
            previous_receipt = previous_round_dir / "_qualification.json"
            if (
                previous.get("round") != expected_round
                or previous.get("question_fingerprint") != anchor["question_fingerprint"]
                or not previous_receipt.is_file()
                or previous.get("qualification_sha256") != sha256_file(previous_receipt)
            ):
                raise ContractError("qualified repeat history is missing, nonconsecutive, or stale")
        if any(item.get("round") == current_round for item in repeats if isinstance(item, dict)):
            raise ContractError("this repeat round was already recorded")
        if repeats and repeats[-1].get("round") != current_round - 1:
            raise ContractError("qualified repeat rounds are not consecutive")
        if repeats and repeats[-1].get("question_fingerprint") != anchor["question_fingerprint"]:
            raise ContractError("qualified repeats do not share the exact frozen question")
        repeats.append(
            {
                "round": current_round,
                "round_dir": str(round_dir.resolve()),
                "question_fingerprint": anchor["question_fingerprint"],
                "matrix_fingerprint": receipt["dispatch"]["matrix_fingerprint"],
                "source_fingerprint": receipt["source"]["pre_fingerprint"],
                "qualification_sha256": sha256_file(round_dir / "_qualification.json"),
            }
        )
        state["consecutive_zero_rounds"] = len(repeats)
        state["round"] = current_round + 1
        state["next_round_plan"] = {
            "round": current_round + 1,
            "mode": "repeat_sweep",
            "anchor_path": str(anchor_path.resolve()),
            "anchor_id": anchor["anchor_id"],
            "question_fingerprint": anchor["question_fingerprint"],
            "status": "COMPLETE" if len(repeats) >= 2 else "READY",
        }
        atomic_json(state_path, state)
        return state


def _print_result(value: Any) -> None:
    print(json.dumps(value, sort_keys=True, indent=2))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    importer = commands.add_parser(
        "import-lanes",
        help="content-address archived L00..L50 candidates into non-terminal drafts",
    )
    importer.add_argument("--inputs", required=True)
    importer.add_argument("--drafts", required=True)
    importer.add_argument("--round", type=int, default=122)

    fleet_importer = commands.add_parser(
        "import-fleet",
        help="content-address only terminal findings from the archived R122 directory fleet",
    )
    fleet_importer.add_argument("--outputs", required=True)
    fleet_importer.add_argument("--output", required=True)
    fleet_importer.add_argument("--round", type=int, default=122)

    lane = commands.add_parser("validate-lane", help="validate one content-bound lane receipt")
    lane.add_argument("--input", required=True)
    lane.add_argument("--receipt", required=True)
    lane.add_argument("--root", required=True)
    lane.add_argument("--round", type=int, default=122)

    fleet = commands.add_parser(
        "validate-fleet", help="validate the exact 66-item supplemental fleet receipt"
    )
    fleet.add_argument("--input", required=True)
    fleet.add_argument("--receipt", required=True)
    fleet.add_argument("--root", required=True)
    fleet.add_argument("--round", type=int, default=122)

    reducer = commands.add_parser(
        "reduce-lanes",
        help="atomically reduce L00..L50 plus all 66 terminal fleet candidates",
    )
    reducer.add_argument("--inputs", required=True)
    reducer.add_argument("--receipts", required=True)
    reducer.add_argument("--supplemental-input", required=True)
    reducer.add_argument("--supplemental-receipt", required=True)
    reducer.add_argument("--root", required=True)
    reducer.add_argument("--output", required=True)
    reducer.add_argument("--round", type=int, default=122)

    partition = commands.add_parser(
        "create-partition",
        help="expand every manifest angle into a clean-source <=40-file matrix",
    )
    for name in (
        "root",
        "reachable",
        "angles-manifest",
        "self-review-ref",
        "prompt",
        "output",
    ):
        partition.add_argument(f"--{name}", required=True)

    check_partition = commands.add_parser("validate-partition")
    check_partition.add_argument("--plan", required=True)
    check_partition.add_argument("--root", required=True)

    ledger = commands.add_parser("bootstrap-ledger", help="write a v2 ledger from an exact <=40-file partition")
    ledger.add_argument("--dispatch", required=True)
    ledger.add_argument("--reachable", required=True)
    ledger.add_argument("--output", required=True)
    ledger.add_argument("--round-dir")

    anchor = commands.add_parser("freeze-anchor", help="freeze a round-independent prompt/task/verification anchor")
    anchor.add_argument("--dispatch", required=True)
    anchor.add_argument("--reachable", required=True)
    anchor.add_argument("--prompt", required=True)
    anchor.add_argument("--verification-plan", required=True)
    anchor.add_argument("--output", required=True)
    anchor.add_argument("--round-dir")

    check_anchor = commands.add_parser("validate-anchor")
    check_anchor.add_argument("anchor")

    compare = commands.add_parser("compare-repeat")
    compare.add_argument("--dispatch", required=True)
    compare.add_argument("--anchor", required=True)

    qualify = commands.add_parser("qualify", help="run central verification under an exclusive finalize lock")
    for name in ("root", "round-dir", "anchor", "reconciliation", "state", "lock-dir"):
        qualify.add_argument(f"--{name}", required=True)

    check = commands.add_parser("validate-qualification")
    for name in ("root", "round-dir", "anchor", "reconciliation", "state"):
        check.add_argument(f"--{name}", required=True)

    activate = commands.add_parser("activate-anchor")
    for name in ("state", "anchor", "reconciliation", "root"):
        activate.add_argument(f"--{name}", required=True)

    advance = commands.add_parser("advance-round")
    for name in ("state", "root", "round-dir", "anchor", "reconciliation", "lock-dir"):
        advance.add_argument(f"--{name}", required=True)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "import-lanes":
            result = import_lane_drafts(args.inputs, args.drafts, round_number=args.round)
        elif args.command == "import-fleet":
            result = import_fleet_candidates(
                args.outputs, args.output, round_number=args.round
            )
        elif args.command == "validate-lane":
            result = validate_lane_receipt(args.input, args.receipt, args.root, expected_round=args.round)
        elif args.command == "validate-fleet":
            result = validate_fleet_receipt(
                args.input, args.receipt, args.root, expected_round=args.round
            )
        elif args.command == "reduce-lanes":
            result = reduce_lanes(
                args.inputs,
                args.receipts,
                args.supplemental_input,
                args.supplemental_receipt,
                args.root,
                args.output,
                round_number=args.round,
            )
        elif args.command == "create-partition":
            result = create_partition_plan(
                args.root,
                args.reachable,
                args.angles_manifest,
                args.self_review_ref,
                args.prompt,
                args.output,
            )
        elif args.command == "validate-partition":
            result = validate_partition_plan(args.plan, args.root)
        elif args.command == "bootstrap-ledger":
            result = bootstrap_ledger(args.dispatch, args.reachable, args.output, round_dir=args.round_dir)
        elif args.command == "freeze-anchor":
            result = freeze_anchor(
                args.dispatch,
                args.reachable,
                args.prompt,
                args.verification_plan,
                args.output,
                round_dir=args.round_dir,
            )
        elif args.command == "validate-anchor":
            result = validate_anchor(args.anchor)
        elif args.command == "compare-repeat":
            result = compare_repeat(args.dispatch, args.anchor)
        elif args.command == "qualify":
            result = write_qualification(
                args.root,
                args.round_dir,
                args.anchor,
                args.reconciliation,
                args.state,
                args.lock_dir,
            )
        elif args.command == "validate-qualification":
            result = validate_qualification_receipt(
                args.root, args.round_dir, args.anchor, args.reconciliation, args.state
            )
        elif args.command == "activate-anchor":
            result = activate_anchor(args.state, args.anchor, args.reconciliation, args.root)
        elif args.command == "advance-round":
            result = advance_round(
                args.state,
                args.root,
                args.round_dir,
                args.anchor,
                args.reconciliation,
                args.lock_dir,
            )
        else:  # pragma: no cover - argparse makes this unreachable
            raise ContractError(f"unsupported command {args.command}")
        _print_result(result)
        return 0
    except (ContractError, OSError, UnicodeError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
