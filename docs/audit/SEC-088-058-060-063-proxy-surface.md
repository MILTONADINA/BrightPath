# Public provider surface — SEC-088 / SEC-058 / SEC-060 / SEC-063

Scope: local Docker production stand-in and its staging route table, stacked on
068c5e769d7477597dd3f76a2433c6039efc3faf. This is local implementation/HTTP
verification, not deployment, release approval or findings-ledger closure.
The controlling task explicitly preserves the provider ceremonies Flutter uses;
ADR-005 keeps portal Auth behind NestJS. Invariants: INV-SEC-240..243.

## Ground truth and exact client inventory

| Caller | Observed source | Required public provider operation |
| --- | --- | --- |
| Native password sign-in | `apps/flutter/lib/core/auth/auth_actions.dart:51` | POST `/auth/v1/token?grant_type=password` with email/password |
| Native refresh | `apps/flutter/lib/core/api/native_session_refresh.dart:94,138` | POST `/auth/v1/token?grant_type=refresh_token` |
| Native sign-out, including local-clear fallback | `apps/flutter/lib/core/auth/auth_sign_out.dart:110`, `core/api/auth_session_clear.dart:37` | POST `/auth/v1/logout?scope=local` |
| Native reset-email request | `apps/flutter/lib/core/auth/auth_actions.dart:100` | POST `/auth/v1/recover`, including the SDK's optional S256 PKCE challenge |
| Server verification of public issuer | existing public-JWKS exception / `public-jwks.test.mjs` | exact GET `/auth/v1/.well-known/jwks.json`, without a client-address header |
| Native byte upload | `apps/flutter/lib/core/services/file_upload_http.dart:99` | PUT to the exact backend-issued signed-upload URL |
| Backend-issued byte download | `backend/src/storage/storage.service.ts`, `files/usage/files-read-storage.adapter.ts` | GET/HEAD signed-object URL, optional download filename |

The repository-wide Flutter credential-call search returned sign-in, refresh,
sign-out and recovery, not OTP/magiclink/signup/factors/OAuth or GET user/settings.
The lockfile pins gotrue 2.27.3. Its pub.dev archive was fetched in memory and
SHA-256 checked against the lockfile (no archive written into the repository):
`FLUTTER_SDK gotrue=2.27.3 lockfile_sha256=verified`. The implementation confirms
password responses include the user, sign-out defaults to local, and recovery
sends an optional PKCE challenge. There is no reason to retain GET user/settings
for these calls. This corrected an initial assumption that user hydration needed
an extra GET; the final proxy refuses both, even with a valid Bearer.

The earlier public recovery ban in INV-SEC-146 would break the actual Flutter
call. INV-SEC-242 explicitly supersedes only that blanket ban, preserving POST
recovery with budgets and a uniform acknowledgement. No native profile or
set-new-password destination is activated by this change.

## Fix, failure model and sweep

- Both actual Caddyfiles keep SEC-062's ordered prefix refusal first, then the
  same fail-closed Origin policy. Staging supplies its own exact portal origin.
  CEL compares Origin literally rather than treating configured `*` as a glob;
  wildcard, null and unconfigured settings reject every supplied Origin.
- Only the three native Auth POST paths above reach the new internal-only
  `provider-edge` sidecar. Token admits only one password or refresh grant.
  JWKS remains a credential-free, direct public read; all other Auth paths and
  methods terminate with generic 404 (production still checks client IP first).
- The stock pinned GoTrue limiter hard-codes burst 30. Its source was retrieved
  with `curl --fail --silent --show-error https://raw.githubusercontent.com/supabase/auth/v2.197.0/internal/api/apilimiter/apilimiter.go`;
  the token constructor ends in `}).SetBurst(30)`. A lower refill does not fix
  the initial 30 answers, so the provider settings were not weakened or used as
  a substitute for a proxy identity budget.
- The dependency-free Node sidecar reserves five password attempts per normalized
  email per first-attempt 900-second window before provider work. Attempts,
  including successes, consume admission. Source/global budgets, a separate
  refresh budget, 32 upstream calls maximum and five-second upstream deadlines
  bound the other retained credential routes. Client attribution is overwritten
  by Caddy: Cloudflare address in production, connecting peer in staging.
- SQLite transactions persist counters across restart; only keyed digests,
  counters/expiry and a generated local salt are stored. Expired entries are
  removed; the 10,000-row cap refuses rather than evicting active budgets.
  The non-root, read-only, capability-dropped sidecar has no host port and no
  database/edge network. Keep it a singleton with its named state volume;
  independent replicas or discarding that volume would defeat the budget.
- Recovery acknowledges after a 250-ms timer with fixed 200/body/size, without
  awaiting provider status/body/timing. Over-budget identities receive that same
  acknowledgement. Eligible calls forward only normalized email and a validated
  optional S256 challenge, never a client-controlled redirect. Upstream mail
  failure remains opaque. This is not a mail-delivery guarantee.
- Storage permits signed-object GET/HEAD and signed-upload PUT only. The raw
  query admits one nonempty token, optional download name for downloads, and no
  encoded/duplicate parameter escape. Bucket/object management, listing,
  capability minting, TUS, S3, unsigned reads/writes and transformations are 404.
  Storage, not the proxy, still validates signature, path and expiry.

Other-instance disposition:

| Surface | Disposition |
| --- | --- |
| `deploy/selfhost/Caddyfile` | Storage narrowed; public identity guard added; unused Auth reads removed; existing production hostile-Origin refusal retained and made configuration-safe. |
| `deploy/selfhost/staging/Caddyfile.staging` | Entire provider subtree forwarding replaced by the same exact route/Origin boundary; trusted peer attribution retained. |
| Base, staging and practice compose models | Same private guard/state volume inherited; staging origin explicitly overridden. Network checker admits exactly the three reviewed Caddy upstreams and rejects guard port/database-network/volatile-state/unreviewed-upstream mutations. |
| Envoy provider routes | Remain private to the compose network; backend BFF/Storage use that transport. Public Caddy refuses unsupported routes before Envoy. Existing Envoy CORS exact-origin and no-dashboard tests retained. |
| Portal BFF | No client/backend source change; continues using private provider transport and its independent password budget. |
| Existing proxy fixtures | Inline upstream fixtures explicitly substitute both provider targets for route-only tests. They are not password-budget proofs. Public-JWKS fixture now includes the real sidecar and persistent volume. |
| Asymmetric-JWT rehearsal helper | Its private provider sign-in and direct public JWKS verification do not require additional public credential routes; no change or migration execution authorized here. |

## Failing first on the base

Dependencies synchronized first with
`pnpm install --frozen-lockfile --prefer-offline` (`Done in 36.5s`). Every heavy
run was memory-admitted and prefixed with `nice -n 10`; Node test concurrency
was at most three (Docker attack tests one).

The attack test was initially authored at
`deploy/selfhost/tests/proxy-surface.test.mjs`, before either Caddyfile or guard
implementation was changed. It now lives at
`scripts/selfhost-proxy-surface.test.mjs`, alongside SEC-062's proof, and is
executed by `test_provider_public_surface` in the existing gate [71] regression
harness. This avoids changing the frozen CI gate or its direct-file census;
no census/floor/baseline was moved. An initial fixture-startup failure was not
counted as a security failure; subsequent healthy baseline runs produced the
following actual boundary assertions.

Base command:
`nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/proxy-surface.test.mjs`
(memory guard ran immediately before it). Result `ℹ fail 4`:

- SEC-088: `AssertionError [ERR_ASSERTION]: production GET /storage/v1/bucket exposed`
- SEC-058: `AssertionError [ERR_ASSERTION]: production 30 wrong passwords were answered without the five-attempt budget: first429=0`
- SEC-060 initially also caught the production compatibility regression:
  `AssertionError [ERR_ASSERTION]: production Flutter recovery must remain reachable`.
- SEC-063: `AssertionError [ERR_ASSERTION]: staging hostile Origin admitted`.

SEC-060 was then rerun staging-first, still before the fix:
`nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-060 deploy/selfhost/tests/proxy-surface.test.mjs`:
`AssertionError [ERR_ASSERTION]: staging GET otp unused ceremony exposed` (405,
not the required proxy 404).

Production SEC-063 was NOT REPRODUCED on the base. The same hostile-Origin test
would fail if production admitted it, but printed
`SEC063 production foreign_null_wildcard=404 exact_origin_native=200 cors_grants=none`
before failing against staging. Likewise, production already refused the unused
SEC-060 ceremonies; its separate defect was refusing the needed native recovery.

## Mutation and restored passing evidence

After the fix, each mutation was applied to actual source, tested with unchanged
assertions, then restored before the next mutation. No mutation flag or bypass
is shipped. Each following command was preceded by
`export TMPDIR="$HOME/.hermes/cache/scratch"; python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`.

| Finding | Removed protection | Expected failing command / decisive line |
| --- | --- | --- |
| SEC-088 | Replace both signed-download matchers with the original broad Storage subtree matcher | `nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-088 scripts/selfhost-proxy-surface.test.mjs` → `AssertionError [ERR_ASSERTION]: production GET /storage/v1/bucket exposed` |
| SEC-058 | Remove the password identity scope reservation, retaining source/global/provider limits | `nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-058 scripts/selfhost-proxy-surface.test.mjs` → `AssertionError [ERR_ASSERTION]: production 30 wrong passwords were answered without the five-attempt budget: first429=0` |
| SEC-060 | Return the real upstream recovery status/body instead of the opaque acknowledgement | `nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-060 scripts/selfhost-proxy-surface.test.mjs` → `AssertionError [ERR_ASSERTION]: staging Flutter recovery must remain reachable` |
| SEC-063 | Remove both public Origin-refusal blocks | `nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-063 scripts/selfhost-proxy-surface.test.mjs` → `AssertionError [ERR_ASSERTION]: production hostile Origin admitted` |

All four expected mutation runs exited 1, with `ℹ pass 0`, `ℹ fail 1`, and
`SURFACE_CLEANUP containers=0 volumes=0`. Source restoration printed
`MUTATIONS_RESTORED count=4`.

Restored final command:
`nice -n 10 node --test --test-concurrency=1 scripts/selfhost-proxy-surface.test.mjs deploy/selfhost/tests/provider-edge.test.mjs`:
`ℹ pass 11`, `ℹ fail 0`. Decisive restored lines include:

- `SEC088 production forbidden_storage=404 signed_GET_HEAD_PUT=200`
- `SEC088 staging forbidden_storage=404 signed_GET_HEAD_PUT=200`
- `SEC058 production wrong_passwords=30 first_429=6 restart=429 healthy_signin=200 refresh=200 logout=204`
- `SEC058 staging wrong_passwords=30 first_429=6 restart=429 healthy_signin=200 refresh=200 logout=204`
- `SEC060 staging unused_ceremonies=404 recovery_existing_absent=status_body_size_timing_uniform`
- `SEC060 production unused_ceremonies=404 recovery_existing_absent=status_body_size_timing_uniform`
- `SEC063 production foreign_null_wildcard=404 exact_origin_native=200 cors_grants=none`
- `SEC063 staging foreign_null_wildcard=404 exact_origin_native=200 cors_grants=none`
- `SEC063 invalid_configuration=wildcard_null_unconfigured_refused native_jwks=200`

Recovery compares interleaved existing/absent accounts with identical status,
body and byte count, a 200–1500 ms local acknowledgement envelope, and less than
500 ms spread. It also checks the same body after the identity budget is spent.
These are bounded local timing assertions, not statistical hosted-network proof.

Additional commands run in this session (memory-admitted where heavy):

| Command | Decisive result |
| --- | --- |
| `nice -n 10 bash deploy/selfhost/tests/regression.sh 'test_sec062_provider_prefix_case test_provider_public_surface test_dec_settings_staging_gotrue_limiter test_caddy_postgrest_comment_matches_gap test_portal_api_routes_to_backend test_sec_f12_auth_requires_client_ip'` | `regression: 6 passed, 0 failed` |
| `nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/public-jwks.test.mjs` | `ℹ pass 6`; `P5B_VERIFIER asymmetric status=200`; `P5B_VERIFIER legacy status=401`; exact-project containers/volumes/networks each zero after cleanup |
| `nice -n 10 python3 -B scripts/security-build-posture.py --network --selftest` | `PASS: network hostile fixtures (28 rejected)`; all three effective compose models and both adapted Caddyfiles pass |
| `nice -n 10 node --test --test-concurrency=3 scripts/privileged-runner-rule.test.mjs` (the test naming the changed Python checker) | `ℹ pass 46`, `ℹ fail 0` |
| `nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/image-pins.test.mjs` | `ℹ pass 10`, `ℹ fail 0` (including the unchanged gate census/floor wiring) |
| `nice -n 10 node --test --test-concurrency=3 scripts/probe-provider-auth.test.mjs scripts/selfhost-proxy-case.test.mjs` | `ℹ pass 11`, `ℹ fail 0` |
| `node scripts/check-spec-traceability.mjs --selftest` / `node scripts/check-spec-traceability.mjs` | `PASS: 32 selftest cases` / `PASS`, no UNENFORCED growth |
| `node scripts/check-tenancy-invariants.mjs --selftest` / `node scripts/check-tenancy-invariants.mjs` | `selftest OK: 38 probe and ratchet cases hold`; `207 current / 207 recorded identities` |
| `node scripts/security-inventories.mjs --check` | `security inventories: current` |
| `node backend/node_modules/eslint/bin/eslint.js --config deploy/selfhost/eslint.config.mjs deploy/selfhost/eslint.config.mjs deploy/selfhost/provider-edge/*.mjs deploy/selfhost/tests/proxy-surface-stack.mjs deploy/selfhost/tests/provider-edge.test.mjs deploy/selfhost/tests/public-jwks*.mjs scripts/selfhost-proxy-surface.test.mjs --max-warnings=0` plus `bash -n deploy/selfhost/tests/regression.sh` | `PROXY_SURFACE_FINAL lint=PASS shell=PASS traceability=PASS network=PASS` after the combined final check |

## Deployment and residual boundaries

The per-finding DEPLOYMENT-PHASE table in `docs/ops/PROVIDER_AUTH_SETTINGS.md`
names managed settings and the missing exact hosted equivalents. Bucket privacy
is not route closure, provider refill is not a five-attempt identity budget,
redirect allowlists are not recovery normalization or CORS restrictions, and a
reachable hosted origin can bypass a fronting proxy. No hosted setting was
changed or hosted probe executed here.

Not proved: production deployment/readiness, hosted direct-origin parity,
SMTP delivery or completion of native password reset, signed-byte cryptographic
acceptance (the Storage route fixture is a deliberately permissive upstream),
NAT/cohort load headroom, distributed replicas, or operator login and subsequent
business API requests. The public-JWKS suite explicitly reports
`P5B_JOURNEY prerequisite_application_tables=0 operator_login=NOT_RUN post_login_requests=NOT_RUN`.
No application migrations, full backend suite or full local CI mirror was run.
No backend source, endpoint DTO, release catalogue or generated contract changed;
there is no contract regeneration or census-pin move for the integrator.

Operational detection/containment: observe sanitized Caddy 429/5xx and provider
health; the existing log filter drops credential headers and query strings.
If the guard or state volume is unavailable, keep credential routes unavailable
rather than bypassing the guard; restore the same volume and recreate the owned
service through the release runbook. Do not reopen the whole provider surface
as a rollback. Owner-approved SMTP checks, NAT/load measurement, hosted ingress
controls and deployment readbacks remain deployment-phase work.
