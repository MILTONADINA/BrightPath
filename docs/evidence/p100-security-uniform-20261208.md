# P100 Security-uniform — local boundary proof, 2026-12-08

## Binding and authority

- Task: roadmap item 53 / Start-now 26, class A. This record does not mark any
  preflight, register, requirement, release or lifecycle row MET/CLOSED.
- Source parent: `744c0648c6eae4f773729a9765290713aed15eec`, obtained with
  `git rev-parse HEAD` before the one task commit. The commit containing this
  record is the candidate; the source hashes below bind its executable inputs.
- Existing authority: INV-SEC-020 (identity-opaque primary authentication),
  INV-SEC-082 (monotonic floor or equal/detached work), INV-SEC-101 (literal,
  unambiguous identifiers); invitation FR-026 and feature-42 FR-014. No new
  clause, permission, public DTO or operation is introduced.
- This is component verification under docs/audit/VERIFICATION.md B1/B8 and
  its ordinary HTTP-boundary limitations. Canonical coverage, full CI, release
  approval, staging calibration and production conformance are not claimed.

## Premise check and finding

Already implemented on the parent:

- `backend/src/auth/bff-session-lifecycle.helper.ts:131` starts the refusal
  clock before account lookup and normalizes UnauthorizedException diagnostics.
- `backend/src/auth/bff-login-timing.helper.ts:12` documents a 1000 ms production
  floor. Existing timing tests already covered unknown, ambiguous, wrong
  credentials, outages and the real default clock.
- `backend/src/auth/web-ceremonies/invitation-setup.helper.ts:132` funnels
  unknown/expired/consumed/revoked/wrong-contact refusals through the existing
  generic error and monotonic floor. The retained invitation attack spec also
  exercises every class with fake timers.
- `backend/src/common/exact-identifier.helper.ts:20` already escapes ILIKE
  metacharacters; `:29` refuses zero/ambiguous matches. Existing attack tests
  exercise the recovery/invitation subject lookups as well as sibling callers.

The missing equivalent was recovery/setup ceremony-link completion, not another
login or invitation implementation. CeremonyLinkStore.claim reads once for an
unknown/expired link but also writes invalidation or CAS for wrong-origin and
exhausted links. The new real HTTP test first failed with simulated elapsed
classes `[5, 5, 40, 5, 5, 5, 75]` instead of seven 400 ms floors, despite identical
serialized error bytes. The correction is in the owning recovery helper: start
before token parsing/lookup, pad only AUTH.CEREMONY.LINK_INVALID using the existing
bounded monotonic helper, and preserve success, replay, validation and outage
semantics. It applies to both PASSWORD_RECOVERY and ACCOUNT_SETUP call paths.
This production owning-file addition is the correct equivalent to the planner's
proposed test-only file list; it remains inside backend auth-ceremony scope.

The production default reuses 1000 ms, not the injected 400 ms test value. It is
an engineering floor, not a measured staging guarantee. No caller/environment
input can choose a timing policy.

## Boundary and falsifiers

The new fixture mounts the shipped BFF and recovery controllers through actual
Nest/Express routing, configureApp DTO validation/security middleware, BffIntakeGate,
logging and shipped exception filters. Only the unrelated rate-admission guards
are overridden. Release admission and the rest of AppModule are not certified.
Database/provider/session ports are synthetic doubles; recovery uses the real
CeremonyLinkStore and its reason-selection/CAS control flow.

- Login: unknown, wrong password, provider-locked and injected canonical
  revoked/expired refusals all traverse POST /auth/web-session/login. Compare
  complete raw JSON bytes, content length, 401, no cookie, no-store/nosniff,
  no account diagnostic and no session creation; every injected clock is 400 ms.
  These labels are injected dependency outcomes, not live provider state.
- Recovery start: unknown, known, locked-filtered and ambiguous lookup outcomes
  return identical 202 bytes. An unresolved known-account issuance promise does
  not block HTTP completion; delivery has not run when the response arrives.
  Reattaching issuance fails the bounded 1500 ms client timeout. The SQL banned
  predicate is asserted; the database itself is not executed by this proof.
- Recovery and legacy setup completion: unknown, wrong purpose, wrong origin,
  revoked, expired-at-exact-boundary, used and exhausted links share exact 400
  bytes and 400 ms fake-clock floors. No credential or session effect occurs.
- A valid recovery still returns 200, writes the password and fences both
  session stores twice; its simulated 75 ms path is not artificially delayed.
- Invitation setup: unknown, wrong contact, consumed, revoked and expired links
  share exact 400 bytes and retain the production 250 ms monotonic floor;
  provider creation/profile mutation never happens on refusal. Existing fake
  timer tests remain unchanged and pass in the regression command below.
- Literal identifier corpus adds backslash, percent, underscore and mixed
  metacharacters with positive exact matches and ambiguous-match refusals.
  Its ILIKE evaluator is an explicit model, not a real PostgreSQL claim.

For byte comparisons only the envelope timestamp and caller-provided request id
are fixed at source. Response text is not parsed/normalized before comparison;
metadata, messages, codes, lengths and keys remain observable. The approved
constant "invalid or has expired" copy is allowed for every invalid link; an
initial overly broad new diagnostic regexp was corrected to reject account
state diagnostics rather than this non-discriminating advice. No pre-existing
assertion was deleted, replaced or weakened.

## Commands and actual results

All Jest commands run from backend with:

    export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"

TDD command:

    npx jest --runTestsByPath src/auth/bff-session-lifecycle.timing.spec.ts src/common/exact-identifier.attack.spec.ts src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts --maxWorkers=3

Behavioral RED, before changing production (exit 1):

    Test Suites: 1 failed, 2 passed, 3 total
    Tests:       1 failed, 32 passed, 33 total
    security-uniform behavioral-red exit_code=1

First GREEN after the fix (exit 0, before adding the SETUP sibling matrix):

    Test Suites: 3 passed, 3 total
    Tests:       33 passed, 33 total
    security-uniform green exit_code=0

Earlier non-proof runs are retained in the session command log: initial fixture
wiring lacked AbuseBudgetGuard dependencies (5 failures); two runs without the
NODE_PATH export could not resolve tslib (0 tests); then the new diagnostic
regexp rejected approved constant link copy (2 failures). Those runs are not
counted as behavioral RED or mutation evidence.

Final restored regression command (no mutation transformer):

    npx jest --runTestsByPath src/auth/bff-session-lifecycle.timing.spec.ts src/common/exact-identifier.attack.spec.ts src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts src/auth/web-ceremonies/invitation-setup.attack.spec.ts src/auth/web-ceremonies/fr-014-biometric-no-elevation-opaque-recovery.spec.ts src/auth/web-ceremonies/fr-016-recovery-revokes-every-session-store.spec.ts src/auth/web-ceremonies/bp-identity-recovery-001-no-mfa-bypass.spec.ts src/auth/web-ceremonies/web-ceremonies.runtime.cov.spec.ts src/auth/web-ceremonies/gotrue-ceremony-provider.spec.ts src/auth/web-ceremonies/recovery-ceremony.controller.spec.ts src/auth/web-ceremonies/ceremony-link.store.spec.ts --maxWorkers=3

    Test Suites: 11 passed, 11 total
    Tests:       136 passed, 136 total
    security-uniform restored-regressions exit_code=0

The regression output includes the existing synthetic provider-revocation fault
messages "provider revoke owed not recorded: outbox not installed" and "owed
provider revoke left pending for the drain". It has no worker-exit warning.

## In-memory mutation proofs

Production source is never rewritten for mutations. The explicit test-only
transformer replaces one unique guard expression in memory, prints its target,
uses the installed ts-jest transformer, and requires --no-cache. Unsetting the
selector and omitting --transform restores the actual source automatically.
For each row, the exact backend command is:

    SECURITY_UNIFORM_MUTATION=<name> npx jest --runTestsByPath <spec> --maxWorkers=3 --no-cache --transform '{"^.+\\.(t|j)s$":"<rootDir>/../../scripts/security-uniform-mutation-transformer.cjs"}'

| name | spec (relative to backend) | Actual EXPECTED failing run (exit 1) |
| --- | --- | --- |
| login-floor | src/auth/bff-session-lifecycle.timing.spec.ts | 5 failed, 2 passed, 7 total; HTTP fake clock 155 instead of 400 |
| login-diagnostic | src/auth/bff-session-lifecycle.timing.spec.ts | 1 failed, 6 passed, 7 total; existing lifecycle diagnostic-equality assertion fails |
| identifier-literal | src/common/exact-identifier.attack.spec.ts | 14 failed, 8 passed, 22 total; wildcard lookups select victim |
| identifier-ambiguity | src/common/exact-identifier.attack.spec.ts | 8 failed, 14 passed, 22 total; duplicate lookup selects first row |
| recovery-floor | src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts | 2 failed, 3 passed, 5 total; both HTTP completion matrices expose 5/40/75 ms classes |
| recovery-detach | src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts | 1 failed, 4 passed, 5 total; Timeout of 1500ms exceeded |
| invitation-floor | src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts | 1 failed, 4 passed, 5 total; expected >=250, received 0 |
| invitation-diagnostic | src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts | 1 failed, 4 passed, 5 total; unclassified refusal gives 500 rather than 400 |

Every row printed `MUTATION activated <name>: <production target>` and
`security-uniform mutation=<name> exit_code=1` in this session. The first
recovery-floor attempt timed out at 120 seconds without a mutation activation
line; exit 124 is infrastructure/non-proof, NOT a killed mutant. Its successful
retry above and recovery-detach emitted Jest worker forced-exit warnings; the
later unmutated 11-suite run exited normally. The global HTTP filter independently
neutralizes login diagnostics: removing lifecycle normalization fails the direct
lifecycle assertion while HTTP opacity remains defended by that second layer.
The invitation-diagnostic mutation proves uniform status/error classification,
not exposure of raw provider text.

## Other local checks

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`
  ran in the background into docs/evidence/p100-security-uniform-typecheck.log:
  `security-uniform typecheck exit_code=0`. The build tsconfig excludes tests;
  this does not claim separate static type-checking of the Jest specs.
- Targeted `npx prettier --write` on all six edited TS/CJS files:
  `security-uniform prettier exit_code=0`.
- Targeted `npx eslint` on all five edited TS files with `--max-warnings=0`:
  `security-uniform eslint exit_code=0`.
- `node --check scripts/security-uniform-mutation-transformer.cjs`:
  `security-uniform mutation-transformer-syntax exit_code=0`.
- `node scripts/check-spec-traceability.mjs`: 413 clauses, 104 gates,
  0 UNENFORCED; `security-uniform spec-traceability exit_code=0`.
- `node scripts/check-tenancy-invariants.mjs`: 537 baseline findings,
  210 current / 210 recorded identities; `security-uniform tenancy exit_code=0`.
  This is ratchet conformance, not zero tenancy findings.
- `node scripts/check-openapi-breaking.mjs`: 1407 released paths, 1740
  operations, 869 reviewed exceptions; `security-uniform openapi-breaking exit_code=0`.
- `node scripts/check-openapi-response-schemas.mjs`: 3196 operations / 3146
  success responses, 1361 sealed-baseline omissions;
  `security-uniform response-schemas exit_code=0`.
- `git diff --check`: `security-uniform diff-check exit_code=0`.
- An additional optional `python3 scripts/code-quality-subgates.py god-files`
  attempt returned `[Command timed out after 180s]` / exit 124. It is NOT a
  god-file gate PASS; the candidate-level run still belongs to integration.
- `node scripts/check-openapi-freshness.mjs` completed its isolated build/export:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `security-uniform openapi-freshness exit_code=0`. This verifies the unchanged
  public projection against a real fresh build, not a live deployment.

No shared gate, operation catalogue, OpenAPI or generated client file was edited.
The integrator owns any central gate wiring and candidate-level canonical run.

## Source input SHA-256

Obtained with `shasum -a 256` after formatting and before this evidence write:

    d6b152687ab6a14fa2622290c107c660018ea17333e2038b87c7a35c6f8deb77  backend/src/auth/bff-session-lifecycle.timing.spec.ts
    3a4f0cf7b5df7152b4ea4027884e354ddafcab0bec35ba998897dc27690c92a1  backend/src/common/exact-identifier.attack.spec.ts
    5ade50953ab55ec5dfa1118507177eb769ef1134c9b003b1621d25ef066a1f16  backend/src/auth/security-uniform-http.spec-helper.ts
    cade8b1d28f432be3971acce48beb9804161ad7a2b7fb258e94aaef6e3f477ad  backend/src/auth/web-ceremonies/recovery-invitation-opacity.http.spec.ts
    7d9676ff015b699b694e6ab84e8a659ba1b182e84ac3522136d49cddceca91e4  backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts
    7e33430d1e7f9ce7143edb110e97688fca2fa6c48fab1fd36ddade46b293f28b  scripts/security-uniform-mutation-transformer.cjs

## Remaining evidence and containment

- Reserved staging measurement must sample actual unknown/wrong/locked and
  revoked/expired cases through the exact integrated artifact, provider, ingress
  and adverse-network cohort; compare distributions including expensive tails
  against the configured floors. Fake-clock equality is not that measurement.
- No staging reservation/credential injection was supplied to this class-A lane;
  no staging, Supabase, Vercel, Stripe or GitHub write was attempted.
- No real-database timing/locking, browser-rendered error, full AppModule
  activation, native channel or platform-wide public-route census is claimed.
- Preserve generic external errors and redacted internal reasons; if staging
  exposes a branch beyond the floor, keep release admission closed and adjust
  from measurement. Revert the one task commit to reverse this local change.
- Fresh-context independent review, final canonical coverage/full gates and
  release/profile approval remain integrator/owner obligations. This record is
  not CODE-CONVERGED, RELEASE-READY, live or production-complete evidence.
