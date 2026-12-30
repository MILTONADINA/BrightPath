#!/usr/bin/env python3
"""Merge a completed audit round into the current fix campaign.

The campaign is a snapshot: the external coverage directory can keep receiving
late results after a campaign is generated.  Use the written triage artifact as
the stable base, add the requested round, then delegate normalization, packing,
reporting, and self-testing back to ``triage.py``.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import re
import sys
from typing import Any, Iterable

# Keep a campaign regeneration from dirtying the repository with an untracked
# bytecode cache beside the imported triage module.
sys.dont_write_bytecode = True
import triage as campaign_triage


DEFAULT_ROUND_DIR = Path(
    "/Users/milton/.claude/projects/-Users-milton-Projects-BrightPath/r104"
)
ROUND_FILE_PATTERN = "c*.json"


def natural_round_key(path: Path) -> tuple[int, str]:
    match = re.fullmatch(r"c(\d+)\.json", path.name)
    return (int(match.group(1)) if match else sys.maxsize, path.name)


def round_source_name(path: Path) -> str:
    return f"{path.parent.name}/{path.name}"


def flattened_records(record: dict[str, Any]) -> Iterable[dict[str, Any]]:
    """Yield a canonical record and every raw record collapsed into it."""
    yield record
    for merged in record.get("merged_from", []):
        if isinstance(merged, dict):
            yield from flattened_records(merged)


def load_campaign_snapshot() -> dict[str, Any]:
    path = campaign_triage.OUTPUT_DIR / "triage.json"
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise campaign_triage.CampaignError(
            f"cannot load campaign snapshot {path}: {exc}"
        ) from exc
    if not isinstance(value, dict):
        raise campaign_triage.CampaignError(
            f"campaign snapshot {path} is not a JSON object"
        )
    return value


def merged_loader(round_dir: Path):
    """Return a ``triage.load_sweep`` replacement for one stable merge."""

    def load() -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
        snapshot = load_campaign_snapshot()
        try:
            summary = dict(snapshot["summary"])
            skipped_files = list(snapshot["skipped_files"])
            skipped_findings = list(snapshot["skipped_findings"])
            campaign_records = [
                raw
                for section in ("findings", "dead_code")
                for record in snapshot[section]
                for raw in flattened_records(record)
            ]
        except (KeyError, TypeError) as exc:
            raise campaign_triage.CampaignError(
                f"campaign snapshot has an invalid schema: {exc}"
            ) from exc

        expected_valid = (
            summary.get("findings_in", 0)
            - summary.get("invalid_findings_skipped", 0)
        )
        if len(campaign_records) != expected_valid:
            raise campaign_triage.CampaignError(
                "campaign snapshot cannot be losslessly reconstructed: "
                f"found {len(campaign_records)} valid records, expected "
                f"{expected_valid}"
            )

        round_files = sorted(round_dir.glob(ROUND_FILE_PATTERN), key=natural_round_key)
        if not round_files:
            raise campaign_triage.CampaignError(
                f"no {ROUND_FILE_PATTERN!r} findings files found in {round_dir}"
            )

        expected_round_sources = {round_source_name(path) for path in round_files}
        existing_sources = {
            campaign_triage.normalized_text(record.get("source_file")).strip()
            for record in campaign_records
        }
        present_round_sources = expected_round_sources & existing_sources
        if present_round_sources and present_round_sources != expected_round_sources:
            missing = sorted(expected_round_sources - present_round_sources)
            raise campaign_triage.CampaignError(
                "campaign contains only part of this round; refusing an ambiguous "
                f"merge (missing {', '.join(missing)})"
            )
        already_merged = present_round_sources == expected_round_sources

        normalized: list[dict[str, Any]] = []
        order = 0
        for raw in campaign_records:
            order += 1
            try:
                normalized.append(
                    campaign_triage.normalize_finding(
                        raw,
                        campaign_triage.normalized_text(raw.get("source_file")),
                        campaign_triage.normalized_text(raw.get("angle")),
                        order,
                    )
                )
            except (TypeError, ValueError) as exc:
                raise campaign_triage.CampaignError(
                    f"campaign record {order} no longer normalizes: {exc}"
                ) from exc

        if not already_merged:
            summary["input_files"] += len(round_files)
            for source_path in round_files:
                source_name = round_source_name(source_path)
                try:
                    text = source_path.read_text(encoding="utf-8", errors="replace")
                except OSError as exc:
                    skipped_files.append({"file": source_name, "reason": str(exc)})
                    continue
                payload, error = campaign_triage.extract_json_object(text)
                if payload is None:
                    skipped_files.append(
                        {
                            "file": source_name,
                            "reason": error or "invalid JSON",
                        }
                    )
                    continue
                summary["parsed_files"] += 1
                angle = campaign_triage.normalized_text(payload.get("angle")).strip()
                raw_findings = payload["findings"]
                summary["findings_in"] += len(raw_findings)
                for finding_index, raw in enumerate(raw_findings):
                    order += 1
                    if not isinstance(raw, dict):
                        skipped_findings.append(
                            {
                                "file": source_name,
                                "index": finding_index,
                                "reason": "finding is not a JSON object",
                            }
                        )
                        continue
                    try:
                        normalized.append(
                            campaign_triage.normalize_finding(
                                raw, source_name, angle, order
                            )
                        )
                    except (TypeError, ValueError) as exc:
                        skipped_findings.append(
                            {
                                "file": source_name,
                                "index": finding_index,
                                "reason": str(exc),
                            }
                        )

        active_raw = [record for record in normalized if not record["_dead"]]
        dead_raw = [record for record in normalized if record["_dead"]]
        active_collapsed, active_merged = campaign_triage.deduplicate(active_raw)
        dead_collapsed, dead_merged = campaign_triage.deduplicate(dead_raw)
        findings = campaign_triage.finalize_records(active_collapsed, "F")
        dead_code = campaign_triage.finalize_records(dead_collapsed, "D")

        summary.update(
            {
                "skipped_files": len(skipped_files),
                "invalid_findings_skipped": len(skipped_findings),
                "duplicates_merged": active_merged + dead_merged,
                "dispatchable_findings": len(findings),
                "dead_code": len(dead_code),
            }
        )
        triage_document = {
            "summary": summary,
            "skipped_files": skipped_files,
            "skipped_findings": skipped_findings,
            "findings": findings,
            "dead_code": dead_code,
        }
        state = "already present" if already_merged else "added"
        print(
            f"MERGE round={round_dir.name} files={len(round_files)} state={state}"
        )
        return triage_document, findings, dead_code

    return load


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Merge one audit round into the current fix campaign snapshot."
    )
    parser.add_argument(
        "--round-dir",
        type=Path,
        default=DEFAULT_ROUND_DIR,
        help=f"round findings directory (default: {DEFAULT_ROUND_DIR})",
    )
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="run triage.py's campaign invariant self-test after regeneration",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    campaign_triage.load_sweep = merged_loader(args.round_dir.resolve())
    triage_args = ["--self-test"] if args.self_test else []
    return campaign_triage.main(triage_args)


if __name__ == "__main__":
    raise SystemExit(main())
