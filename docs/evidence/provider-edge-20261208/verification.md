# Provider-edge SEC-058..065 — local verification, not release closure

## Decisions taken

- Retained and completed the interrupted worker's local changes; no unrelated
  work was discarded. INV-SEC-146 retains the branch's provider-edge clause (originally INV-SEC-142), renumbered to the next free SEC id on the combined train.
- Feature 42 FR-003/015 requires live provider-session revocation and explicitly
  forbids positive caches. Replaced the inherited five-second positive cache
  with a production read on every check. Both Passport intake and the snapshot
  builder used by earlier global guards enforce it before their scope reads. An
  ordinary guarded request can therefore perform two provider reads; each
  application wait is bounded at 1000 ms. This is not a database-query cancel.
- Retained ADR-012 O2's recorded 3600 s access lifetime; JWT expiry is not used
  as logout. The existing native backend logout already commits its cutoff
  before provider I/O and its focused suite is included in the run.
- Kept direct native password/refresh and local logout routes. Closed unused
  public provider ceremonies; backend ceremonies and administrative SDK Auth use
  the configured private gateway, not a client-controlled target.
- Registered the two new node:test files at gate [71], keeping existing floors
  and adding floors 7 and 6. Backend specs are auto-discovered by Jest.
- Updated one tenancy-triage citation from line 209 to 218 and re-pinned the
  same 304 row identities/classes/rationales. No baseline or threshold grew. The
  gate's pre-existing unused argument/helper were removed to satisfy lint; its
  38-case selftest and the normal gate both passed.

## Executed local checks

- Restored focused backend run: 15 suites, 201 tests, exit 0, two workers.
  Includes native-session, Passport, MFA, pre-scope revocation, global snapshot,
  query-count preservation, ceremony runtime and internal provider transport.
- Restored node:test run: 13 tests, 13 pass, zero fail/skip/cancel, exit 0.
  Parsed compose/Envoy plus real isolated Caddy HTTP routing/origin tests and
  local HTTP provider-probe tests. No provider responses are invented as stack
  evidence; the local HTTP servers are explicitly test fixtures.
- Existing self-host portal proxy regressions: 9 passed, 0 failed, exit 0.
- Backend TypeScript production-project noEmit: exit 0, run once in background.
- OpenAPI freshness: fresh deterministic export exactly matches tracked JSON,
  exit 0. No DTO/controller changed and no generated files were hand-edited.
  Backward compatibility and response-schema gates both exited 0 with unchanged
  reviewed exceptions/omissions.
- Changed backend TypeScript ESLint (zero warnings), changed JavaScript ESLint,
  shell syntax, diff whitespace, spec traceability, tenancy invariants,
  behavioral proofs and ratchet-maintenance policy all exited 0.
- Full backend/portal/Flutter suites: NOT RUN (orchestrator), as instructed. No
  canonical coverage, convergence, production deployment or live closure is
  claimed from these focused runs.

## Mutation proof (expected failing runs, then restored passing runs)

Raw logs are stored byte-for-byte in the adjacent deterministic `.log.gz`
archives (view with `gzip -dc PATH.log.gz`); this preserves the test runner's
whitespace without introducing source-diff whitespace errors. The manifest binds
both archive digests and the original decompressed log digests.

| Finding/control      | Removed/weakened control                      | Expected failing evidence                                                                                   |
| -------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| SEC-058              | token refill 10 -> 100                        | mutation-edge.log: missing-or-weak token rate assertion                                                     |
| SEC-059              | production liveness adapter disabled          | mutation-backend.log: provider logout resolves instead of rejecting, including global-guard pre-scope entry |
| SEC-060              | public recover reopened                       | mutation-edge.log: recover returns 200 instead of 404                                                       |
| SEC-060 preservation | private ceremony/SDK destination removed      | mutation-backend.log: public destination observed instead of api-gw                                         |
| SEC-061              | refresh rotation disabled                     | mutation-edge.log: false instead of true                                                                    |
| SEC-062              | Envoy default denial replaced by Studio route | mutation-edge.log: hostile case path has no direct 404                                                      |
| SEC-063              | foreign-Origin matcher disabled               | mutation-edge.log: foreign-Origin POST returns 200 instead of 404                                           |
| SEC-064              | backend MFA denial bypassed                   | mutation-backend.log: provider-only aal2 regression resolves true                                           |
| SEC-065              | password minimum 12 -> 6                      | mutation-password.log: password policy assertion fails                                                      |
| SEC-058 probe        | unsafe settings booleans accepted             | mutation-probe.log: missing expected parser exception                                                       |

The edge mutation run failed 6 tests, password mutation 1, probe mutation 1; the
backend mutation run failed all four targeted suites. These RED runs are
mutation evidence, not failed final gates. All mutations were restored before
the final GREEN runs recorded above.

## Latency notes

Restored test output, verbatim:

    SEC-059 synthetic storage harness: n=30 p50_ms=2.454 p95_ms=4.503; NOT a stack benchmark

This measures the helper with a mocked one-millisecond storage wait under local
host scheduling. It is NOT PostgreSQL/provider/network latency. End-to-end
production-profile p50/p95 (including both liveness entry paths), permission to
read provider-owned auth.sessions, provider-only logout, refresh-family
behavior, and byte-capability CORS require RETEST-ON-STACK in the settings
runbook.

## Existing assertion/fixture changes

- deploy/selfhost/tests/regression.sh:1234-1239: successful provider health
  forwarding -> successful allowlisted settings forwarding AND explicit 404 for
  provider health. The unsupported-route success assertion was replaced by the
  secure outcome; the forwarding preservation assertion remains.
- deploy/selfhost/tests/regression.sh:1294-1306: GET password-grant fixtures ->
  POST fixtures. Missing/bad IP refusals, trusted limiter-key overwrite and
  Storage preservation assertions are retained.
- No existing backend assertion was deleted or weakened. The SDK-admin fixture
  uses a syntactically valid synthetic UUID; the liveness fixture rejects any
  accidental business-scope read without touching an actual database.

## Same-shape sweep and remaining work

The snapshot builder can run before Passport: now guarded independently.
SupabaseService already uses SUPABASE_INTERNAL_URL; AuthModule's administrative
SDK client was the remaining public-admin call path and now uses it too. Backend
GoTrue ceremony/MFA adapters keep the public issuer but dispatch through the
private transport. BFF password/refresh/local logout remain on public routes
that are explicitly retained. No browser authority or native activation added.

Remaining native provider recovery:
apps/flutter/lib/core/auth/auth_actions.dart:100. The public self-host recovery
route is intentionally closed; migrate that disabled native journey to NestJS
before activation. No blanket exception was added for the old SDK call.

Hosted enumeration/CORS and CAPTCHA acceptance, independent provider-failure
alert delivery, shared-NAT demand calibration, provider parent-refresh-token
exceptions, enforce-mode staging evidence (separate job), real logout replay and
real added latency remain explicit owner prerequisites. Exact synthetic-only
retests and containment are in docs/ops/PROVIDER_AUTH_SETTINGS.md. This worker
changed no live provider configuration and applied no migration.

The requested self-check ran; local verification is not an approval to release.
