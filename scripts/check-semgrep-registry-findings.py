#!/usr/bin/env python3
"""Reject new registry findings by identity while keeping reviewed warnings visible."""

from __future__ import annotations

from collections import Counter
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import sys


VERSION = 1
ALGORITHM = "sha256-v1:severity-rule-path-span-message-source"
ROOT = Path.cwd().resolve()


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def source_path(raw: object) -> tuple[str, Path]:
    require(isinstance(raw, str) and bool(raw), "finding has no path")
    path = PurePosixPath(raw.replace("\\", "/"))
    require(not path.is_absolute() and ".." not in path.parts, "finding path escapes repository")
    resolved = (ROOT / Path(*path.parts)).resolve()
    require(resolved.is_relative_to(ROOT), "finding path escapes repository")
    return path.as_posix(), resolved


def position(raw: object) -> tuple[int, int]:
    require(isinstance(raw, dict), "finding has no source position")
    line, col = raw.get("line"), raw.get("col")
    require(isinstance(line, int) and line > 0 and isinstance(col, int) and col > 0,
            "finding has invalid source position")
    return line, col


def finding(raw: object) -> dict[str, object]:
    require(isinstance(raw, dict), "finding is not an object")
    rule = raw.get("check_id")
    extra = raw.get("extra")
    require(isinstance(rule, str) and bool(rule), "finding has no rule id")
    require(isinstance(extra, dict), "finding has no extra metadata")
    severity = extra.get("severity")
    require(severity in {"ERROR", "WARNING", "INFO"}, "finding has unknown severity")
    path, file = source_path(raw.get("path"))
    start, end = position(raw.get("start")), position(raw.get("end"))
    require(end >= start, "finding end precedes start")
    lines = file.read_text(encoding="utf-8").splitlines()
    require(end[0] <= len(lines), "finding extends beyond source")
    snippet = "\n".join(lines[start[0] - 1 : end[0]])
    message = extra.get("message")
    require(isinstance(message, str) and bool(message), "finding has no message")
    identity = {
        "severity": severity,
        "rule_id": rule,
        "path": path,
        "start": start,
        "end": end,
        "message": re.sub(r"\s+", " ", message).strip(),
        "source": re.sub(r"\s+", " ", snippet).strip(),
    }
    digest = hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest()
    return {
        "fingerprint": digest,
        "severity": severity,
        "rule_id": rule,
        "path": path,
        "line": start[0],
        "col": start[1],
    }


def report_findings(path: Path) -> list[dict[str, object]]:
    report = json.loads(path.read_text(encoding="utf-8"))
    require(isinstance(report, dict) and isinstance(report.get("results"), list),
            "Semgrep report is missing results[]")
    require(isinstance(report.get("errors"), list), "Semgrep report is missing errors[]")
    return [finding(result) for result in report["results"]]


def manifest(entries: list[dict[str, object]]) -> dict[str, object]:
    counts = Counter(str(entry["fingerprint"]) for entry in entries)
    unique = {str(entry["fingerprint"]): entry for entry in entries}
    rows = [{**unique[key], "count": count} for key, count in sorted(counts.items())]
    return {"version": VERSION, "algorithm": ALGORITHM, "total": len(entries), "entries": rows}


def baseline(path: Path) -> Counter[str]:
    data = json.loads(path.read_text(encoding="utf-8"))
    require(isinstance(data, dict) and data.get("version") == VERSION
            and data.get("algorithm") == ALGORITHM and isinstance(data.get("entries"), list),
            "unsupported finding baseline")
    counts: Counter[str] = Counter()
    for entry in data["entries"]:
        require(isinstance(entry, dict), "invalid finding baseline entry")
        key, count = entry.get("fingerprint"), entry.get("count")
        require(isinstance(key, str) and re.fullmatch(r"[0-9a-f]{64}", key) is not None
                and isinstance(count, int) and count > 0 and entry.get("severity") == "WARNING",
                "invalid finding baseline entry")
        require(key not in counts, "duplicate finding baseline identity")
        counts[key] = count
    require(data.get("total") == sum(counts.values()), "finding baseline total mismatch")
    return counts


def main(argv: list[str]) -> int:
    if len(argv) not in {3, 4} or (len(argv) == 4 and argv[3] != "--propose"):
        print("usage: check-semgrep-registry-findings.py REPORT BASELINE [--propose]", file=sys.stderr)
        return 2
    try:
        current = report_findings(Path(argv[1]))
        if argv[3:] == ["--propose"]:
            require(all(item["severity"] == "WARNING" for item in current),
                    "cannot propose a baseline containing ERROR or INFO findings")
            print(json.dumps(manifest(current), indent=2, sort_keys=True))
            return 0
        allowed = baseline(Path(argv[2]))
        observed = Counter(str(item["fingerprint"]) for item in current)
        novel = observed - allowed
        errors = [item for item in current if item["severity"] == "ERROR"]
        print(f"Semgrep registry findings: {len(errors)} ERROR, "
              f"{len(current) - len(errors)} other (recorded warning baseline {sum(allowed.values())})")
        if errors or novel:
            for item in current:
                if item["severity"] == "ERROR" or item["fingerprint"] in novel:
                    print(f"FAIL: {item['severity']} {item['path']}:{item['line']} "
                          f"{item['rule_id']} fingerprint={str(item['fingerprint'])[:12]}", file=sys.stderr)
            return 1
        print("PASS: no new or changed Semgrep registry findings")
        return 0
    except (OSError, UnicodeError, ValueError, json.JSONDecodeError) as error:
        print(f"FAIL: cannot verify Semgrep registry findings: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
