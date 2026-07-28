#!/usr/bin/env python3
"""Ratchet Semgrep scan errors without treating known parser debt as clean."""

from __future__ import annotations

from collections import Counter
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys


ALGORITHM = (
    "sha256-v2:type-null-posix-path-null-line-col-null-collapsed-source-context"
)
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


def find_start(value: object) -> tuple[int, int] | None:
    if isinstance(value, dict):
        start = value.get("start")
        if isinstance(start, dict):
            line, col = start.get("line"), start.get("col")
            if isinstance(line, int) and isinstance(col, int) and line > 0 and col > 0:
                return line, col
        for nested in value.values():
            found = find_start(nested)
            if found is not None:
                return found
    elif isinstance(value, list):
        for nested in value:
            found = find_start(nested)
            if found is not None:
                return found
    return None


def source_context(raw_path: object, start: tuple[int, int] | None) -> tuple[str, str]:
    if not isinstance(raw_path, str) or not raw_path:
        return "<unknown>", "<no-source-context>"

    normalized = PurePosixPath(raw_path.replace("\\", "/"))
    if normalized.is_absolute() or ".." in normalized.parts:
        raise ValueError(f"scan error path is outside the repository: {raw_path}")
    path = normalized.as_posix()
    source_path = (REPO_ROOT / Path(*normalized.parts)).resolve()
    try:
        source_path.relative_to(REPO_ROOT)
    except ValueError as error:
        raise ValueError(f"scan error path escapes the repository: {raw_path}") from error

    if start is None:
        return path, "<no-source-context>"
    try:
        lines = source_path.read_text(encoding="utf-8").splitlines()
    except OSError as error:
        raise ValueError(f"cannot read scan-error source for {path}: {error}") from error

    line, _col = start
    if line > len(lines):
        raise ValueError(f"scan error points beyond end of {path}")
    # Context explains the parser debt in review; identity also includes the
    # source position so one known gap cannot pay for another in the same file.
    context = "\n".join(lines[max(0, line - 2) : min(len(lines), line + 1)])
    normalized_context = re.sub(r"\s+", " ", context).strip()
    return path, normalized_context or "<blank-source-context>"


def identity(error: object) -> dict[str, object]:
    if not isinstance(error, dict):
        raise ValueError("scan error entry is not an object")
    kind = error_type(error.get("type") or error.get("code"))
    start = find_start(error)
    line, col = start or (0, 0)
    path, context = source_context(error.get("path"), start)
    context_hash = hashlib.sha256(context.encode()).hexdigest()
    fingerprint = hashlib.sha256(
        f"{kind}\0{path}\0{line}:{col}\0{context}".encode()
    ).hexdigest()
    return {
        "fingerprint": fingerprint,
        "type": kind,
        "path": path,
        "line": line,
        "col": col,
        "context_sha256": context_hash,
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
        or manifest.get("version") != 1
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
                "version": 1,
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
