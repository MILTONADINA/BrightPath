"""Bounded, unauthenticated staging-B-only reproduction. No redirects or credentials."""
import json
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path

BASE = "https://bp-staging-b.localhost:19443"
ROOT = Path(__file__).resolve().parent
EXCHANGES = []
LAST = 0.0


def probe(label, path, method="GET", headers=(), body=None):
    global LAST
    time.sleep(max(0, LAST + 0.22 - time.monotonic()))
    command = [
        "curl", "-sk", "--connect-timeout", "5", "--max-time", "15",
        "--resolve", "bp-staging-b.localhost:19443:127.0.0.1",
        "-D", "-", "-X", method,
    ]
    if method == "HEAD":
        command.append("--head")
    for header in headers:
        command.extend(["-H", header])
    if body is not None:
        command.extend(["--data", body])
    command.append(BASE + path)
    LAST = time.monotonic()
    result = subprocess.run(command, capture_output=True, text=True, check=True)
    raw_headers, _, raw_body = result.stdout.partition("\n\n")
    lines = raw_headers.splitlines()
    status = int(lines[0].split()[1])
    response_headers = {}
    for line in lines[1:]:
        key, separator, value = line.partition(":")
        if separator:
            response_headers[key.lower()] = value.strip()
    # No credentials are requested or retained, even if a target unexpectedly sets one.
    cookie_present = "set-cookie" in response_headers
    response_headers.pop("set-cookie", None)
    parsed = json.loads(raw_body) if raw_body.strip() else None
    entry = {
        "label": label, "utc": datetime.now(timezone.utc).isoformat(),
        "command": command, "status": status, "headers": response_headers,
        "set_cookie_present": cookie_present, "body": parsed,
    }
    EXCHANGES.append(entry)
    error = (parsed or {}).get("error", {})
    rate = {k: v for k, v in response_headers.items() if "ratelimit" in k or k.startswith("retry-after")}
    print(f"{label}: status={status} code={error.get('code')} message_key={error.get('message_key')} rate_headers={json.dumps(rate, sort_keys=True)}", flush=True)
    return entry


probe("login-missing-fetch", "/api/v1/auth/web-session/login", "POST", (
    "Origin: " + BASE, "Content-Type: application/json"), "{}")
probe("login-valid-browser-empty-body", "/api/v1/auth/web-session/login", "POST", (
    "Origin: " + BASE, "Content-Type: application/json", "Sec-Fetch-Site: same-origin",
    "Sec-Fetch-Mode: cors", "Sec-Fetch-Dest: empty"), "{}")
cors = probe("cors-spot", "/api/v1/users", headers=("Origin: null",))
print("CORS_SPOT " + json.dumps({k: v for k, v in cors["headers"].items() if k.startswith("access-control-") or k == "vary"}, sort_keys=True))
security = probe("security-spot", "/", "HEAD")
print("SECURITY_SPOT " + json.dumps(security["headers"], sort_keys=True))
error = probe("error-spot", "/api/v1/strix-triage-not-a-route")
print("ERROR_SPOT " + json.dumps(error["body"], sort_keys=True))
# One burst, one unauthenticated route, at most 40 requests, below 5 requests/s.
# Stop on the first 429. A named medium tier can trigger without violating the short-tier cap.
for index in range(1, 41):
    entry = probe(f"rate-burst-{index:02}", "/api/v1/auth/web-session/status")
    if entry["status"] == 429:
        print(f"RATE_429 request={index} retry_after={entry['headers'].get('retry-after')} retryability={entry['body']['error'].get('retryability')}")
        break
else:
    print("RATE_429 not observed within the single authorized 40-request burst")
output = ROOT / "triage-http.json"
output.write_text(json.dumps(EXCHANGES, indent=2) + "\n")
print(f"HTTP_EVIDENCE exchanges={len(EXCHANGES)} output={output.relative_to(ROOT)}")
