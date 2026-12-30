# Defense T16 — self-host intrusion rules, 2026-12-07

## Scope and decision

Bounded deliverable: configuration and an offline synthetic-log proof, NOT a
deployment, running prevention service, release approval or a canonical backend
verification receipt. Base revision observed with `git rev-parse HEAD`:
`744c0648c6eae4f773729a9765290713aed15eec`; branch observed with
`git branch --show-current`: `feature/def-t16-crowdsec-20261207`.

Owner input read in full: the job prompt and the external
`roadmap/launch-todos/security-adversarial-loop.md` (332 lines), especially part
8's tool-set row “Self-host intrusion blocking | CrowdSec or fail2ban on the
self-host box”, part 2's alerting/test requirements, and the local-only/no-real-
data rules. This job authorizes choosing one tool and an offline parser/filter
fallback if its executable is not installed. No attack tool is needed.

Choose **fail2ban**, with local filters over a small JSON-to-fixed-line
projection. For these three explicitly scoped signals, an owned projection and
log-only action avoid adding an engine/API/bouncer or reputation-sharing path.
This is a reversible design recommendation, not an external performance claim.

The core falsifier is a whole-school outage caused by one device. Source IP
cannot distinguish devices sharing school/carrier NAT. Therefore all three
jails are explicitly OFF, and even opt-in activation only emits local log
observations (`enforcement=none`). There is no real IP-ban duration: the
configured `bantime` is a 300/600/300-second observation-suppression ticket.
SECURITY_SPEC §1.2 and INV-SEC-080 preserve the existing application budgets;
INV-SEC-005 governs the redacted projection. No application limit is changed.

## Delivered boundary and acceptance mapping

- `deploy/selfhost/intrusion/README.md`: decision, format/source citations,
  threshold table, school allowlisting, trust boundaries, explicit activation,
  rollback and host-only verification. Root self-host README links to it.
- `normalize.py`: reads stdin only; parses bare Caddy access JSON, Docker
  json-file envelopes, timestamp-prefixed Docker output and the current Nest
  RolesGuard JSON message. Outputs only UTC second, closed event and validated
  IP (or `unattributed` for a backend denial). Drops raw URLs, headers, cookies,
  bodies, request IDs, route/tenant/principal values and malformed input.
- `filter.d/brightpath-{login,scanner,authz}.conf`: actual fail2ban expressions
  tested by the plain-Python fallback, not duplicated regexes in the test.
- `jail.d/brightpath.conf`: login 20/300 s, scanner 6/120 s, API-denial proxy
  15/120 s; explicit UTC, numeric-address-only attribution, loopback ignoreip,
  no DEFAULT overrides affecting unrelated host jails.
- `action.d/brightpath-observe.conf`: fixed local logger calls only. No packet
  filtering, Cloudflare API, mail, bouncer or account/session mutation.
- `fixtures.json`, `test_offline.py`: synthetic source-shaped positive/negative
  fixtures and a clearly separated threshold-window MODEL. No captured staging
  records, real school data or credential values are fixtures.

The backend's structured `authz_denied` JSON has no address by design
(`backend/src/auth/authz-denial-log.helper.ts:35-44`); its caller is
`roles.guard.ts:278-283`. It remains unattributed and matches no host jail.
The repeated-denial jail instead observes Caddy `/api/v1/*` 403s, excluding
login. That is a proxy, not a proven tenant-isolation attack. No backend-global
threshold or safe request-to-device correlation is claimed.

Caddy source: `deploy/selfhost/Caddyfile:15-29,126-129` and
`staging/Caddyfile.staging:9-24,95-98` select filtered JSON/stdout. Compose
`docker-compose.yml:19-23,403-420` uses rotated Docker json-file logs, not a
host access-log mount. Production forwards Cloudflare's header to upstreams
but Caddy's connecting peer is the tunnel connector; staging uses its peer.
The normalizer has separate explicit modes, requires configured trusted peers
for Cloudflare, and rejects ambiguous/forged/invalid address forms. Host proof
of the network/header trust boundary remains required.

Scanner paths match even on status 200 because the existing SPA fallback can
serve index.html for probes. Native `/auth/v1/token` failures are NOT called
password-login failures: redaction removes `grant_type`. API 403s may include
benign CSRF/stale-permission errors; 404-hidden authorization denials and novel
or encoded scanner paths are outside this finite detector. These limitations
would falsify any claim of complete intrusion coverage, which is not made.

## Commands executed and results

Runtime/tool discovery (exit 0):

    python3 --version; command -v fail2ban-regex || printf '%s\n' 'NOT INSTALLED: fail2ban-regex'; command -v crowdsec || printf '%s\n' 'NOT INSTALLED: crowdsec'; git config core.hooksPath

Observed lines:

    Python 3.9.6
    NOT INSTALLED: fail2ban-regex
    NOT INSTALLED: crowdsec
    .husky

The installed Nest logger was exercised without starting the application,
loading dotenv or connecting to a service. From `backend/` (exit 0):

    node -e 'const {Logger}=require("@nestjs/common"); new Logger("RolesGuard").warn(JSON.stringify({event:"authz_denied",route:"GET /fixture/:id",reason:"ROLE_INSUFFICIENT",request_id:"synthetic-t16"}));'

Observed full line (the fixture uses a fixed PID/date rather than this live PID):

    [Nest] 43538  - 12/07/2026, 11:25:46 PM    WARN [RolesGuard] {"event":"authz_denied","route":"GET /fixture/:id","reason":"ROLE_INSUFFICIENT","request_id":"synthetic-t16"}

Offline proof command:

    PYTHONDONTWRITEBYTECODE=1 python3 deploy/selfhost/intrusion/test_offline.py

Initial execution failed (exit 1):

    FAIL T16 offline proof: backend-nest-docker-envelope: wrong projection

The diagnostic invocation of `normalize.stamp` returned the exact error:

    ValueError: Invalid isoformat string: '2026-12-07T12:00:00.123456789+00:00'

Root cause/fix: Python 3.9's ISO parser did not accept Docker's nanosecond
fraction. The normalizer now reduces that fraction to microseconds before ISO
parsing. Both a Docker envelope and timestamp-prefixed Nest fixture exercise it.

Mutation proof: temporarily replaced `event=login_failure` in the ACTUAL login
filter with `event=login_rule_removed`; no assertion or fixture was removed.
The same offline command failed with exit 1, as expected:

    FAIL T16 offline proof: login-401: expected ['brightpath-login'], got []

Restored the filter with a targeted patch and reran the same command (exit 0).
Observed selected lines:

    PASS safety: all 3 jails OFF; action only logs enforcement=none
    CASE scanner-dotenv-spa-200: projection=scanner_path jails=brightpath-scanner
    CASE benign-admin-navigation: projection=none jails=none
    CASE cloudflare-untrusted-tunnel: projection=none jails=none
    CASE backend-nest-docker-envelope: projection=backend_authz_denied jails=none
    PASS fixtures: 37 cases; 15 projected; 22 ignored
    PASS attribution: backend authz_denied stays unattributed; no host jail matches
    PASS window model: brightpath-login maxretry=20 findtime=300s suppression=300s; boundary/expiry/rearm/allowlist
    PASS window model: brightpath-scanner maxretry=6 findtime=120s suppression=600s; boundary/expiry/rearm/allowlist
    PASS window model: brightpath-authz maxretry=15 findtime=120s suppression=300s; boundary/expiry/rearm/allowlist
    PASS shared-NAT safety: school allowlist suppresses alerts; no action blocks any device
    PASS source contracts: Caddy JSON/stdout/query redaction and backend authz_denied emitter
    PASS CLI: stdin projection and missing trusted-peer refusal
    NOT RUN native fail2ban-regex: executable not installed; Python regex expansion used
    PASS T16 offline proof (stdlib parser/regex checks and window model only)

The proof verifies positive/negative matching, both IP families, mapped IPv4,
source validation, Cloudflare-header ambiguity, no spoofed-forwarding trust in
peer mode, oversized/malformed input, no credential/query echo in projections,
CLI streaming/trust refusal, explicit default-OFF and exact log-only actions.
The window model checks maxretry-1/maxretry, stale samples, rearm and allowlists;
it is not evidence of a running fail2ban daemon's behavior.

Additional command (exit 0):

    python3 -c 'import ast,pathlib; files=sorted(pathlib.Path("deploy/selfhost/intrusion").glob("*.py")); [ast.parse(p.read_text(),filename=str(p)) for p in files]; print(f"PASS Python syntax: {len(files)} intrusion scripts")'; git diff --check && printf '%s\n' 'PASS git diff --check'

Observed:

    PASS Python syntax: 2 intrusion scripts
    PASS git diff --check

## Tested-input SHA-256 binding

Command: `shasum -a 256` followed by the paths below (exit 0). These are
source/config/fixture digests, not a deployment receipt. This document is not
self-hashed. The final commit binds it and the operator documentation.

    c70cd11a27b0a8d2901949ba757d298e845bfdf79260b151fee4518f15afeb2e  deploy/selfhost/intrusion/normalize.py
    cc5264217d7ae18447e99df4fc150da49bf95314f0e3cc2243eb1534dcd14427  deploy/selfhost/intrusion/test_offline.py
    080e2c61688986bfe50b86f0e5ab5d1479147646957e5067fd7afac5a9378b52  deploy/selfhost/intrusion/fixtures.json
    49f4105675be19c9f72f41dd78af653e9b496bdba2ee974b865f221e234c5934  deploy/selfhost/intrusion/jail.d/brightpath.conf
    a6106bf42b90b5886e0be6387389d9f1d9b374fb4db8d40a6c5163af3ff2d480  deploy/selfhost/intrusion/filter.d/brightpath-login.conf
    f1c839dd9de960b0024eca4c7e5ac88a4e32147295cddec85e7252a1a4f802e4  deploy/selfhost/intrusion/filter.d/brightpath-scanner.conf
    07e22f16d14b9246d6c90a09865d7a13565b766c88eb2b36d3a5b872140f0622  deploy/selfhost/intrusion/filter.d/brightpath-authz.conf
    f5ac0b29dbdd6d6db3515dbcba44da0a132faf33374cb563d0761e4c922825c7  deploy/selfhost/intrusion/action.d/brightpath-observe.conf
    ac62836da3694809292657b70b84a26cf7b64360f97d60a71e4a569879914019  deploy/selfhost/Caddyfile
    7b9e47acee19ebbacd53f24368082a9de8778faf0e9e5a539608b41d6040cea7  deploy/selfhost/staging/Caddyfile.staging
    0c25bb42068806d78b7e01a89d2b599772733c236367cbcc690ccd030eb0f825  backend/src/auth/authz-denial-log.helper.ts

## NOT RUN / what remains after deployment

No live/local-stack deployment, migration, package installation, raw staging-log
collection, host-file installation, network enforcement or hosted-service call
was part of this proof. Only synthetic local stdin inputs were exercised. No
sandbox command refusal occurred; unavailable executables were reported, not
installed or worked around with fabricated native output.

Host rehearsal must still prove native fail2ban filter/date parsing, merged
jails/action/UTC/allowlist settings, real log formats and trustworthy client
addresses, collector permissions/rotation/cursors/restart/clock/heartbeat,
receipt of the local syslog message, and a legitimate second device sharing
the attacking device's school NAT. Production/tunnel ingress was not tested.
Owner channel delivery and heartbeat tests (roadmap part 2C) are separate and
NOT RUN; syslog alone does not notify the owner. IP-data retention is owner-gated.

Actual blocking or principal/session containment remains a separate approved
change, not an automatic next switch. Rollback for this optional observation is
to disable only the three named jails and stop their recorded collectors; no
firewall rule is installed. Completion here is limited to the requested inert
configuration and offline fallback proof, not CODE-CONVERGED or RELEASE-READY.
