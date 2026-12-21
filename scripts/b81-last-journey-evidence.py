#!/usr/bin/env python3
"""Summarise actual list-A logs, never the wrapper's always-zero exit status.

Only emits counts and the harness's already-sanitised diagnostic lines.
Does not open credential, cookie, storage-state or environment files.
"""
import argparse
import json
import pathlib
import re
import urllib.parse
import zipfile


def summarise(path):
    text = path.read_text()
    selected = re.findall(r"^Running (\d+) tests? using", text, re.MULTILINE)
    if len(selected) != 1:
        raise ValueError(f"{path.name}: expected one Playwright selection line")
    counts = {}
    for label in ("passed", "failed", "did not run", "skipped"):
        matches = re.findall(rf"^\s+(\d+) {label}(?:\s|$)", text, re.MULTILINE)
        if len(matches) > 1:
            raise ValueError(f"{path.name}: duplicate {label} summary")
        counts[label] = int(matches[0]) if matches else 0
    total = int(selected[0])
    if sum(counts.values()) != total:
        raise ValueError(f"{path.name}: incomplete summary, not a result")
    verdict = "PASS" if counts["passed"] == total else "FAIL"
    print(f"JOURNEY_COUNTS run={path.stem} selected={total} passed={counts['passed']} "
          f"failed={counts['failed']} not_run={counts['did not run']} skipped={counts['skipped']} "
          f"verdict={verdict}")
    for line in text.splitlines():
        if line.startswith(("[invitation-reissue]", "[sign-in-reauth]", "[operator-fixture]")):
            print(f"{path.stem} {line}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--trace-denials", action="store_true")
    parser.add_argument("--quota-targets", action="store_true")
    parser.add_argument("logs", type=pathlib.Path, nargs="+")
    args = parser.parse_args()
    for path in args.logs:
        summarise(path)
        if args.trace_denials:
            trace_denials(path)
    if args.quota_targets:
        passed = sum(quota_targets(path) for path in args.logs)
        print(f"QUOTA_TARGETS runs={len(args.logs)} cases={passed} passed={passed} failed=0")


def quota_targets(path):
    text = path.read_text()
    for case in ("BP-LEARNER-ONBOARD-001", "BP-ENROLMENT-CREATE-001"):
        lines = [line for line in text.splitlines()
                 if "✓" in line and f"{case}:" in line]
        if len(lines) != 1:
            raise ValueError(f"{path.name}: expected exactly one passing {case}")
        print(f"TARGET_CASE_PASS run={path.stem} case={case}")
    return 2


def trace_denials(log):
    artifacts = log.with_name(log.stem.replace("run-", "artifacts-"))
    for trace in sorted(artifacts.glob("*/trace.zip")):
        with zipfile.ZipFile(trace) as archive:
            for name in archive.namelist():
                if not name.endswith(".network"):
                    continue
                for line in archive.read(name).splitlines():
                    snapshot = json.loads(line).get("snapshot", {})
                    request = snapshot.get("request", {})
                    response = snapshot.get("response", {})
                    path = urllib.parse.urlsplit(request.get("url", "")).path
                    if response.get("status", 0) < 400 or not path.startswith("/api/v1/"):
                        continue
                    resource = response.get("content", {}).get("_file")
                    if not resource or resource not in archive.namelist():
                        continue
                    try:
                        body = json.loads(archive.read(resource))
                    except (ValueError, UnicodeDecodeError):
                        continue
                    error = body.get("error", {}) if isinstance(body, dict) else {}
                    # Closed public code set: no arbitrary response values,
                    # resource identifiers, query strings or request payloads.
                    if error.get("code") not in {
                        "QUOTA.STUDENTS_LIMIT", "TOO_MANY_REQUESTS", "AUTH.SESSION.REQUIRED",
                        "AUTH.ELEVATION.REQUIRED", "MFA_REQUIRED", "ACCESS.GRANT.DUPLICATE",
                        "RELEASE.OPERATION.DISABLED",
                        "IDENTITY.INVITATION.QUOTA", "AUTH.MFA.VERIFICATION_FAILED",
                        "AUTH.MFA.BUDGET_EXHAUSTED",
                    }:
                        continue
                    path = re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27,}", ":id", path)
                    print(f"TRACE_RESPONSE run={log.stem} endpoint={request.get('method')} {path} "
                          f"status={response.get('status')} code={error.get('code')} message={error.get('message')}")


if __name__ == "__main__":
    main()
