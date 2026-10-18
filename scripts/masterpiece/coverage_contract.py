#!/usr/bin/env python3
"""Fail-closed contract for masterpiece exhaustive coverage sweeps."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import sys
from typing import Any


MANIFEST_NAME = "_coverage_manifest.json"
RESULT_RE = re.compile(r"cov_(\d+)\.json\Z")
REQUIRED_FINDING_FIELDS = {
    "title",
    "severity",
    "file",
    "trigger",
    "wrong_outcome",
    "evidence",
    "ruled_out",
    "fix_sketch",
}
SEVERITIES = {"critical", "high", "medium", "low"}


class CoverageContractError(RuntimeError):
    """Raised when a sweep cannot prove exact, complete coverage."""


def _json_file(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except OSError as exc:
        raise CoverageContractError(f"cannot read {path}: {exc}") from exc
    except json.JSONDecodeError as exc:
        raise CoverageContractError(
            f"{path} is not strict JSON: line {exc.lineno}, column {exc.colno}"
        ) from exc


def load_plan(path: Path) -> list[dict[str, Any]]:
    value = _json_file(path)
    if not isinstance(value, list) or not value:
        raise CoverageContractError(f"{path} must contain a non-empty chunk array")

    chunks: list[dict[str, Any]] = []
    ids: set[int] = set()
    planned_files: set[str] = set()
    for index, raw in enumerate(value):
        if not isinstance(raw, dict):
            raise CoverageContractError(f"plan entry {index} is not an object")
        chunk_id = raw.get("id")
        files = raw.get("files")
        if not isinstance(chunk_id, int) or chunk_id <= 0 or chunk_id in ids:
            raise CoverageContractError(f"plan entry {index} has an invalid/duplicate id")
        if not isinstance(files, list) or not files or not all(
            isinstance(item, str)
            and item
            and not Path(item).is_absolute()
            and ".." not in Path(item).parts
            for item in files
        ):
            raise CoverageContractError(f"chunk {chunk_id} has an invalid file list")
        if len(files) != len(set(files)):
            raise CoverageContractError(f"chunk {chunk_id} repeats a file")
        overlap = planned_files.intersection(files)
        if overlap:
            raise CoverageContractError(
                f"files occur in multiple chunks: {', '.join(sorted(overlap)[:4])}"
            )
        ids.add(chunk_id)
        planned_files.update(files)
        chunks.append(raw)
    return chunks


def plan_by_id(chunks: list[dict[str, Any]]) -> dict[int, dict[str, Any]]:
    return {chunk["id"]: chunk for chunk in chunks}


def source_digest(repo_root: Path, chunks: list[dict[str, Any]]) -> tuple[str, int]:
    digest = hashlib.sha256()
    files = [item for chunk in chunks for item in chunk["files"]]
    for relative in files:
        path = repo_root / relative
        try:
            content = path.read_bytes()
        except OSError as exc:
            raise CoverageContractError(f"cannot hash planned source {relative}: {exc}") from exc
        encoded = relative.encode("utf-8")
        digest.update(len(encoded).to_bytes(8, "big"))
        digest.update(encoded)
        digest.update(len(content).to_bytes(8, "big"))
        digest.update(content)
    return digest.hexdigest(), len(files)


def plan_digest(plan_path: Path) -> str:
    try:
        return hashlib.sha256(plan_path.read_bytes()).hexdigest()
    except OSError as exc:
        raise CoverageContractError(f"cannot hash plan {plan_path}: {exc}") from exc


def expected_manifest(
    repo_root: Path, plan_path: Path, chunks: list[dict[str, Any]]
) -> dict[str, Any]:
    digest, file_count = source_digest(repo_root, chunks)
    return {
        "schema": 1,
        "plan_sha256": plan_digest(plan_path),
        "source_sha256": digest,
        "chunk_count": len(chunks),
        "file_count": file_count,
    }


def initialize_manifest(repo_root: Path, plan_path: Path, input_dir: Path) -> None:
    chunks = load_plan(plan_path)
    input_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = input_dir / MANIFEST_NAME
    if manifest_path.exists():
        validate_manifest(repo_root, plan_path, input_dir, chunks)
        return
    existing = sorted(input_dir.glob("cov_*.json"))
    if existing:
        raise CoverageContractError(
            "cannot attest existing results retroactively: remove or move them before "
            "initializing a coverage manifest"
        )
    value = expected_manifest(repo_root, plan_path, chunks)
    temporary = manifest_path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    temporary.replace(manifest_path)


def validate_manifest(
    repo_root: Path,
    plan_path: Path,
    input_dir: Path,
    chunks: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    planned = chunks if chunks is not None else load_plan(plan_path)
    manifest_path = input_dir / MANIFEST_NAME
    actual = _json_file(manifest_path)
    expected = expected_manifest(repo_root, plan_path, planned)
    if actual != expected:
        raise CoverageContractError(
            f"{manifest_path} does not match the current plan and source bytes"
        )
    return actual


def validate_result(path: Path, chunk: dict[str, Any]) -> dict[str, Any]:
    payload = _json_file(path)
    if not isinstance(payload, dict):
        raise CoverageContractError(f"{path} must contain one JSON object")
    if not isinstance(payload.get("angle"), str) or not payload["angle"].strip():
        raise CoverageContractError(f"{path} is missing a non-empty angle")
    examined = payload.get("examined")
    if not isinstance(examined, list) or not all(isinstance(item, str) for item in examined):
        raise CoverageContractError(f"{path} is missing its examined file array")
    if len(examined) != len(set(examined)):
        raise CoverageContractError(f"{path} repeats an examined file")
    missing = sorted(set(chunk["files"]) - set(examined))
    if missing:
        raise CoverageContractError(
            f"{path} omitted {len(missing)} planned files: {', '.join(missing[:4])}"
        )
    findings = payload.get("findings")
    if not isinstance(findings, list):
        raise CoverageContractError(f"{path} is missing its findings array")
    for index, finding in enumerate(findings):
        if not isinstance(finding, dict):
            raise CoverageContractError(f"{path} finding {index} is not an object")
        missing_fields = REQUIRED_FINDING_FIELDS - finding.keys()
        if missing_fields:
            raise CoverageContractError(
                f"{path} finding {index} lacks: {', '.join(sorted(missing_fields))}"
            )
        if str(finding.get("severity", "")).lower() not in SEVERITIES:
            raise CoverageContractError(f"{path} finding {index} has invalid severity")
    return payload


def validate_sweep(
    repo_root: Path,
    plan_path: Path,
    input_dir: Path,
    chunk_id: int | None = None,
) -> list[Path]:
    chunks = load_plan(plan_path)
    validate_manifest(repo_root, plan_path, input_dir, chunks)
    indexed = plan_by_id(chunks)
    if chunk_id is not None:
        if chunk_id not in indexed:
            raise CoverageContractError(f"chunk {chunk_id} is absent from the plan")
        path = input_dir / f"cov_{chunk_id}.json"
        validate_result(path, indexed[chunk_id])
        return [path]

    expected_ids = set(indexed)
    discovered: dict[int, Path] = {}
    unexpected_names: list[str] = []
    try:
        candidates = list(input_dir.glob("cov_*.json"))
    except OSError as exc:
        raise CoverageContractError(f"cannot enumerate {input_dir}: {exc}") from exc
    for path in candidates:
        match = RESULT_RE.fullmatch(path.name)
        if not match:
            unexpected_names.append(path.name)
            continue
        result_id = int(match.group(1))
        if result_id in discovered:
            unexpected_names.append(path.name)
        discovered[result_id] = path
    missing_ids = sorted(expected_ids - discovered.keys())
    extra_ids = sorted(discovered.keys() - expected_ids)
    if missing_ids or extra_ids or unexpected_names:
        parts = []
        if missing_ids:
            parts.append(f"missing chunks {missing_ids[:12]}")
        if extra_ids:
            parts.append(f"unexpected chunks {extra_ids[:12]}")
        if unexpected_names:
            parts.append(f"invalid result names {unexpected_names[:4]}")
        raise CoverageContractError("; ".join(parts))
    paths = [discovered[chunk["id"]] for chunk in chunks]
    for chunk, path in zip(chunks, paths):
        validate_result(path, chunk)
    return paths


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("init", "validate"))
    parser.add_argument("--repo-root", required=True, type=Path)
    parser.add_argument("--plan", required=True, type=Path)
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--chunk", type=int)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(sys.argv[1:] if argv is None else argv)
    try:
        if args.command == "init":
            if args.chunk is not None:
                raise CoverageContractError("--chunk is valid only with validate")
            initialize_manifest(args.repo_root.resolve(), args.plan.resolve(), args.input_dir)
            print("coverage manifest: PASS")
        else:
            paths = validate_sweep(
                args.repo_root.resolve(), args.plan.resolve(), args.input_dir, args.chunk
            )
            print(f"coverage contract: PASS ({len(paths)} chunk result(s))")
    except CoverageContractError as exc:
        print(f"coverage contract: FAIL: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
