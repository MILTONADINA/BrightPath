#!/usr/bin/env python3
"""Turn a contract-verified coverage sweep into a dispatchable fix campaign."""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from difflib import SequenceMatcher
import json
from pathlib import Path
import re
import sys
from typing import Any, Iterable

from coverage_contract import (
    CoverageContractError,
    load_plan,
    validate_sweep,
)


SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[1]
DEFAULT_PLAN = SCRIPT_DIR / "coverage_chunks.json"
DEFAULT_OUTPUT_DIR = SCRIPT_DIR / "campaign"

CLASS_NAMES = (
    "silent-failure",
    "authz",
    "inert-control",
    "validation",
    "race",
    "truncation",
    "offline",
    "money",
    "i18n-a11y",
    "other",
)
SURFACES = ("portal", "flutter", "backend", "edge", "packages")
SEVERITIES = ("critical", "high", "medium", "low")
SEVERITY_WEIGHT = {"critical": 4, "high": 3, "medium": 2, "low": 1}
MAX_FINDINGS_PER_WAVE = 25
MAX_FILES_PER_WAVE = 30
DUPLICATE_THRESHOLD = 0.80

TEXT_FIELDS = (
    "title",
    "severity",
    "file",
    "trigger",
    "wrong_outcome",
    "evidence",
    "ruled_out",
    "fix_sketch",
)


def _compiled(*patterns: str) -> tuple[re.Pattern[str], ...]:
    return tuple(re.compile(pattern, re.IGNORECASE) for pattern in patterns)


# These rules intentionally use strong phrases.  A broad word such as "error"
# or "access" would confidently misroute too many findings.  Silent failure is
# treated as a modifier when a single, more specific class also matches; any
# other multi-class match is ambiguous and therefore becomes ``other``.
CLASS_RULES: dict[str, tuple[re.Pattern[str], ...]] = {
    "silent-failure": _compiled(
        r"\bsilent(?:ly)?\b",
        r"\bswallow(?:s|ed|ing)?\b",
        r"\breports? success\b",
        r"\b(?:record|acknowledg)(?:s|ed|ing)? as successful\b",
        r"\b(?:false|fabricated) (?:success|all-clear|empty|zero)\b",
        r"\bfabricat(?:e|es|ed|ing)\b",
        r"\bmasquerad(?:e|es|ed|ing) as\b",
        r"\b(?:render|return)(?:s|ed|ing)? as (?:a |an )?"
        r"(?:legitimate|genuine|successful|authoritative)\b",
        r"\b(?:error|failure|outage)s? (?:is |are )?"
        r"(?:ignored|hidden|discarded)\b",
    ),
    "authz": _compiled(
        r"\b(?:auth|authentication|authorization|authorisation|authenticated|"
        r"unauthorized|unauthorised)\b",
        r"\bcross[- ]tenant\b",
        r"\btenant (?:escape|isolation|switch)\b",
        r"\btenant[- ]wide\b",
        r"\brole(?:s| guard| precedence)?\b",
        r"\bpermissions?\b",
        r"\bprivilege(?:s|d)?\b",
        r"\baccess control\b",
        r"\bsessions?\b",
        r"\btokens?\b",
        r"\bmfa\b",
        r"\brls\b",
        r"\b403\b",
        r"\b(?:sign|log)[- ]?(?:in|out)\b",
        r"\bcredentials?\b",
    ),
    "inert-control": _compiled(
        r"\binert\b",
        r"\bno[- ]?op\b",
        r"\bnot enforced\b",
        r"\bnever enforced\b",
        r"\bhas no effect\b",
        r"\bdoes nothing\b",
        r"\bwired to nothing\b",
        r"\bunwired\b",
        r"\b(?:setting|toggle|control|preference|configuration|filter)s? "
        r"(?:is |are )?ignored\b",
        r"\bnever (?:applied|used|consulted)\b",
    ),
    "validation": _compiled(
        r"\bvalidat(?:e|es|ed|ing|ion)\b",
        r"\binvalid\b",
        r"\bunvalidated\b",
        r"\bmalformed\b",
        r"\bschema[- ]invalid\b",
        r"\bmissing required\b",
        r"\baccepts? impossible\b",
        r"\baccepts? invalid\b",
        r"\brejects? valid\b",
        r"\bout[- ]of[- ]range\b",
        r"\bsaniti[sz]",
    ),
    "race": _compiled(
        r"\brace(?:s|d)?\b",
        r"\bconcurr(?:ent|ency|ently)\b",
        r"\bnon[- ]atomic\b",
        r"\batomicity\b",
        r"\binterleav",
        r"\blost update\b",
        r"\bread[- ](?:then|before)[- ]write\b",
        r"\btoctou\b",
        r"\bidempoten",
        r"\bdouble[- ](?:create|spend|charge|submit|award|book)",
    ),
    "truncation": _compiled(
        r"\btruncat",
        r"\bpaginat",
        r"\bcapped\b",
        r"\bpage (?:one|1)\b",
        r"\b(?:first|newest|oldest) \d+\b",
        r"\bstops? (?:at|after) \d+\b",
        r"\blimit(?:ed)? to \d+\b",
        r"\bonly (?:the )?(?:first|newest|oldest)\b",
    ),
    "offline": _compiled(
        r"\boffline\b",
        r"\bconnectivity\b",
        r"\breconnect",
        r"\bsync queue\b",
        r"\bservice worker\b",
        r"\bindexeddb\b",
        r"\bbackground sync\b",
        r"\bnetwork (?:loss|drop|failure|error|outage)\b",
        r"\b3g\b",
    ),
    "money": _compiled(
        r"\bpayments?\b",
        r"\binvoices?\b",
        r"\bbilling\b",
        r"\bfees?\b",
        r"\bmoney\b",
        r"\bmonetary\b",
        r"\bcurrenc(?:y|ies)\b",
        r"\bamounts?\b",
        r"\brefunds?\b",
        r"\bcharges?\b",
        r"\bprices?\b",
        r"\bdecimal\b",
        r"\bm[- ]?pesa\b",
        r"\bairtel money\b",
        r"\bmtn\b",
        r"\bfinancial\b",
    ),
    "i18n-a11y": _compiled(
        r"\bi18n\b",
        r"\ba11y\b",
        r"\blocali[sz](?:e|es|ed|ing|ation)\b",
        r"\btranslations?\b",
        r"\blocales?\b",
        r"\blanguages?\b",
        r"\brtl\b",
        r"\bscreen reader\b",
        r"\baccessibil",
        r"\baria\b",
        r"\bkeyboard\b",
        r"\bfocus\b",
        r"\bcontrast\b",
        r"\btouch target\b",
        r"\bsemantic labels?\b",
    ),
}


class CampaignError(RuntimeError):
    """Raised when the real data cannot satisfy a hard campaign invariant."""


def natural_cov_key(path: Path) -> tuple[int, str]:
    match = re.search(r"cov_(\d+)", path.name)
    return (int(match.group(1)) if match else sys.maxsize, path.name)


def extract_json_object(text: str) -> tuple[dict[str, Any] | None, str | None]:
    """Return the first complete sweep-shaped JSON object in arbitrary prose."""
    decoder = json.JSONDecoder()
    position = 0
    last_error = "no opening JSON object found"
    while True:
        start = text.find("{", position)
        if start < 0:
            return None, last_error
        try:
            value, _ = decoder.raw_decode(text, start)
        except json.JSONDecodeError as exc:
            last_error = f"JSON decode error at line {exc.lineno}, column {exc.colno}"
            position = start + 1
            continue
        if isinstance(value, dict) and isinstance(value.get("findings"), list):
            return value, None
        last_error = "JSON object did not contain a findings array"
        position = start + 1


def split_location(location: str) -> tuple[str, int | None]:
    match = re.match(r"^(.*):(\d+)$", location.strip())
    if not match:
        return location.strip(), None
    return match.group(1), int(match.group(2))


def surface_for(path: str) -> str:
    normalized = path.removeprefix("./")
    if normalized.startswith("apps/flutter/"):
        return "flutter"
    if normalized.startswith(("apps/portal/", "apps/marketing/")):
        return "portal"
    if normalized.startswith("backend/"):
        return "backend"
    if normalized.startswith("supabase/"):
        return "edge"
    if normalized.startswith("packages/"):
        return "packages"
    raise ValueError(f"unrecognized source surface for {path!r}")


def keyword_hits(text: str) -> set[str]:
    return {
        class_name
        for class_name, patterns in CLASS_RULES.items()
        if any(pattern.search(text) for pattern in patterns)
    }


def resolve_keyword_hits(hits: set[str]) -> str | None:
    if len(hits) > 1 and "silent-failure" in hits:
        # "Silently truncates" is still a truncation strategy.  Silence only
        # wins when it is the sole signal; it never breaks a tie between two
        # substantive strategies.
        hits = hits - {"silent-failure"}
    if len(hits) == 1:
        return next(iter(hits))
    if len(hits) > 1:
        return "other"
    return None


def classify_finding(title: str, trigger: str, wrong_outcome: str) -> str:
    title_class = resolve_keyword_hits(keyword_hits(title))
    if title_class is not None:
        return title_class
    body_class = resolve_keyword_hits(keyword_hits(f"{trigger} {wrong_outcome}"))
    return body_class if body_class is not None else "other"


def normalized_text(value: Any) -> str:
    if value is None:
        return ""
    return value if isinstance(value, str) else str(value)


def normalize_finding(
    raw: dict[str, Any], source_file: str, angle: str, order: int
) -> dict[str, Any]:
    values = {field: normalized_text(raw.get(field)).strip() for field in TEXT_FIELDS}
    if not values["title"]:
        raise ValueError("missing title")
    if not values["file"]:
        raise ValueError("missing file location")
    severity = values["severity"].casefold()
    if severity not in SEVERITY_WEIGHT:
        raise ValueError(f"invalid severity {values['severity']!r}")
    path, line = split_location(values["file"])
    if not path:
        raise ValueError("empty path after location parsing")
    surface = surface_for(path)
    is_dead = values["title"].casefold().startswith("dead-code candidate")
    class_name = (
        "other"
        if is_dead
        else classify_finding(
            values["title"], values["trigger"], values["wrong_outcome"]
        )
    )
    return {
        "title": values["title"],
        "severity": severity,
        "class": class_name,
        "surface": surface,
        "path": path,
        "line": line,
        "file": values["file"],
        "trigger": values["trigger"],
        "wrong_outcome": values["wrong_outcome"],
        "evidence": values["evidence"],
        "ruled_out": values["ruled_out"],
        "fix_sketch": values["fix_sketch"],
        "source_file": source_file,
        "angle": angle,
        "_order": order,
        "_dead": is_dead,
    }


def public_snapshot(record: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in record.items() if not key.startswith("_")}


def normalized_title(title: str) -> str:
    return " ".join(title.casefold().split())


def richness(record: dict[str, Any]) -> int:
    return sum(len(normalized_text(record.get(field))) for field in TEXT_FIELDS)


def deduplicate(records: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int]:
    """Collapse connected groups of same-path titles with >=80% similarity."""
    by_path: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for record in records:
        by_path[record["path"]].append(record)

    collapsed: list[dict[str, Any]] = []
    merged_count = 0
    for path_records in by_path.values():
        parents = list(range(len(path_records)))

        def find(index: int) -> int:
            while parents[index] != index:
                parents[index] = parents[parents[index]]
                index = parents[index]
            return index

        def union(left: int, right: int) -> None:
            left_root, right_root = find(left), find(right)
            if left_root != right_root:
                parents[right_root] = left_root

        for left in range(len(path_records)):
            left_title = normalized_title(path_records[left]["title"])
            for right in range(left + 1, len(path_records)):
                ratio = SequenceMatcher(
                    None,
                    left_title,
                    normalized_title(path_records[right]["title"]),
                ).ratio()
                if ratio >= DUPLICATE_THRESHOLD:
                    union(left, right)

        components: dict[int, list[dict[str, Any]]] = defaultdict(list)
        for index, record in enumerate(path_records):
            components[find(index)].append(record)

        for component in components.values():
            canonical = max(
                component,
                key=lambda item: (
                    SEVERITY_WEIGHT[item["severity"]],
                    richness(item),
                    -item["_order"],
                ),
            )
            result = dict(canonical)
            result["_component_order"] = min(item["_order"] for item in component)
            result["merged_from"] = [
                public_snapshot(item)
                for item in sorted(component, key=lambda item: item["_order"])
                if item is not canonical
            ]
            merged_count += len(component) - 1
            collapsed.append(result)

    collapsed.sort(key=lambda item: item["_component_order"])
    return collapsed, merged_count


def finalize_records(records: list[dict[str, Any]], prefix: str) -> list[dict[str, Any]]:
    width = max(4, len(str(len(records))))
    finalized = []
    for index, record in enumerate(records, start=1):
        clean = public_snapshot(record)
        finalized.append({"id": f"{prefix}{index:0{width}d}", **clean})
    return finalized


def load_sweep(
    input_dir: Path, plan_path: Path
) -> tuple[dict[str, Any], list[dict[str, Any]], list[dict[str, Any]]]:
    try:
        source_files = validate_sweep(REPO_ROOT, plan_path, input_dir)
        planned_chunks = load_plan(plan_path)
    except CoverageContractError as exc:
        raise CampaignError(str(exc)) from exc
    skipped_files: list[dict[str, str]] = []
    skipped_findings: list[dict[str, Any]] = []
    normalized: list[dict[str, Any]] = []
    findings_in = 0
    parsed_files = 0
    order = 0

    for source_path in source_files:
        try:
            text = source_path.read_text(encoding="utf-8")
        except OSError as exc:
            raise CampaignError(f"cannot read verified result {source_path}: {exc}") from exc
        payload, error = extract_json_object(text)
        if payload is None:
            raise CampaignError(f"verified result {source_path} became invalid: {error}")
        parsed_files += 1
        angle = normalized_text(payload.get("angle")).strip()
        raw_findings = payload["findings"]
        findings_in += len(raw_findings)
        for finding_index, raw in enumerate(raw_findings):
            order += 1
            if not isinstance(raw, dict):
                raise CampaignError(
                    f"{source_path.name} finding {finding_index} is not an object"
                )
            try:
                normalized.append(
                    normalize_finding(raw, source_path.name, angle, order)
                )
            except (TypeError, ValueError) as exc:
                raise CampaignError(
                    f"{source_path.name} finding {finding_index} is invalid: {exc}"
                ) from exc

    active_raw = [record for record in normalized if not record["_dead"]]
    dead_raw = [record for record in normalized if record["_dead"]]
    active_collapsed, active_merged = deduplicate(active_raw)
    dead_collapsed, dead_merged = deduplicate(dead_raw)
    findings = finalize_records(active_collapsed, "F")
    dead_code = finalize_records(dead_collapsed, "D")
    duplicates_merged = active_merged + dead_merged

    summary = {
        "planned_files": sum(len(chunk["files"]) for chunk in planned_chunks),
        "planned_chunks": len(planned_chunks),
        "input_files": len(source_files),
        "parsed_files": parsed_files,
        "skipped_files": len(skipped_files),
        "findings_in": findings_in,
        "invalid_findings_skipped": len(skipped_findings),
        "duplicates_merged": duplicates_merged,
        "dispatchable_findings": len(findings),
        "dead_code": len(dead_code),
    }
    triage = {
        "summary": summary,
        "skipped_files": skipped_files,
        "skipped_findings": skipped_findings,
        "findings": findings,
        "dead_code": dead_code,
    }
    return triage, findings, dead_code


def severity_mass(findings: Iterable[dict[str, Any]]) -> int:
    return sum(SEVERITY_WEIGHT[finding["severity"]] for finding in findings)


def dominant_class(findings: list[dict[str, Any]]) -> str:
    counts = Counter(finding["class"] for finding in findings)
    best_count = max(counts.values())
    candidates = [name for name, count in counts.items() if count == best_count]
    if len(candidates) == 1:
        return candidates[0]
    masses = {
        name: severity_mass(finding for finding in findings if finding["class"] == name)
        for name in candidates
    }
    best_mass = max(masses.values())
    candidates = [name for name in candidates if masses[name] == best_mass]
    return candidates[0] if len(candidates) == 1 else "other"


def pack_waves(findings: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Pack indivisible file groups, preferring a surface/class strategy."""
    by_file: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for finding in findings:
        by_file[finding["path"]].append(finding)

    buckets: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for path, file_findings in by_file.items():
        if len(file_findings) > MAX_FINDINGS_PER_WAVE:
            raise CampaignError(
                f"{path} has {len(file_findings)} findings; no conflict-free wave "
                f"can satisfy the {MAX_FINDINGS_PER_WAVE}-finding cap"
            )
        surfaces = {finding["surface"] for finding in file_findings}
        if len(surfaces) != 1:
            raise CampaignError(f"{path} was assigned multiple surfaces: {surfaces}")
        buckets[(next(iter(surfaces)), dominant_class(file_findings))].append(
            {"path": path, "findings": file_findings}
        )

    provisional: list[dict[str, Any]] = []
    for (surface, primary_class), file_groups in sorted(buckets.items()):
        file_groups.sort(
            key=lambda group: (
                -len(group["findings"]),
                -severity_mass(group["findings"]),
                group["path"],
            )
        )
        bins: list[list[dict[str, Any]]] = []
        for group in file_groups:
            eligible = [
                wave_bin
                for wave_bin in bins
                if sum(len(item["findings"]) for item in wave_bin)
                + len(group["findings"])
                <= MAX_FINDINGS_PER_WAVE
                and len(wave_bin) + 1 <= MAX_FILES_PER_WAVE
            ]
            if eligible:
                # Best-fit decreasing keeps the number of small tail waves down.
                target = min(
                    eligible,
                    key=lambda wave_bin: MAX_FINDINGS_PER_WAVE
                    - sum(len(item["findings"]) for item in wave_bin),
                )
                target.append(group)
            else:
                bins.append([group])

        for wave_bin in bins:
            wave_findings = sorted(
                (
                    finding
                    for file_group in wave_bin
                    for finding in file_group["findings"]
                ),
                key=lambda finding: (
                    finding["path"],
                    -SEVERITY_WEIGHT[finding["severity"]],
                    finding["line"] if finding["line"] is not None else sys.maxsize,
                    finding["id"],
                ),
            )
            severity_counts = Counter(
                finding["severity"] for finding in wave_findings
            )
            class_counts = Counter(finding["class"] for finding in wave_findings)
            provisional.append(
                {
                    "surface": surface,
                    "primary_class": primary_class,
                    "finding_count": len(wave_findings),
                    "file_count": len(wave_bin),
                    "severity_mass": severity_mass(wave_findings),
                    "severity_counts": {
                        severity: severity_counts.get(severity, 0)
                        for severity in SEVERITIES
                    },
                    "class_counts": {
                        class_name: class_counts.get(class_name, 0)
                        for class_name in CLASS_NAMES
                        if class_counts.get(class_name, 0)
                    },
                    "files": sorted(group["path"] for group in wave_bin),
                    "findings": wave_findings,
                }
            )

    provisional.sort(
        key=lambda wave: (
            -wave["severity_mass"],
            -wave["severity_counts"]["critical"],
            -wave["severity_counts"]["high"],
            -wave["severity_counts"]["medium"],
            -wave["severity_counts"]["low"],
            wave["surface"],
            wave["primary_class"],
            wave["files"][0],
        )
    )
    return [
        {"id": f"W{index:03d}", **wave}
        for index, wave in enumerate(provisional, start=1)
    ]


def markdown_escape(value: Any) -> str:
    return normalized_text(value).replace("|", "\\|").replace("\n", " ")


def render_report(
    triage: dict[str, Any], waves: list[dict[str, Any]], dead_code: list[dict[str, Any]]
) -> str:
    findings = triage["findings"]
    summary = dict(triage["summary"])
    summary["waves"] = len(waves)
    counts = Counter(
        (finding["class"], finding["surface"], finding["severity"])
        for finding in findings
    )
    dead_counts = Counter(
        (finding["surface"], finding["severity"]) for finding in dead_code
    )
    file_counts = Counter(finding["path"] for finding in findings)

    lines = [
        "# Audit fix campaign",
        "",
        "Dead-code candidates are inventoried separately and are not dispatched as bugs. "
        "Each source file belongs to exactly one wave, so all waves may run concurrently.",
        "",
        "## Summary",
        "",
        "| Metric | Count |",
        "|---|---:|",
        f"| Sweep files discovered | {summary['input_files']} |",
        f"| Sweep files parsed | {summary['parsed_files']} |",
        f"| Sweep files skipped | {summary['skipped_files']} |",
        f"| Raw findings read | {summary['findings_in']} |",
        f"| Invalid findings skipped | {summary['invalid_findings_skipped']} |",
        f"| Near-duplicates collapsed | {summary['duplicates_merged']} |",
        f"| Dispatchable findings | {summary['dispatchable_findings']} |",
        f"| Dead-code candidates | {summary['dead_code']} |",
        f"| Dispatch waves | {summary['waves']} |",
        "",
        f"<!-- TRIAGE_SUMMARY {json.dumps(summary, sort_keys=True)} -->",
        "",
        "## Dispatchable findings by class × surface × severity",
        "",
        "<!-- BEGIN CLASS_SURFACE_SEVERITY -->",
        "| Class | Surface | Critical | High | Medium | Low | Total |",
        "|---|---|---:|---:|---:|---:|---:|",
    ]
    for class_name in CLASS_NAMES:
        for surface in SURFACES:
            values = [counts[(class_name, surface, severity)] for severity in SEVERITIES]
            lines.append(
                f"| {class_name} | {surface} | "
                + " | ".join(str(value) for value in values)
                + f" | {sum(values)} |"
            )
    lines.extend(
        [
            "<!-- END CLASS_SURFACE_SEVERITY -->",
            "",
            "## Dead-code candidates by surface and severity",
            "",
            "| Surface | Critical | High | Medium | Low | Total |",
            "|---|---:|---:|---:|---:|---:|",
        ]
    )
    for surface in SURFACES:
        values = [dead_counts[(surface, severity)] for severity in SEVERITIES]
        lines.append(
            f"| {surface} | "
            + " | ".join(str(value) for value in values)
            + f" | {sum(values)} |"
        )

    lines.extend(
        [
            "",
            "## Wave plan",
            "",
            "Waves are ordered by severity mass (`critical=4`, `high=3`, "
            "`medium=2`, `low=1`). A mixed-class file stays with the file's "
            "dominant strategy rather than being split across agents.",
            "",
            "| Wave | Surface | Primary class | Findings | Files | C/H/M/L | Mass |",
            "|---|---|---|---:|---:|---:|---:|",
        ]
    )
    for wave in waves:
        severities = wave["severity_counts"]
        lines.append(
            f"| {wave['id']} | {wave['surface']} | {wave['primary_class']} | "
            f"{wave['finding_count']} | {wave['file_count']} | "
            f"{severities['critical']}/{severities['high']}/"
            f"{severities['medium']}/{severities['low']} | "
            f"{wave['severity_mass']} |"
        )

    lines.extend(
        [
            "",
            "## Top 20 fix hubs",
            "",
            "Counts include dispatchable, de-duplicated bug findings only.",
            "",
            "| Rank | File | Findings |",
            "|---:|---|---:|",
        ]
    )
    for rank, (path, count) in enumerate(
        sorted(file_counts.items(), key=lambda item: (-item[1], item[0]))[:20],
        start=1,
    ):
        lines.append(f"| {rank} | `{markdown_escape(path)}` | {count} |")

    lines.extend(["", "## Skipped inputs", ""])
    if not triage["skipped_files"] and not triage["skipped_findings"]:
        lines.append("None.")
    else:
        for skipped in triage["skipped_files"]:
            lines.append(
                f"- File `{markdown_escape(skipped['file'])}`: "
                f"{markdown_escape(skipped['reason'])}"
            )
        for skipped in triage["skipped_findings"]:
            lines.append(
                f"- Finding {skipped['index']} in "
                f"`{markdown_escape(skipped['file'])}`: "
                f"{markdown_escape(skipped['reason'])}"
            )
    return "\n".join(lines) + "\n"


def write_campaign(
    output_dir: Path,
    triage: dict[str, Any],
    waves: list[dict[str, Any]],
    report: str,
) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    wave_document = {
        "summary": {
            "waves": len(waves),
            "findings": len(triage["findings"]),
            "distinct_files": len(
                {finding["path"] for finding in triage["findings"]}
            ),
            "max_findings_per_wave": MAX_FINDINGS_PER_WAVE,
            "max_files_per_wave": MAX_FILES_PER_WAVE,
        },
        "waves": waves,
    }
    documents = {
        "triage.json": json.dumps(triage, indent=2, ensure_ascii=False) + "\n",
        "waves.json": json.dumps(wave_document, indent=2, ensure_ascii=False) + "\n",
        "report.md": report,
    }
    for name, content in documents.items():
        temporary = output_dir / f".{name}.tmp"
        temporary.write_text(content, encoding="utf-8")
        temporary.replace(output_dir / name)


def parse_report_matrix(report: str) -> tuple[Counter[tuple[str, str, str]], list[str]]:
    start_marker = "<!-- BEGIN CLASS_SURFACE_SEVERITY -->"
    end_marker = "<!-- END CLASS_SURFACE_SEVERITY -->"
    if start_marker not in report or end_marker not in report:
        raise ValueError("class/surface/severity table markers are missing")
    section = report.split(start_marker, 1)[1].split(end_marker, 1)[0]
    parsed: Counter[tuple[str, str, str]] = Counter()
    row_errors: list[str] = []
    seen_pairs: set[tuple[str, str]] = set()
    for line in section.splitlines():
        if not line.startswith("|") or line.startswith("|---") or line.startswith("| Class"):
            continue
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if len(cells) != 7:
            row_errors.append(f"malformed matrix row: {line}")
            continue
        class_name, surface = cells[:2]
        if class_name not in CLASS_NAMES or surface not in SURFACES:
            row_errors.append(f"unknown matrix key: {class_name}/{surface}")
            continue
        try:
            values = [int(value) for value in cells[2:6]]
            row_total = int(cells[6])
        except ValueError:
            row_errors.append(f"non-integer matrix row: {line}")
            continue
        if row_total != sum(values):
            row_errors.append(
                f"row total mismatch for {class_name}/{surface}: "
                f"{row_total} != {sum(values)}"
            )
        if (class_name, surface) in seen_pairs:
            row_errors.append(f"duplicate matrix row: {class_name}/{surface}")
        seen_pairs.add((class_name, surface))
        for severity, value in zip(SEVERITIES, values):
            parsed[(class_name, surface, severity)] = value
    expected_pairs = {(class_name, surface) for class_name in CLASS_NAMES for surface in SURFACES}
    missing_pairs = sorted(expected_pairs - seen_pairs)
    if missing_pairs:
        row_errors.append(f"missing {len(missing_pairs)} class/surface rows")
    return parsed, row_errors


def parse_report_summary(report: str) -> dict[str, Any]:
    match = re.search(r"<!-- TRIAGE_SUMMARY (\{.*\}) -->", report)
    if not match:
        raise ValueError("TRIAGE_SUMMARY marker is missing")
    value = json.loads(match.group(1))
    if not isinstance(value, dict):
        raise ValueError("TRIAGE_SUMMARY is not a JSON object")
    return value


def concise_items(items: Iterable[Any], limit: int = 4) -> str:
    values = [str(item) for item in items]
    if len(values) <= limit:
        return ", ".join(values)
    return ", ".join(values[:limit]) + f", … (+{len(values) - limit})"


def run_self_test(output_dir: Path) -> tuple[bool, list[str]]:
    """Load the written artifacts and independently check all four invariants."""
    try:
        triage = json.loads((output_dir / "triage.json").read_text(encoding="utf-8"))
        wave_document = json.loads(
            (output_dir / "waves.json").read_text(encoding="utf-8")
        )
        report = (output_dir / "report.md").read_text(encoding="utf-8")
        waves = wave_document["waves"]
        findings = triage["findings"]
    except (OSError, KeyError, TypeError, json.JSONDecodeError) as exc:
        detail = f"artifact load failed: {exc}"
        return False, [f"FAIL ({letter}) {detail}" for letter in "abcd"]

    results: list[tuple[bool, str]] = []

    owners: dict[str, str] = {}
    conflicts: list[str] = []
    for wave in waves:
        for path in {finding["path"] for finding in wave.get("findings", [])}:
            previous = owners.setdefault(path, wave.get("id", "<missing-id>"))
            if previous != wave.get("id"):
                conflicts.append(f"{path} in {previous} and {wave.get('id')}")
    results.append(
        (
            not conflicts,
            "(a) no file appears in two waves: "
            + (
                f"{len(owners)} files are exclusive across {len(waves)} waves"
                if not conflicts
                else concise_items(conflicts)
            ),
        )
    )

    expected_ids = [finding.get("id") for finding in findings]
    landed_ids = [
        finding.get("id")
        for wave in waves
        for finding in wave.get("findings", [])
    ]
    expected_counts, landed_counts = Counter(expected_ids), Counter(landed_ids)
    malformed_expected = [item for item, count in expected_counts.items() if not item or count != 1]
    missing = sorted((expected_counts - landed_counts).elements())
    extra = sorted((landed_counts - expected_counts).elements())
    repeated = sorted(item for item, count in landed_counts.items() if count != 1)
    coverage_ok = not malformed_expected and not missing and not extra and not repeated
    coverage_problem = []
    if malformed_expected:
        coverage_problem.append(f"bad triage IDs: {concise_items(malformed_expected)}")
    if missing:
        coverage_problem.append(f"missing: {concise_items(missing)}")
    if extra:
        coverage_problem.append(f"extra: {concise_items(extra)}")
    if repeated:
        coverage_problem.append(f"non-unit wave multiplicity: {concise_items(repeated)}")
    results.append(
        (
            coverage_ok,
            "(b) every non-dead finding lands in exactly one wave: "
            + (
                f"{len(expected_ids)}/{len(expected_ids)} IDs occur once"
                if coverage_ok
                else "; ".join(coverage_problem)
            ),
        )
    )

    cap_problems: list[str] = []
    maximum_findings = 0
    maximum_files = 0
    for wave in waves:
        actual_findings = len(wave.get("findings", []))
        actual_files = len({finding["path"] for finding in wave.get("findings", [])})
        maximum_findings = max(maximum_findings, actual_findings)
        maximum_files = max(maximum_files, actual_files)
        if actual_findings > MAX_FINDINGS_PER_WAVE or actual_files > MAX_FILES_PER_WAVE:
            cap_problems.append(
                f"{wave.get('id')}: {actual_findings} findings/{actual_files} files"
            )
        if wave.get("finding_count") != actual_findings or wave.get("file_count") != actual_files:
            cap_problems.append(
                f"{wave.get('id')}: declared {wave.get('finding_count')}/"
                f"{wave.get('file_count')}, actual {actual_findings}/{actual_files}"
            )
        if set(wave.get("files", [])) != {
            finding["path"] for finding in wave.get("findings", [])
        }:
            cap_problems.append(f"{wave.get('id')}: declared file list differs from findings")
    masses = [wave.get("severity_mass") for wave in waves]
    if masses != sorted(masses, reverse=True):
        cap_problems.append("waves are not ordered by descending severity mass")
    results.append(
        (
            not cap_problems,
            "(c) no wave exceeds its caps: "
            + (
                f"max {maximum_findings}/{MAX_FINDINGS_PER_WAVE} findings and "
                f"{maximum_files}/{MAX_FILES_PER_WAVE} files"
                if not cap_problems
                else concise_items(cap_problems)
            ),
        )
    )

    report_problems: list[str] = []
    try:
        report_counts, row_errors = parse_report_matrix(report)
        report_problems.extend(row_errors)
        triage_counts = Counter(
            (finding["class"], finding["surface"], finding["severity"])
            for finding in findings
        )
        for key in (
            (class_name, surface, severity)
            for class_name in CLASS_NAMES
            for surface in SURFACES
            for severity in SEVERITIES
        ):
            if report_counts[key] != triage_counts[key]:
                report_problems.append(
                    f"{key}: report={report_counts[key]} triage={triage_counts[key]}"
                )
        report_summary = parse_report_summary(report)
        expected_summary = {**triage["summary"], "waves": len(waves)}
        if report_summary != expected_summary:
            report_problems.append(
                f"summary marker differs: report={report_summary}, triage={expected_summary}"
            )
        if triage["summary"]["dispatchable_findings"] != len(findings):
            report_problems.append(
                "triage summary dispatchable count differs from its findings array"
            )
        if triage["summary"]["input_files"] == 0:
            report_problems.append("no real sweep files were discovered")
        if triage["summary"]["parsed_files"] == 0:
            report_problems.append("no real sweep files were parsed")
        if triage["summary"]["input_files"] != triage["summary"]["planned_chunks"]:
            report_problems.append(
                "verified input count differs from the coverage plan denominator"
            )
        if triage["summary"]["parsed_files"] != triage["summary"]["planned_chunks"]:
            report_problems.append(
                "parsed result count differs from the coverage plan denominator"
            )
        if triage["summary"]["skipped_files"] != 0:
            report_problems.append("verified sweep contains skipped result files")
        if triage["summary"]["invalid_findings_skipped"] != 0:
            report_problems.append("verified sweep contains skipped findings")
        if (
            triage["summary"]["parsed_files"]
            + triage["summary"]["skipped_files"]
            != triage["summary"]["input_files"]
        ):
            report_problems.append(
                "parsed plus skipped file counts do not equal discovered inputs"
            )
        if triage["summary"]["dead_code"] != len(triage["dead_code"]):
            report_problems.append(
                "triage summary dead-code count differs from its dead_code array"
            )
        accounted_for = (
            len(findings)
            + len(triage["dead_code"])
            + triage["summary"]["duplicates_merged"]
            + triage["summary"]["invalid_findings_skipped"]
        )
        if triage["summary"]["findings_in"] != accounted_for:
            report_problems.append(
                f"raw finding accounting mismatch: "
                f"{triage['summary']['findings_in']} != {accounted_for}"
            )
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as exc:
        report_problems.append(str(exc))
    results.append(
        (
            not report_problems,
            "(d) report counts reconcile with triage.json totals: "
            + (
                f"{len(findings)} dispatchable + "
                f"{len(triage['dead_code'])} dead-code; "
                f"{triage['summary']['duplicates_merged']} duplicates collapsed"
                if not report_problems
                else concise_items(report_problems)
            ),
        )
    )

    messages = [f"{'PASS' if passed else 'FAIL'} {detail}" for passed, detail in results]
    return all(passed for passed, _ in results), messages


def print_generation_summary(
    output_dir: Path, triage: dict[str, Any], waves: list[dict[str, Any]]
) -> None:
    summary = triage["summary"]
    largest_wave = max((wave["finding_count"] for wave in waves), default=0)
    print(
        f"INPUT files={summary['input_files']} parsed={summary['parsed_files']} "
        f"skipped={summary['skipped_files']} findings={summary['findings_in']}"
    )
    print(
        f"TRIAGE dispatchable={summary['dispatchable_findings']} "
        f"dead_code={summary['dead_code']} "
        f"duplicates_merged={summary['duplicates_merged']} "
        f"invalid_findings_skipped={summary['invalid_findings_skipped']}"
    )
    print(f"WAVES count={len(waves)} largest={largest_wave}")
    print(f"WROTE {output_dir / 'triage.json'}")
    print(f"WROTE {output_dir / 'waves.json'}")
    print(f"WROTE {output_dir / 'report.md'}")


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build a conflict-free campaign from a verified coverage sweep."
    )
    parser.add_argument(
        "--input-dir",
        required=True,
        type=Path,
        help="directory containing a manifest and the complete cov_<id>.json result set",
    )
    parser.add_argument("--plan", type=Path, default=DEFAULT_PLAN)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="generate artifacts, then verify all campaign invariants",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv if argv is not None else sys.argv[1:])
    try:
        triage, findings, dead_code = load_sweep(
            args.input_dir.resolve(), args.plan.resolve()
        )
        waves = pack_waves(findings)
        report = render_report(triage, waves, dead_code)
        write_campaign(args.output_dir, triage, waves, report)
    except CampaignError as exc:
        print(f"ERROR {exc}", file=sys.stderr)
        return 2

    print_generation_summary(args.output_dir, triage, waves)
    if args.self_test:
        passed, messages = run_self_test(args.output_dir)
        for message in messages:
            print(message)
        print(f"SELF-TEST: {'PASS' if passed else 'FAIL'}")
        return 0 if passed else 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
