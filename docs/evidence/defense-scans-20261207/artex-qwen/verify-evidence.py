"""Offline consistency check for this triage's retained, real command output.

This validates evidence, not application conformance or ledger admission.
It sends no requests and never turns the intentionally RED Jest run green.
"""

import hashlib
import json
from pathlib import Path
import re
import subprocess


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SPEC = ROOT / "backend/src/common/security-content/artex-body-cap-envelope.http.spec.ts"
MISSING = {
    "message_key", "correlation_id", "envelope_version", "retryable",
    "retryability", "reconciliation", "client_transition", "request_id",
}


def main() -> None:
    probes = [json.loads(line) for line in (HERE / "reproduction.jsonl").read_text().splitlines()]
    assert len(probes) == 2
    oversized, malformed = probes
    for probe in probes:
        assert probe["exit_code"] == 0
        assert probe["stderr"] == ""
        assert probe["command"][-1].startswith("https://bp-staging-b.localhost:19443/")
    headers, raw_body = oversized["response"].split("\r\n\r\n", 1)
    error = json.loads(raw_body)["error"]
    assert headers.startswith("HTTP/2 413 ")
    assert oversized["request_body_bytes"] == 1048584
    assert error["code"] == "SECURITY.PAYLOAD.TOO_LARGE"
    assert MISSING.isdisjoint(error)
    assert "x-request-id:" not in headers.lower()
    print("STAGING_413: 1048584 bytes; HTTP 413; eight canonical fields and x-request-id absent")

    assert malformed["response"] == (
        "HTTP/1.1 400 Bad Request\r\nContent-Type: text/plain; charset=utf-8\r\n"
        "Connection: close\r\n\r\n400 Bad Request"
    )
    print("STAGING_URI: HTTP/1.1 400 text/plain; pre-application rejection; HTTP/2 not retested")

    preflight = (HERE / "preflight.log").read_text()
    assert "HTTP/2 204\n" in preflight
    match = re.search(r"^access-control-allow-headers: (.+)$", preflight, re.MULTILINE)
    assert match is not None
    assert "x-bp-csrf" not in match.group(1).lower().split(",")
    print("STAGING_CORS: HTTP 204; allow-headers omits X-BP-CSRF")

    red = (HERE / "regression-verified.log").read_text()
    preserved = (HERE / "preservation-verified.log").read_text()
    lint = (HERE / "lint-verified.log").read_text()
    assert re.search(r"^Tests:\s+3 failed, 1 passed, 4 total$", red, re.MULTILINE)
    assert "regression_exit_code=1" in red
    assert re.search(r"^Tests:\s+11 passed, 11 total$", preserved, re.MULTILINE)
    assert "preservation_exit_code=0" in preserved
    assert "lint_exit_code=0" in lint
    print("REGRESSION: EXPECTED RED; 3 failed, 1 passed, 4 total; exit 1")
    print("PRESERVATION: 11 passed, 11 total; exit 0")
    print("NEW_SPEC_LINT: exit 0")

    triage = (HERE / "TRIAGE.md").read_text()
    for path in [SPEC, HERE / "regression-verified.log", HERE / "reproduction.jsonl", HERE / "preflight.log"]:
        if path == SPEC:
            # Bind the original RED regression, not its later fixed version.
            contents = subprocess.check_output(
                ["git", "show", f"b1288e6ba2:{path.relative_to(ROOT).as_posix()}"],
                cwd=ROOT,
            )
        else:
            contents = path.read_bytes()
        digest = hashlib.sha256(contents).hexdigest()
        assert digest in triage, f"unbound digest: {path.name}"
    assert "| HIGH, `general` (wire-contract break)" in triage
    assert "full ledger deduplication blocked" in triage
    print("TRIAGE: 413 envelope defect HIGH under INV-VERIFY-068; provisional SEC-030 and SEC-028 extension")
    print("DEDUP: UNVERIFIED; full SEC-001..SEC-029 ledger not supplied in the allowed workspace")
    print("EVIDENCE_CHECK: retained outputs and all four recorded SHA-256 bindings agree")


if __name__ == "__main__":
    main()
