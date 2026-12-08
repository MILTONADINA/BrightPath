# T16 — self-host intrusion observation (OFF by default)

## Decision and safety contract

Recommend **fail2ban**, with owned filters and a local, log-only action, for this
bounded self-host stack. Caddy already emits JSON to stdout; a small stdlib
projection makes its records deterministic enough for fail2ban expressions.
We do not need CrowdSec's additional engine/API/bouncer components or shared
reputation for these three local signals. This is a design choice, not a
benchmark or a claim that CrowdSec is unsafe.

There is deliberately **no automatic IP ban**, even after enabling these jails.
A school, household or carrier can put many devices behind one address. An IP
cannot distinguish the offending device. Increasing a threshold does not fix
that ambiguity. The existing backend identifier/address/global abuse budgets
remain authoritative (SECURITY_SPEC §1.2, INV-SEC-080); these files do not change
them. A host firewall ban would also be misplaced behind Cloudflare Tunnel:
the TCP peer is the connector, not the school's device.

`enabled = false` is explicit in every jail. Nothing references these files
from Compose, and this task does not install a collector or start a service.
The only action calls the host's local `logger`, always with `enforcement=none`.
Fail2ban's `bantime` is an observation-ticket suppression duration, NOT a traffic
ban duration. No firewall, bouncer, Cloudflare API, hosted reputation service,
email delivery or account mutation is configured. Do not substitute a distro
`banaction`. True per-device containment needs an approved, server-verified
principal/session signal and a separate authorization/revocation design.

## What is parsed, and where the format comes from

- `../Caddyfile:15-29,126-129` and
  `../staging/Caddyfile.staging:9-24,95-98` select JSON, stdout and credential/query
  redaction. The Caddy access object supplies `ts`, `logger`, `status` and
  `request.{method,uri,remote_ip,headers}`. Only `http.log.access[.<name>]` records
  are accepted; error logs are not counted as a second request.
- `../docker-compose.yml:19-23,403-420` uses Docker `json-file`, bounded to three
  10 MB files per service. These are container stdout/stderr logs, not a
  `/var/log/caddy/access.log` mount. There is no intrusion-file volume today.
  `../docker-compose.staging.yml:159-170` mounts the staging Caddyfile instead.
- `backend/src/auth/authz-denial-log.helper.ts:35-44` emits JSON with exactly
  `event`, `route`, `reason`, `request_id`; `roles.guard.ts:278-283` logs it via
  Nest WARN. `backend/src/main.ts:19` uses the default Nest logger. A direct
  invocation of the installed Nest Logger was exercised for this task (see the
  evidence document); it adds `[Nest] ... WARN [RolesGuard]` before the JSON.
- The normalizer accepts bare Caddy JSON, Docker json-file envelopes
  (`log`, `stream`, `time`) and timestamp-prefixed `docker logs --timestamps`
  output. Backend records need the Docker timestamp; locale-formatted Nest
  dates are never guessed. Docker nanoseconds are reduced to microseconds for
  Python 3.9 compatibility, then projected to a UTC second.
- Backend denials intentionally have **no source IP**. They project to
  `backend_authz_denied source=unattributed`, which no host jail accepts.
  There is no invented address, request-ID correlation, or modification of the
  backend's privacy contract. These entries can support a future global alert
  pipeline, but this task does not implement a backend-global threshold alert.

`fixtures.json` contains named synthetic cases; each `log` field is a raw
record/envelope/string in those formats, not a captured staging request or
school record. Test documentation addresses are not deployment allowlists.
The test report names each matching/nonmatching case without echoing input.

## Rules and thresholds

All thresholds below are provisional **observation** settings, not approved
school capacity, authentication limits or blocking policy.

| Jail | Projected event / condition | Threshold | Suppression / traffic ban |
| --- | --- | --- | --- |
| brightpath-login | POST `/api/v1/auth/web-session/login`, 401 or 429 | 20 / 300 s per address | 300 s / none |
| brightpath-scanner | GET/HEAD/POST to `/.env[.<suffix>]`, `/wp-login.php`, `/admin.php`, `/.git[/...]`, `/backup.zip`, `/backup.sql`, `/backup.tar.gz` | 6 / 120 s per address | 600 s / none |
| brightpath-authz | `/api/v1/*` except login, HTTP 403 | 15 / 120 s per address | 300 s / none |

Login path/method: `backend/src/auth/bff-web-session.controller.ts:64,76-96`;
credential rejection becomes 401 in `bff-provider-exchange.helper.ts:12,129-149`.
429 is a budget-pressure indicator, not proof of a wrong password. Success,
503 outages, other methods and login 403s are excluded. Native
`/auth/v1/token` errors are deliberately excluded: the query redaction removes
`grant_type`, so a token error cannot reliably be called a password-login error.

Scanner detection counts the explicit path even on 200: the SPA fallback in
`../Caddyfile:116-123` can return index.html for an unknown scanner path.
Normal `/admin` navigation and `/.well-known/security.txt` do not match. This
is an explicit, finite path list, not a WAF; encoded/novel paths are not covered.

API 403 is only an authorization-denial **proxy**, not proof of cross-tenant
probing. CSRF failures or stale UI permissions can also produce it; some real
out-of-scope requests deliberately return 404 and are not counted. Structured
backend denial records are kept separate and not double-counted into this jail.
Ordinary 401s, Storage denials, bodies, account identifiers and raw URLs do not
enter this rule. None of these signals alone proves malicious intent.

## Address custody and allowlists

- Local staging: choose `--source peer`; use Caddy's `request.remote_ip` only.
  Ignore all caller-supplied forwarding headers. Docker Desktop/NAT may make
  this a bridge address; host verification must establish actual attribution.
- Tunnel host: choose `--source cloudflare --trusted-peer <connector-IP/CIDR>`.
  Peer membership is checked before accepting exactly one case-insensitive
  `CF-Connecting-IP` header with exactly one valid IP value. No DNS, comma list,
  IPv6 zone suffix or fallback to the connector is allowed. IPv4-mapped IPv6
  normalizes to IPv4. The trusted peer must be the narrowly verified connector,
  never a whole Docker/private range for convenience. This protects parsing,
  but does not itself prove Cloudflare is the only ingress or overwrites the
  header; that proof remains a host prerequisite.
- In an operator-owned `jail.d/zz-brightpath.local`, set each jail's `ignoreip`
  to loopback plus approved school NAT addresses/CIDRs and operator/break-glass
  addresses. Preserve `127.0.0.0/8 ::1` when replacing the list. Record owner,
  reason and expiry for every non-loopback entry. Do not allowlist the connector
  instead of recovering the client address. Allowlisting suppresses observation
  alerts, not the backend's existing security controls. A school not yet on this
  list is still safe from a whole-school ban because the action never blocks.
- No `[DEFAULT]` overrides: unrelated host jails must not inherit our settings.

## Offline proof (safe now)

From the repository root:

    PYTHONDONTWRITEBYTECODE=1 python3 deploy/selfhost/intrusion/test_offline.py

Python 3.9+ stdlib only. It loads the actual jail/filter/action files, expands
`<HOST>` to a numeric-address expression and validates every captured address
with `ipaddress`. It checks positive/negative log projections, trust-header
attacks, IPv4/IPv6, source contracts, CLI trust refusal, default-OFF and log-only
invariants. Its separately labelled window model checks maxretry - 1 versus
maxretry, expiration, suppression/rearm and school/loopback allowlists. It does
NOT claim to test fail2ban's native date detector, runtime or action execution.
The installed-tool check reports when `fail2ban-regex` is absent; no package is
downloaded by the proof. The evidence file records the red/green filter mutation.

## How an operator would switch on observation (NOT RUN here)

Only after owner-approved rehearsal on an isolated Linux staging host:

1. Install/review a pinned distribution fail2ban package and Python 3.9+ via the
   approved publisher. Record versions, package provenance and the final native
   config dump. Do not install an unreviewed container image or mount a Docker
   socket into a detector. Run the offline proof first.
2. Copy `filter.d/*.conf`, `action.d/brightpath-observe.conf`, and
   `jail.d/brightpath.conf` into the corresponding `/etc/fail2ban/` directories.
   Keep them disabled. Put `normalize.py` in an operator-owned read-only path.
   Arrange a protected `/var/log/brightpath/intrusion.log`, owner root, mode 0600,
   and a single serialized append sink. Never let application code write it.
3. Supervise a collector that reads ONLY the recorded staging Caddy/backend
   container IDs using `docker logs --follow --since 0s --timestamps ID`, with
   both stdout and stderr piped through the projection before any persistence.
   Use `--source peer` locally, or the verified connector peer option on a
   tunnel host. No Compose invocation is needed for collection (and no implicit
   environment-file loading). The parser reads stdin only and writes sanitized
   events to stdout and counters to stderr. The supervisor/single writer is a
   host integration requirement, not a service shipped by this task. Grant only
   the necessary log-reading access: Docker-group membership is powerful.
4. Verify rotation/reopen, collector exit/restart, counters/heartbeat and disk
   bounds without ever saving raw backend/Caddy input. Apply the owner's approved
   IP-data retention/access/deletion policy before collection; no new retention
   period is approved here. Restart with an explicit cursor/`--since` policy to
   avoid replay/double counts or silent gaps.
5. On synthetic normalized log files, run native `fail2ban-regex` for EACH filter,
   with `--datepattern '^%Y-%m-%dT%H:%M:%SZ' --timezone UTC`. Run
   `fail2ban-client -t` and inspect the merged config (including local overrides)
   to confirm the action remains `brightpath-observe`, the source log is correct,
   time is UTC and allowlists are present. Validate these CLI options against the
   pinned package's `--help`; they were not exercised on this Mac.
6. In the local override, set `enabled = true` for these three named jails only,
   set their explicit `ignoreip` lists, and reload the staging fail2ban service.
   Confirm their status individually. Feed a synthetic burst through the real
   log input; assert local `brightpath-intrusion` journal entries arrive with
   `enforcement=none`, and that another device on the SAME simulated school NAT
   still completes a legitimate journey. This enables observation, NOT banning.

Do not run those steps on a production host as part of this task. Syslog is not
an owner notification channel: routing, delivery proof and heartbeat alerts are
separate owner-gated integration with roadmap part 2C. No claim of prevention,
alert delivery, launch readiness or live protection follows from offline PASS.

Rollback: disable only these three named jails, reload the detector, stop only
their recorded collector processes, and confirm they are absent from status.
No network rule needs removal because none is installed. Keep/dispose of evidence
under the approved incident/retention policy; do not delete host logs ad hoc.

## Still host-only / owner-gated

Native filter/date parsing and merged configuration; real container log format
and timestamps; actual client-IP/header custody on both staging and tunnel;
clock synchronization; rotation/cursors/duplication/gaps; least-privilege log
access; syslog receipt, owner routing and heartbeat; realistic school-rush
false-positive tuning; shutdown/restart and same-NAT legitimate-device proof.
Any actual blocking, session containment or production activation needs separate
approval and target-bound tests. See the source-bound evidence at
`docs/evidence/defense-t16-intrusion-prevention-20261207.md`.
