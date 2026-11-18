#!/usr/bin/env python3
"""Feature 81 FR-007 / US-81.3: a security scan cannot go green on nothing.

Binds one scan run to a real allowlisted target, its true exit status and a
non-empty parsed report. Any of these yields FAILED (exit 1), even when a
report file exists:

- missing, unparsable or non-http(s) target;
- target host not in the allowlist (DAST only against allowlisted
  non-production origins, INV-SEC-019);
- missing or non-integer exit status, or a non-zero one;
- missing, empty or unparsable report;
- a parsed report that does not name the target as scanned.

This mirrors evaluateScanResult in
backend/src/common/graph-security-operations-incidents-policy-helper.ts.
Supported report formats: `zap-json` (the ZAP baseline JSON report).
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit


def origin_of(url: str) -> str | None:
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not parts.hostname:
        return None
    default = {"http": 80, "https": 443}[parts.scheme]
    port = parts.port if parts.port and parts.port != default else None
    host = parts.hostname.lower()
    return f"{parts.scheme}://{host}" + (f":{port}" if port else "")


def scanned_origins_zap(report: object) -> list[str] | None:
    if not isinstance(report, dict) or not isinstance(report.get("site"), list):
        return None
    origins = []
    for site in report["site"]:
        if isinstance(site, dict) and isinstance(site.get("@name"), str):
            origin = origin_of(site["@name"])
            if origin:
                origins.append(origin)
    return origins


def evaluate(
    target: str | None,
    allowed_hosts: list[str],
    exit_status: str | None,
    report_path: Path | None,
    report_format: str,
) -> list[str]:
    reasons: list[str] = []
    origin = origin_of(target) if target and target.strip() else None
    if not target or not target.strip():
        reasons.append("missing_target")
    elif origin is None:
        reasons.append("invalid_target")
    elif (urlsplit(target.strip()).hostname or "").lower() not in allowed_hosts:
        reasons.append("target_not_allowlisted")

    if exit_status is None or exit_status.strip() == "":
        reasons.append("exit_status_missing")
    else:
        try:
            if int(exit_status) != 0:
                reasons.append("nonzero_exit")
        except ValueError:
            reasons.append("exit_status_missing")

    if report_path is None or not report_path.is_file():
        reasons.append("report_missing")
        return reasons
    raw = report_path.read_bytes()
    if len(raw.strip()) == 0:
        reasons.append("report_empty")
        return reasons
    try:
        parsed = json.loads(raw)
    except (ValueError, UnicodeDecodeError):
        reasons.append("report_unparsed")
        return reasons
    if report_format != "zap-json":
        reasons.append("report_unparsed")
        return reasons
    scanned = scanned_origins_zap(parsed)
    if scanned is None:
        reasons.append("report_unparsed")
    elif origin is not None and origin not in scanned:
        reasons.append("target_not_scanned")
    return reasons


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--target")
    parser.add_argument("--allowed-hosts", default="")
    parser.add_argument("--exit-status")
    parser.add_argument("--report")
    parser.add_argument("--format", default="zap-json")
    args = parser.parse_args(argv)
    allowed = [h.strip().lower() for h in args.allowed_hosts.split(",") if h.strip()]
    reasons = evaluate(
        args.target,
        allowed,
        args.exit_status,
        Path(args.report) if args.report else None,
        args.format,
    )
    if reasons:
        print(f"::error::Scan verdict FAILED: {', '.join(reasons)}")
        return 1
    print("Scan verdict PASSED")
    return 0


if __name__ == "__main__":
    sys.exit(main())
