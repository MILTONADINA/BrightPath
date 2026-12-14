# Provider-session continuation: bounded proof, not deployment closure

Current disposition notice (2026-12-13, r7): the SEC-061 accepted-residual
statements below are historical and superseded by the CTO's 01:13/01:40/01:55
instructions. The backend refresh-consumption fix and current verification are
recorded in `provider-session-r7-20261213.md`. The earlier command outcomes
below remain unchanged; they are not new runs claimed by r7.

Base: `da1a4e4af1`, branch `feature/fb-provider-session-20261212`.
Disposition: verification-only implementation; no production/backend policy fix
is invented for behavior already present on the supplied base. No endpoint,
DTO, release catalogue, generated contract, invariant clause, baseline or
hosted setting changes. Existing INV-SEC-146 governs these checks.

## Finding dispositions and first-run evidence

SEC-059: NOT REPRODUCED on this base in production mode. The default adapter
already reads `auth.sessions`; the older ledger's disabled-default description
does not describe the supplied production implementation. The new isolated
regression passes before any backend source change. It would fail if provider
logout left the unexpired bearer usable (and does under the mutation below).
No failing-first base run is claimed or fabricated.

SEC-064: backend authority bypass NOT REPRODUCED. Existing MFA policy ignores
provider aal2/TOTP AMR without a server-recorded elevation. New operation-proof
regressions additionally require the exact BFF purpose, principal, session,
generation and active factor version; missing, expired, revoked and mismatched
proofs deny. Provider same-code anti-replay itself was not tested or fixed in
this continuation (Low, one round); it remains OWED-LIVE. No unsupported
provider setting, image patch or GoTrue replacement is introduced.

SEC-065: NOT REPRODUCED. Authenticated provider update refuses eleven
characters with 422 weak_password and accepts twelve with 200, followed by
admin readback. This is not a closed-signup false positive. No password-policy
code change is made. Backend policy is `@MinLength(12)` in
`backend/src/auth/web-ceremonies/dto/web-ceremony-link.dto.ts`.

SEC-061: ACCEPTED RESIDUAL per CTO SEC-061-RESIDUAL, 2026-12-13 01:10 CST.
No new SEC-061 work or live refresh replay was performed. The inherited
`sec061-parent-reuse-20261213.md` is historical evidence, not a run claimed by
this continuation. The inherited failing source is preserved as non-executable
`.test-source.txt` evidence rather than committed as a failing executable test.

Initial baseline command (before any mutation):

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/provider-edge-liveness.spec.ts src/auth/mfa-policy.guard.spec.ts --maxWorkers=3

    Test Suites: 2 passed, 2 total
    Tests:       30 passed, 30 total

First new-regression backend run (unchanged production source):

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/sec064-provider-assurance.spec.ts src/auth/mfa-policy.guard.spec.ts src/auth/web-credentials/provider-edge-liveness.spec.ts --maxWorkers=3

    Test Suites: 3 passed, 3 total
    Tests:       37 passed, 37 total

Every heavy invocation was preceded by the specified worker memory guard;
commands below omit that repeated prefix only where already shown in the
committed transcripts. Test parallelism is at most three; the last full-module
attempt used --runInBand (one process, no parallel workers).

## Live provider -> NestJS proof and bound

Full final command and every nested Docker stderr line are retained in
`provider-session-live-20261213.log` (exit 0):

Recorded log lines omit trailing blank characters only; outcomes and stderr
content are otherwise retained.

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && BP_PROVIDER_MEMORY_GUARD="$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" nice -n 10 node --test --test-concurrency=1 deploy/selfhost/tests/provider-session-logout.test.mjs

    SEC-059 provider_logout=204 unchanged_unexpired_bearer=401 next_request_ms=2 global_snapshot=401 local_revocations=0
    SEC-065 NOT REPRODUCED short_password_11=422 exact_minimum_12=200 readback=200
    PROVIDER_CLEANUP own_containers=0 own_volumes_removed=true
    ℹ pass 2
    ℹ fail 0

The fixture projects only pinned O10 db/auth services, with synthetic credentials
and principals, isolated project names and loopback ephemeral ports. It applies
no application migrations. Its test-only NestJS guard verifies the actual
provider-issued token signature/expiry and calls the existing default production
pre-scope helper; its raw-SQL bridge reads the real provider-owned session row.
The empty local revocation store proves the result is not a BrightPath logout
cutoff. It also independently invokes the real global snapshot builder after
logout, which refuses before profile access. The harness uses synthetic HMAC
signing rather than the production JWKS topology: this is not a full application
bootstrap, public-edge/JWKS retest, staging B rebuild or release receipt.

State visibility bound: the next request whose provider read starts after
successful provider logout, with no positive cross-request cache. Each provider
read has a 1000 ms application wait bound, exercised by the existing fake-timer
outage regression in provider-edge-liveness.spec.ts. The live fixture separately
requires next-request refusal within 5000 ms. Neither number promises total API
latency or retroactive cancellation of work admitted before logout. Outstanding
database queries are not cancelled by Promise.race.

Earlier live-harness attempts are retained in the audited command log. The first
attempt failed with `TypeError [Error]: Invalid URL`, `input: 'http://:0'` at the
database port lookup; after reading that error, the isolated database was placed
on both of this project's own networks and the rerun passed. No Docker command
failed. All attempts cleaned up their own projects. One restored-pass cleanup
returned exit 0 with this exact stderr warning (the later final cleanup had no
warning and verified both container and volume absence):

    PROVIDER_DOCKER_STDERR down: time="2026-12-13T01:17:01-06:00" level=warning msg="jobs of project \"bp-job-fb-psess-85049\" not removed: the engine's jobs extension is enabled but not ready: write unix ->/Users/milto/.docker/run/docker.sock: write: broken pipe"

## Mutation proofs (expected failing runs)

SEC-059 mutation: in provider-session-liveness.helper.ts, change only
`if (process.env.NODE_ENV !== 'production') return undefined` to
`if (process.env.NODE_ENV) return undefined`, restoring the disabled production
adapter. Run:

    nice -n 10 node --test --test-concurrency=1 --test-name-pattern=SEC-059 deploy/selfhost/tests/provider-session-logout.test.mjs

    AssertionError [ERR_ASSERTION]: logged-out provider session must not reach NestJS authority
    200 !== 401
    ℹ fail 1

Exit 1, expected. Live provider logout succeeded; only removing the backend
backstop let the same unexpired bearer through the NestJS probe. The temporary
mutation was restored immediately after the attack.

SEC-064 mutations remove the independent backend fences: set `proven = true`
in decideMfaPolicy, and replace `if (decision.elevated) return true` with
`if (decision) return true` in PurposeElevationVerifier. Run:

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/sec064-provider-assurance.spec.ts src/auth/mfa-policy.guard.spec.ts --testNamePattern=SEC-064 --maxWorkers=3

    Received promise resolved instead of rejected
    Resolved to value: true
    Expected: false
    Received: true
    Test Suites: 2 failed, 2 total
    Tests:       8 failed, 21 skipped, 29 total

Exit 1, expected. The name filter accounts for unselected tests; no skip/only
marker or assertion was removed. Both temporary source edits were restored.

Restoration command:

    git diff --exit-code -- backend/src/auth/web-credentials/provider-session-liveness.helper.ts backend/src/auth/web-credentials/purpose-elevation.helper.ts backend/src/auth/mfa-policy.guard.ts && printf 'MUTATION_RESTORE production sources match HEAD\n'

    MUTATION_RESTORE production sources match HEAD

The restored final live run passes above. Restored focused backend command and
complete output are in `provider-session-focused-20261213.log`:

    nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/sec064-provider-assurance.spec.ts src/auth/mfa-policy.guard.spec.ts src/auth/web-credentials/provider-edge-liveness.spec.ts --maxWorkers=3 --no-cache

    Test Suites: 3 passed, 3 total
    Tests:       37 passed, 37 total

## Sibling-path sweep

- Passport native bearer and BFF token validation converge through
  SupabaseStrategy.validate -> assertBearerSessionLiveBeforeScope.
- Global guards can reach buildRequestAuthorizationSnapshot first; its
  assertProductionProviderSessionLiveBeforeScope independently protects that
  earlier entry. Both paths are exercised after real provider logout.
- Durable local exact-session/identity-wide cutoffs and provider errors/expiry,
  no positive caching and 1000 ms outage refusal remain covered by the existing
  provider-edge-liveness.spec.ts. They were not replaced with an injected
  REVOKED-only adapter test.
- MfaPolicyGuard rejects provider-only claims. PurposeElevationVerifier uses
  the backend store decision for the requested purpose; the new SEC-064 suite
  tests the separate BFF operation fence. Native recent reauth is a separate
  session-bound proof, not a newly invented purpose-bound native contract.
- Stand-in compose already pins rotation true, reuse interval 0, ALLOW_REUSE
  false, password minimum 12 and backend NODE_ENV production. These base
  settings were not presented as a new fix. Hosted equivalents remain in the
  explicit DEPLOYMENT-PHASE note in PROVIDER_AUTH_SETTINGS.md.

## Lint, type checking and module coverage

Commands executed:

    nice -n 10 pnpm --dir backend exec eslint src/auth/web-credentials/sec064-provider-assurance.spec.ts --max-warnings=0
    ESLINT backend provider assurance spec PASS

    nice -n 10 backend/node_modules/.bin/eslint --no-config-lookup --config scripts/agent-tool-eslint.config.mjs deploy/selfhost/tests/provider-session-stack.mjs deploy/selfhost/tests/provider-session-logout.test.mjs --global process --global console --global Buffer --global setTimeout --global fetch --global AbortSignal --global performance --max-warnings=0
    ESLINT provider session Node harness PASS

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --dir backend exec tsc -p tsconfig.build.json --noEmit
    TYPECHECK tsc -p tsconfig.build.json --noEmit PASS

The PASS labels above were printed only after successful commands (&& printf).
Early lint attempts found formatting, then the Node lint invocation's base path
and missing URL declaration; final commands above passed without suppressions.

Base module coverage command:

    nice -n 10 pnpm --dir backend exec jest src/auth --maxWorkers=3 --coverage --coverageDirectory=../docs/evidence/provider-session-base-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 94.04% ( 8857/9418 )
    Branches     : 90.41% ( 4931/5454 )
    Functions    : 91.34% ( 1394/1526 )
    Lines        : 94.54% ( 8133/8602 )
    Test Suites: 417 passed, 417 total
    Tests:       4904 passed, 4904 total

Final serial head module command (exit 1, NOT an all-green module claim):

    nice -n 10 env NODE_OPTIONS=--max-old-space-size=16384 pnpm --dir backend exec jest src/auth --runInBand --no-cache --coverage --coverageDirectory=../docs/evidence/provider-session-head-coverage --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='auth/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'

    Statements   : 94.04% ( 8857/9418 )
    Branches     : 90.41% ( 4931/5454 )
    Functions    : 91.34% ( 1394/1526 )
    Lines        : 94.54% ( 8133/8602 )
    Test Suites: 2 failed, 416 passed, 418 total
    Tests:       2 failed, 4909 passed, 4911 total

Full serial output is retained in provider-session-module-coverage-20261213.log.
Both existing role-grants-list/candidates relational specs encountered a failed
scale-pglite-runner subprocess; captured subprocess detail includes:

    signal: 'SIGTERM',
    stderr: <Buffer >

Retrying those two specs with the three focused provider/MFA specs also failed
at Jest worker termination, while the focused tests passed:

    nice -n 10 pnpm --dir backend exec jest src/auth/role-grants/role-grants-list.spec.ts src/auth/role-grants/role-grants-candidates.spec.ts src/auth/web-credentials/sec064-provider-assurance.spec.ts src/auth/web-credentials/provider-edge-liveness.spec.ts src/auth/mfa-policy.guard.spec.ts --maxWorkers=3 --no-cache

    A jest worker process (pid=58874) was terminated by another process: signal=SIGTERM, exitCode=null. Operating system logs may contain more information on why this occurred.
    Test Suites: 2 failed, 3 passed, 5 total
    Tests:       37 passed, 37 total

Earlier parallel full-module attempts also had worker SIGTERM failures; one
showed the new spec failing under cached coverage transforms despite restored
source. The focused --no-cache coverage run passed all seven new tests. No cause
for the external termination or the cached discrepancy is established here.
No test, timeout, floor, threshold or exclusion was changed to hide these errors.
Full head-module green status remains unproved and needs an uncontended retest.

Both coverage-final.json maps were parsed before removing disposable reports.
The retained compact summary is provider-session-coverage-summary-20261213.json:
statement coverage base/head is 8857/9418 (94.04%); no decrease. There are no
changed non-test backend source lines, hence uncovered changed source lines are
none. The module includes existing debt, and this diagnostic command's empty
threshold is only the specifically requested module measurement, not a changed
backend gate. No whole-backend canonical or CI pass is claimed.

## Still owed / integration needs

- Full auth-module green rerun (blocked by the SIGTERM failures above).
- OWED-LIVE: complete release-profile application/public-edge/JWKS logout retest,
  managed-host effective settings receipt, and 100-request overhead measurements.
- OWED-LIVE: provider same-code TOTP behavior. No provider anti-replay closure.
- SEC-061 remains the owner's accepted residual, not a fixed regression.
- No OpenAPI/client generation, route census, catalogue or pin update is needed:
  all executable additions are tests; production source and compose are unchanged.
