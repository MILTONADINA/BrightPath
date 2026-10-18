#!/usr/bin/env python3
"""Strict plan/result contract for the resumable fix-wave dispatcher."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any


RESULT_KEYS = {"schema_version", "wave", "complete", "fixed", "refuted"}
FIXED_KEYS = {"id", "title", "commit", "mutation_under", "mutation_over"}
REFUTED_KEYS = {"id", "title", "disproving_line"}


class ContractError(ValueError):
    """Raised when a plan or result cannot be trusted as complete."""


def read_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ContractError(f"cannot load JSON {path}: {exc}") from exc


def validate_plan(path: Path) -> list[dict[str, Any]]:
    document = read_json(path)
    if not isinstance(document, dict) or "waves" not in document:
        raise ContractError("wave plan must contain a waves property")
    waves = document["waves"]
    if not isinstance(waves, list) or not waves:
        raise ContractError("wave plan must contain a non-empty waves array")

    owners: dict[str, str] = {}
    seen_wave_ids: set[str] = set()
    seen_finding_ids: set[str] = set()
    for index, wave in enumerate(waves):
        if not isinstance(wave, dict):
            raise ContractError(f"wave at index {index} is not an object")
        raw_wave_id = wave.get("id")
        if isinstance(raw_wave_id, bool) or not isinstance(raw_wave_id, (str, int)):
            raise ContractError(f"wave at index {index} has an invalid id")
        wave_id = str(raw_wave_id)
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", wave_id):
            raise ContractError(f"wave at index {index} has unsafe id {wave_id!r}")
        if wave_id in seen_wave_ids:
            raise ContractError(f"duplicate wave id {wave_id}")
        seen_wave_ids.add(wave_id)

        findings = wave.get("findings")
        declared = wave.get("files")
        if not isinstance(findings, list) or not findings:
            raise ContractError(f"{wave_id} has no findings array")
        if not isinstance(declared, list) or any(
            not isinstance(item, str) or not item for item in declared
        ):
            raise ContractError(f"{wave_id} has an invalid declared files list")

        actual: set[str] = set()
        for finding_index, finding in enumerate(findings):
            if not isinstance(finding, dict):
                raise ContractError(f"{wave_id} finding {finding_index} is not an object")
            finding_id = finding.get("id")
            title = finding.get("title")
            source_path = finding.get("path")
            if not isinstance(finding_id, str) or not finding_id:
                raise ContractError(f"{wave_id} finding {finding_index} has no id")
            if finding_id in seen_finding_ids:
                raise ContractError(f"duplicate finding id {finding_id}")
            seen_finding_ids.add(finding_id)
            if not isinstance(title, str) or not title:
                raise ContractError(f"{wave_id} finding {finding_id} has no title")
            if not isinstance(source_path, str) or not source_path:
                raise ContractError(f"{wave_id} finding {finding_id} has no path")
            actual.add(source_path)

        if len(set(declared)) != len(declared):
            raise ContractError(f"{wave_id} declares a file more than once")
        declared_set = set(declared)
        if declared_set != actual:
            raise ContractError(
                f"{wave_id} declared/findings mismatch; "
                f"missing={sorted(actual - declared_set)}, "
                f"extra={sorted(declared_set - actual)}"
            )
        for source_file in sorted(actual):
            previous = owners.setdefault(source_file, wave_id)
            if previous != wave_id:
                raise ContractError(
                    f"FILE COLLISION: {source_file} is in {previous} and {wave_id}"
                )
    return waves


def wave_by_id(waves: list[dict[str, Any]], wave_id: str) -> dict[str, Any]:
    for wave in waves:
        if str(wave["id"]) == wave_id:
            return wave
    raise ContractError(f"unknown wave id {wave_id}")


def nonempty_string(value: Any, label: str) -> None:
    if not isinstance(value, str) or not value.strip():
        raise ContractError(f"{label} must be a non-empty string")


def validate_result(plan_path: Path, wave_id: str, result_path: Path) -> dict[str, Any]:
    wave = wave_by_id(validate_plan(plan_path), wave_id)
    result = read_json(result_path)
    if not isinstance(result, dict) or set(result) != RESULT_KEYS:
        raise ContractError(f"result must contain exactly {sorted(RESULT_KEYS)}")
    if result["schema_version"] != 1 or result["wave"] != wave_id:
        raise ContractError(f"result identity does not match wave {wave_id}")
    if result["complete"] is not True:
        raise ContractError(f"wave {wave_id} did not declare complete=true")
    if not isinstance(result["fixed"], list) or not isinstance(result["refuted"], list):
        raise ContractError("fixed and refuted must be arrays")

    expected = {finding["id"]: finding["title"] for finding in wave["findings"]}
    seen: set[str] = set()
    for bucket, keys, proof_fields in (
        (result["fixed"], FIXED_KEYS, ("commit", "mutation_under", "mutation_over")),
        (result["refuted"], REFUTED_KEYS, ("disproving_line",)),
    ):
        for index, entry in enumerate(bucket):
            if not isinstance(entry, dict) or set(entry) != keys:
                raise ContractError(f"result entry {index} must contain exactly {sorted(keys)}")
            finding_id = entry["id"]
            if finding_id not in expected:
                raise ContractError(f"result contains unknown finding id {finding_id!r}")
            if finding_id in seen:
                raise ContractError(f"result repeats finding id {finding_id}")
            seen.add(finding_id)
            if entry["title"] != expected[finding_id]:
                raise ContractError(f"result changed the title for finding {finding_id}")
            for field in proof_fields:
                nonempty_string(entry[field], f"{finding_id}.{field}")

    missing = sorted(set(expected) - seen)
    if missing:
        raise ContractError(f"wave {wave_id} omitted finding ids: {missing}")
    return result


def validate_all(plan_path: Path, output_dir: Path) -> None:
    for wave in validate_plan(plan_path):
        wave_id = str(wave["id"])
        validate_result(plan_path, wave_id, output_dir / f"wave_{wave_id}.json")


def main() -> int:
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest="command", required=True)
    plan_parser = subparsers.add_parser("plan-ids")
    plan_parser.add_argument("plan", type=Path)
    result_parser = subparsers.add_parser("validate-result")
    result_parser.add_argument("plan", type=Path)
    result_parser.add_argument("wave_id")
    result_parser.add_argument("result", type=Path)
    all_parser = subparsers.add_parser("validate-all")
    all_parser.add_argument("plan", type=Path)
    all_parser.add_argument("output_dir", type=Path)
    arguments = parser.parse_args()

    try:
        if arguments.command == "plan-ids":
            for wave in validate_plan(arguments.plan):
                print(wave["id"])
        elif arguments.command == "validate-result":
            validate_result(arguments.plan, arguments.wave_id, arguments.result)
        else:
            validate_all(arguments.plan, arguments.output_dir)
    except ContractError as exc:
        print(f"fix-wave contract: FAIL: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
