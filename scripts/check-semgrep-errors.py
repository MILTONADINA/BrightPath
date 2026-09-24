#!/usr/bin/env python3
"""Ratchet Semgrep scan errors without treating known parser debt as clean."""

from __future__ import annotations

from collections import Counter
from functools import lru_cache
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys


ALGORITHM = "sha256-v3:type-path-rule-message-sorted-all-spans-with-context"
MANIFEST_VERSION = 2
REPO_ROOT = Path.cwd().resolve()


def error_type(value: object) -> str:
    if isinstance(value, str) and value:
        return value
    if isinstance(value, list):
        for item in value:
            kind = error_type(item)
            if kind != "unknown":
                return kind
    if isinstance(value, dict):
        for key in ("type", "code", "kind"):
            kind = error_type(value.get(key))
            if kind != "unknown":
                return kind
    return "unknown"


def normalize_path(raw_path: object) -> str:
    if not isinstance(raw_path, str) or not raw_path:
        return "<unknown>"

    normalized = PurePosixPath(raw_path.replace("\\", "/"))
    if normalized.is_absolute() or ".." in normalized.parts:
        raise ValueError(f"scan error path is outside the repository: {raw_path}")
    path = normalized.as_posix()
    source_path = (REPO_ROOT / Path(*normalized.parts)).resolve()
    try:
        source_path.relative_to(REPO_ROOT)
    except ValueError as error:
        raise ValueError(f"scan error path escapes the repository: {raw_path}") from error
    return path


@lru_cache(maxsize=None)
def read_source_lines(path: str) -> tuple[str, ...]:
    source_path = (REPO_ROOT / Path(*PurePosixPath(path).parts)).resolve()
    try:
        return tuple(source_path.read_text(encoding="utf-8").splitlines())
    except OSError as error:
        raise ValueError(f"cannot read scan-error source for {path}: {error}") from error


def source_context(path: str, start: tuple[int, int]) -> str:
    if path == "<unknown>":
        return "<no-source-context>"

    lines = read_source_lines(path)
    line, _col = start
    if line > len(lines):
        raise ValueError(f"scan error points beyond end of {path}")
    # Context explains the parser debt in review; identity also includes the
    # source position so one known gap cannot pay for another in the same file.
    context = "\n".join(lines[max(0, line - 2) : min(len(lines), line + 1)])
    normalized_context = re.sub(r"\s+", " ", context).strip()
    return normalized_context or "<blank-source-context>"


def position(value: object) -> tuple[int, int] | None:
    if not isinstance(value, dict):
        return None
    line, col = value.get("line"), value.get("col")
    if isinstance(line, int) and isinstance(col, int) and line > 0 and col > 0:
        return line, col
    return None


def listed_spans(error: dict[str, object]) -> list[object]:
    spans = error.get("spans")
    if isinstance(spans, list) and spans:
        return spans

    # Older Semgrep JSON embeds the same list in type[1]. Prefer the explicit
    # spans field above so one parse error is not fingerprinted twice.
    kind = error.get("type")
    if isinstance(kind, list):
        for item in kind[1:]:
            if isinstance(item, list) and item:
                return item

    if position(error.get("start")) is not None:
        return [error]
    return []


def span_identity(span: object, fallback_path: object) -> dict[str, object]:
    if not isinstance(span, dict):
        raise ValueError("scan error span is not an object")
    start = position(span.get("start"))
    if start is None:
        raise ValueError("scan error span has no valid start position")
    end = position(span.get("end")) or start
    path = normalize_path(span.get("path") or span.get("file") or fallback_path)
    context = source_context(path, start)
    return {
        "path": path,
        "start": [start[0], start[1]],
        "end": [end[0], end[1]],
        "context_sha256": hashlib.sha256(context.encode()).hexdigest(),
    }


def identity(error: object) -> dict[str, object]:
    if not isinstance(error, dict):
        raise ValueError("scan error entry is not an object")
    kind = error_type(error.get("type") or error.get("code"))
    spans = sorted(
        (span_identity(span, error.get("path")) for span in listed_spans(error)),
        key=lambda span: (
            str(span["path"]),
            *span["start"],
            *span["end"],
            str(span["context_sha256"]),
        ),
    )
    path = normalize_path(error.get("path"))
    if path == "<unknown>" and spans:
        path = str(spans[0]["path"])
    rule_id_value = error.get("rule_id") or error.get("check_id")
    rule_id = rule_id_value if isinstance(rule_id_value, str) else "<no-rule-id>"
    message_value = error.get("message")
    message = (
        re.sub(r"\s+", " ", message_value).strip()
        if isinstance(message_value, str) and message_value
        else "<no-message>"
    )
    spans_json = json.dumps(spans, sort_keys=True, separators=(",", ":"))
    spans_hash = hashlib.sha256(spans_json.encode()).hexdigest()
    first_start = spans[0]["start"] if spans else [0, 0]
    line, col = int(first_start[0]), int(first_start[1])
    fingerprint = hashlib.sha256(
        f"{kind}\0{path}\0{rule_id}\0{message}\0{spans_json}".encode()
    ).hexdigest()
    return {
        "fingerprint": fingerprint,
        "type": kind,
        "path": path,
        "line": line,
        "col": col,
        "rule_id": rule_id,
        "message_sha256": hashlib.sha256(message.encode()).hexdigest(),
        "span_count": len(spans),
        "spans_sha256": spans_hash,
    }


def load_report(path: Path) -> list[object]:
    try:
        report = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"Semgrep report is not valid JSON: {error}") from error
    errors = report.get("errors") if isinstance(report, dict) else None
    if not isinstance(errors, list):
        raise ValueError("Semgrep report is missing errors[]")
    return errors


def load_baseline(path: Path) -> Counter[str]:
    try:
        manifest = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ValueError(f"cannot read Semgrep error baseline: {error}") from error
    if (
        not isinstance(manifest, dict)
        or manifest.get("version") != MANIFEST_VERSION
        or manifest.get("algorithm") != ALGORITHM
        or not isinstance(manifest.get("entries"), list)
    ):
        raise ValueError(f"unsupported Semgrep error baseline: {path}")

    baseline: Counter[str] = Counter()
    for index, entry in enumerate(manifest["entries"], 1):
        if not isinstance(entry, dict):
            raise ValueError(f"invalid Semgrep error baseline entry {index}")
        fingerprint, count = entry.get("fingerprint"), entry.get("count")
        if (
            not isinstance(fingerprint, str)
            or re.fullmatch(r"[0-9a-f]{64}", fingerprint) is None
            or not isinstance(count, int)
            or isinstance(count, bool)
            or count <= 0
            or fingerprint in baseline
        ):
            raise ValueError(f"invalid Semgrep error baseline entry {index}")
        baseline[fingerprint] = count
    if manifest.get("total") != sum(baseline.values()):
        raise ValueError("Semgrep error baseline total does not match its entries")
    return baseline


def write_baseline(path: Path, entries: list[dict[str, object]]) -> None:
    counts = Counter(str(entry["fingerprint"]) for entry in entries)
    metadata = {str(entry["fingerprint"]): entry for entry in entries}
    manifest_entries = []
    for fingerprint in sorted(counts):
        entry = dict(metadata[fingerprint])
        entry["count"] = counts[fingerprint]
        manifest_entries.append(entry)
    path.write_text(
        json.dumps(
            {
                "version": MANIFEST_VERSION,
                "algorithm": ALGORITHM,
                "total": sum(counts.values()),
                "entries": manifest_entries,
            },
            indent=2,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
    )


def main() -> int:
    if len(sys.argv) not in (3, 4) or (
        len(sys.argv) == 4 and sys.argv[3] != "--update"
    ):
        print(
            f"usage: {sys.argv[0]} REPORT BASELINE [--update]",
            file=sys.stderr,
        )
        return 2

    report_path, baseline_path = Path(sys.argv[1]), Path(sys.argv[2])
    try:
        entries = [identity(error) for error in load_report(report_path)]
        current = Counter(str(entry["fingerprint"]) for entry in entries)
        if len(sys.argv) == 4:
            write_baseline(baseline_path, entries)
            print(
                f"Semgrep error baseline updated: {sum(current.values())} error(s)"
            )
            return 0
        baseline = load_baseline(baseline_path)
    except ValueError as error:
        print(f"FAIL: {error}", file=sys.stderr)
        return 1

    print(
        f"Semgrep scan errors: {sum(current.values())} "
        f"(baseline {sum(baseline.values())})"
    )
    new_errors = current - baseline
    if new_errors:
        print(
            "FAIL: Semgrep reported new or changed scan errors; "
            "refusing a partial-scan baseline comparison:",
            file=sys.stderr,
        )
        seen: Counter[str] = Counter()
        for entry in entries:
            fingerprint = str(entry["fingerprint"])
            seen[fingerprint] += 1
            if seen[fingerprint] <= baseline[fingerprint]:
                continue
            print(
                f"       {entry['path']}: {entry['type']} "
                f"fingerprint={fingerprint[:12]}",
                file=sys.stderr,
            )
        return 1

    if baseline - current:
        print(
            "PASS (parser debt improved — tighten with: "
            f"python3 {sys.argv[0]} {report_path} {baseline_path} --update)"
        )
    else:
        print("PASS: no new Semgrep scan errors")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
