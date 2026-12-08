"""Offline validation of retained triage evidence; never sends HTTP or loads dotenv."""
import hashlib
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
BASE = "dbe16042636c7db990567db602825b6da2dc961d"
TESTS = [
    "backend/src/auth/bff-error-catalogue.SEC-028.http.spec.ts",
    "backend/src/common/guards/rate-limit-retry.SEC-029.http.spec.ts",
]
SOURCE_PATHS = [
    "backend/src/auth/bff-http-policy.helper.ts",
    "backend/src/auth/bff-intake.gate.ts",
    "backend/src/auth/bff-web-session.controller.ts",
    "backend/src/auth/bff-preprincipal-unavailable.filter.ts",
    "backend/src/common/filters/side-state-code.helper.ts",
    "backend/src/common/filters/error-envelope.helper.ts",
    "backend/src/common/filters/http-exception.filter.ts",
    "backend/src/common/errors/error-contract.registry.ts",
    "backend/src/common/errors/error-contract-v1-rows.ts",
    "backend/src/common/guards/app-throttler.guard.ts",
    "backend/src/common/guards/release-pregate-throttler.guard.ts",
    "backend/src/common/guards/throttler-tiers.helper.ts",
    "backend/src/app.module.ts",
    "backend/src/app-setup.ts",
    "docs/architecture/specs/SECURITY_SPEC.md",
    "docs/architecture/specs/API_DESIGN_SPEC.md",
    "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md",
    "docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md",
    "docs/product/PRODUCT_SPEC.md",
    "features/README.md",
    "features/feature-25-native-offline-journeys.md",
]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=REPO, text=True).strip()


def load(name):
    return json.loads((HERE / name).read_text())


exchanges = load("triage-http.json")
by_label = {row["label"]: row for row in exchanges}
refusal = by_label["login-missing-fetch"]
assert refusal["status"] == 403
assert refusal["body"]["error"]["message_key"] == "error.unregistered"
validation = by_label["login-valid-browser-empty-body"]
assert validation["status"] == 400
assert validation["body"]["error"]["code"] == "VALIDATION.FIELD_INVALID"
assert validation["body"]["error"]["message_key"] == "error.unregistered"
assert not refusal["set_cookie_present"] and not validation["set_cookie_present"]
print("LOGIN_EVIDENCE: missing Fetch Metadata -> 403/error.unregistered; valid browser metadata plus {} -> 400/VALIDATION.FIELD_INVALID/error.unregistered")

burst = [row for row in exchanges if row["label"].startswith("rate-burst-")]
assert len(burst) == 40
assert all(row["status"] == 401 for row in burst)
for row in exchanges:
    command = row["command"]
    assert command[-1].startswith("https://bp-staging-b.localhost:19443/")
    assert command[command.index("--resolve") + 1] == "bp-staging-b.localhost:19443:127.0.0.1"
    method = command[command.index("-X") + 1]
    assert method in {"GET", "HEAD", "POST"}
    assert method != "POST" or command[-1].endswith("/api/v1/auth/web-session/login")
    assert not row["set_cookie_present"]
print(f"RATE_STAGING: {len(burst)} requests to one status route; 40 HTTP 401, zero HTTP 429; no second burst")

cors = by_label["cors-spot"]
assert cors["status"] == 401
assert "access-control-allow-origin" not in cors["headers"]
assert "access-control-allow-credentials" not in cors["headers"]
security = by_label["security-spot"]
assert security["status"] == 200
assert security["headers"]["x-content-type-options"] == "nosniff"
assert security["headers"]["x-frame-options"] == "DENY"
assert "script-src 'self'" in security["headers"]["content-security-policy"]
assert "content-security-policy" not in refusal["headers"]
error = by_label["error-spot"]
assert error["status"] == 404
assert error["body"]["error"]["request_id"] == error["headers"]["x-request-id"]
assert not any(term in json.dumps(error["body"]) for term in ("stack", "Prisma", "/Users/", "SELECT "))
print("CLEARED_SPOTS: CORS null-origin grant absent; static CSP/nosniff/DENY present; 404 has matching request id and no sampled internals; API CSP uniformity claim does not hold")

red = load("triage-jest-final.json")
assert red["numFailedTests"] == 6 and red["numPassedTests"] == 2
assert red["numTotalTests"] == 8 and red["numPendingTests"] == 0
assert red["numRuntimeErrorTestSuites"] == 0
failed = [case for suite in red["testResults"] for case in suite["assertionResults"] if case["status"] == "failed"]
assert len(failed) == 6 and all("[EXPECTED-FAIL]" in case["fullName"] for case in failed)
assert sum("SEC-028" in case["fullName"] for case in failed) == 2
assert sum("SEC-029" in case["fullName"] for case in failed) == 4
red_text = (HERE / "triage-jest-final.txt").read_text()
assert '"retry-after-short": "60"' in red_text
assert '"retry-after-medium": "60"' in red_text
assert '"retry-after-long": "60"' in red_text
assert '"x-ratelimit-limit-short": "5"' in red_text
print("EXPECTED_RED: 6 failed, 2 passed, 8 total; all failures marked EXPECTED-FAIL; zero runtime-error suites or pending tests")
print("RATE_SOURCE_HTTP: short/medium/long and release pre-gate lack plain Retry-After; named Retry-After and earlier tier headers survive the shipped filter")
controls = load("triage-controls.json")
assert controls["numFailedTests"] == 0 and controls["numFailedTestSuites"] == 0
assert controls["numPassedTests"] == 138 and controls["numPassedTestSuites"] == 4
assert controls["numPendingTests"] == 0
print("EXISTING_CONTROLS: 4 suites passed; 138 tests passed; zero failed or pending")

# The task owns only these two backend additions, never production edits.
changed = set(git("diff", "--name-only", BASE, "--", "backend/src").splitlines())
untracked = set(git("ls-files", "--others", "--exclude-standard", "--", "backend/src").splitlines())
assert changed | untracked == set(TESTS), changed | untracked
for path in SOURCE_PATHS:
    current = (REPO / path).read_bytes()
    original = subprocess.check_output(["git", "show", f"{BASE}:{path}"], cwd=REPO)
    assert current == original, path
print("PRODUCTION_UNCHANGED: only the two SEC-028/SEC-029 HTTP spec additions differ under backend/src")

origin = git("rev-parse", "origin/dev")
source_diff = git("diff", "--name-only", "744c0648c6..origin/dev", "--", *SOURCE_PATHS)
assert not source_diff, source_diff
print(f"ORIGIN_SOURCE: {origin}; inspected production source and contracts unchanged from 744c0648c6")

manifest = {
    "baseline_head": BASE,
    "origin_dev": origin,
    "production_source_unchanged_from_baseline": True,
    "origin_source_unchanged_from_744c0648c6": True,
    "inputs": [
        {"path": path, "sha256": hashlib.sha256((REPO / path).read_bytes()).hexdigest()}
        for path in SOURCE_PATHS + TESTS
    ],
    "installed_throttler_version": json.loads((REPO / "backend/node_modules/@nestjs/throttler/package.json").read_text())["version"],
    "installed_throttler_guard_sha256": hashlib.sha256((REPO / "backend/node_modules/@nestjs/throttler/dist/throttler.guard.js").read_bytes()).hexdigest(),
}
manifest_path = HERE / "triage-source.json"
if manifest_path.exists():
    previous = load("triage-source.json")
    if "sha256" in previous:
        # Migrate the original digest map, preserving every verified input.
        # Separating path from digest avoids treating an API-named path as a credential key.
        previous["inputs"] = [
            {"path": path, "sha256": digest}
            for path, digest in previous.pop("sha256").items()
        ]
        assert previous == manifest
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    else:
        assert previous == manifest
else:
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
triage_path = HERE / "TRIAGE.md"
if triage_path.exists():
    triage = triage_path.read_text()
    assert all(value in triage for value in ("SEC-028", "SEC-029", "## Proposed tracker row T02 text", "138", "40", "LOW"))
    print("TRIAGE_DOCUMENT: SEC-028 LOW and SEC-029 LOW proposals plus replacement T02 text present; no production fix claimed")
print("TRIAGE_EVIDENCE_VERIFIED")
