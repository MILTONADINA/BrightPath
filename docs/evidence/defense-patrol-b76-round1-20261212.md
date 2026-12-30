# Batch 76 defense patrol — round 1

Source-only regression handoff for roadmap item 51 / INV-VERIFY-013, starting at
`f126b2cb48` on `test/patrol-b76-round1-20261212`. Product code is not repaired.
The new negative tests intentionally remain failing. This is not canonical
backend closure, release approval, a deployed-stack retest or code convergence.

## Confirmed findings

### B76-R1: scheduler CLI bypasses emergency disable

Report line: `backend/src/cli/run-cron.ts:48` and
`backend/src/release-authority/scheduled-control-plane.service.ts:41` — installed
scheduler authority is checked but the CLI omits the emergency-disable boundary
that refuses HTTP — test:
`backend/src/release-authority/b76-patrol-scheduler-emergency-disable.spec.ts`.

The test runs the real CLI and scheduler service with the existing anchored
`testPolicy` / `testObservation` fixture convention, a runtime-generated throwaway
signer and all required v2/v3 catalogue bindings. Admission is not mocked. The
real global HTTP `ReleaseOperationGuard` and `ReleaseDisableStateService` refuse
both a disabled durable state and an unreadable state. The CLI nevertheless
executes the domain double and exits 0, with no emergency-state read. The enabled
positive control passes. Prisma, domain work and boot-installation provisioning
are doubles; no installation/database or owner-signing proof is claimed.

The missing deny is at `common/guards/release-operation.guard.ts:77`; its fresh
reader fails closed at `release-control/release-disable-state.service.ts:59`
(paths relative to `backend/src`). Existing INV-AUTHZ-028 and INV-AUTHZ-156 are
the requirements; no new invariant or audit writer is introduced.

C1 output, verbatim:

    B76_SCHEDULER_PROBE state=disabled cli_exit=0 work_calls=1 cli_state_reads=0
    B76_SCHEDULER_PROBE state=unreadable cli_exit=0 work_calls=1 cli_state_reads=0

### B76-R2: native ceremony count ceilings are absent

Report line: `backend/src/auth-ceremonies/ceremony-lifetimes.config.ts:53` — the
positive-nine-digit parser accepts duration-sized issuance, claim-attempt and
verification counts without count-specific maxima — test:
`backend/src/auth-ceremonies/b76-patrol-count-ceilings.spec.ts`.

This SEC-083 sibling is already SEC-105 in the read-only external ledger, not a
new ledger identity. The test changes each count independently to `2592000` in
the existing approved fixture. All three are accepted; the approved configuration
is a passing positive control. No new calibrated product ceiling is invented.
This proves configuration acceptance, not an exploit under approved values.

C1 output, verbatim:

    B76_COUNT_PROBE variable=AUTH_CEREMONY_ISSUANCE_LIMIT accepted=true
    B76_COUNT_PROBE variable=AUTH_CEREMONY_CLAIM_ATTEMPTS accepted=true
    B76_COUNT_PROBE variable=AUTH_CEREMONY_VERIFICATION_LIMIT accepted=true

### B76-R3: environment-source guard misses erased TypeScript wrappers

Report line: `scripts/portal-env-projection-canary.mjs:22` — the import-meta
recognizer unwraps parentheses but not assertion, non-null or satisfies nodes,
so whole-environment access can evade its source diagnosis — test:
`scripts/portal-env-projection-patrol-b76.test.mjs`.

The real TypeScript transpiler erases all three wrappers to a whole
`import.meta.env` read which the checker does reject. The checker reports no
finding on each original TypeScript source. This proves a new enforcement gap
in the SEC-072 source guard, not a current production leak or a bypass of the
independent artifact canary. No portal build was run.

C2 output, verbatim:

    B76_ENV_PROBE wrapper=type assertion source_findings=0 emitted_findings=1
    B76_ENV_PROBE wrapper=non-null expression source_findings=0 emitted_findings=1
    B76_ENV_PROBE wrapper=satisfies expression source_findings=0 emitted_findings=1

## Ten shapes and reviewed sibling paths

History command: `git log --first-parent --oneline ff7bdd46c9..HEAD`.
For each merge below the session ran `git show --stat <merge>` and
`git diff <merge>^1 <merge>`. The two renumbering diffs were inspected separately
with `git diff 2c7cc29ec7^1 2c7cc29ec7` and
`git diff f126b2cb48^1 f126b2cb48`, retried using
`git --no-pager diff --no-ext-diff --no-textconv ... --unified=1` after a timeout.

“No additional confirmed sibling” below is bounded to these searches, reads and
tests, never an exhaustive vulnerability-free claim.

1. SEC-050 (`d4573f686a`, INV-CONTRACT-045).
   SHAPE: object-only inspection on a truthy unknown handler result throws on a
   valid JSON primitive, turning successful domain work into HTTP 500.
   Read ResponseInterceptor, response-projection, stripStatusColours,
   LoggingInterceptor and idempotency response storage. The DTO and semantic
   helpers guard object inspection; portal envelope readers and rate-limit-store
   records were distinguished from unknown handler results. C3's real primitive,
   object, envelope and error cases pass. No additional confirmed sibling or
   introduced primitive-envelope regression.

2. SEC-062 (`7fa5cf9f42`, INV-SEC-231).
   SHAPE: inconsistent provider-prefix path case semantics let noncanonical
   requests fall through to an unintended public handler.
   Read both Caddy matcher/order diffs and their source-model test, then backend
   provider-internal-transport, bff-provider-exchange and native-provider-revocation:
   those restrict/construct a configured origin rather than proxy inbound paths.
   Read portal-offline-custody's storage-URL recognition and probe-provider-auth
   without invoking that network probe. C4's Caddy/Envoy source matrix passes.
   No confirmed inbound routing sibling; actual Caddy normalization is unmeasured.

3. SEC-083 (`65f7145047`, INV-SEC-232).
   SHAPE: a generic duration sanity bound is reused for attempt/issuance counts,
   admitting absurd budgets and count-derived reads despite small approved values.
   Traced WEB_CEREMONY_BOUNDS through both web and identity readers and the native
   loadCeremonyConfig. C3 preserves web values 1..3 and bounded retirement reads.
   B76-R2 confirms the untouched native sibling already tracked as SEC-105.

4. SEC-091 (`1a98c4ca2c`, INV-SEC-198 / INV-SEC-106).
   SHAPE: equivalent subaddresses get separate abuse-budget keys, while applying
   that lossy normalization to ownership/delivery would conflate distinct spellings.
   Read production normalizer imports, recovery/password/passkey budgets, provider
   limiter principals, familiarity markers and verification-code templates. Traced
   application-intake-policy.helper.ts:52 to application-intake.service.ts:46:
   that remaining spelling digest marks duplicate candidates, not an abuse budget
   or identity merge. C3 checks budget equivalence and exact delivery/ownership.
   No additional confirmed sibling or introduced tag-stripping identity regression.

5. SEC-103 (`7e3733fe1d`, INV-VERIFY-050).
   SHAPE: signing tools create/reuse a branch namespace that the repository's
   short-lived human branch contract rejects.
   Read both Python entry points, their shared branch helper, ancestor-only reuse
   and worktree refusal. Exact receipt-namespace search found no untouched code
   implementation in the three roots; broader owner/ matches were routes/data/tests.
   C5 exercises new/current/equal/ancestor/detached and unrelated/ahead cases in
   temporary repositories with throwaway keys. No confirmed sibling or regression.

6. SEC-104 (`e37be642d0`, INV-SEC-233).
   SHAPE UNDER REVIEW: conflating route-local bursts with a principal aggregate,
   or double charging, would make ordinary page fan-out look abusive.
   This merge adds triage/tests/spec, not a runtime fix; its source hypothesis was
   refuted for the tested default fan-out and the historical staging cause stays
   open. Read AppThrottlerGuard, throttler-tiers and ReleasePreGateThrottlerGuard:
   route tiers, principal aggregate and address pre-gate use separate accounting.
   C6 passes only the memory cases. No confirmed sibling; database cases were not run.

7. P4 (`0cb8073312`, INV-AUTHZ-156 / INV-AUTHZ-157).
   SHAPE: a machine trigger lacking exact installed authority, bounded server work
   and durable run identity can execute unauthorized work or repeat uncertain work.
   Read v3 verification/admission, private attestations, fence interceptor, CLI
   registry, run identities/projection, subscription expiry/dunning and queue/import
   limits, plus claimed notice-delivery predicates. Untouched admissions/alumni cron
   paths retain independent profile guards and are not added to the ten-job registry.
   C3 exercises all ten logical ceilings and receipt projection using doubles.
   B76-R1 confirms the newly admitted CLI's emergency-disable regression.

8. SEC-098 (`49ac707fdc`, INV-AUTHZ-028 / INV-AUTHZ-043).
   SHAPE: a report-only branch can serve disabled operations if a deployed or
   unknown runtime is misclassified as explicit local development/test.
   This merge adds evidence, not runtime code. Read the shared runtime classifier
   and global guards: explicit disabled metadata precedes the local shortcut, and
   restricted emergency reads are fresh. Other workflow/client-support report-only
   matches do not replace these guards. C3 independently tests authority/catalogue
   refusal on real controllers and restricted environment variants. No additional
   confirmed report-only classifier bypass; B76-R1 is a separate non-HTTP omission.

9. SEC-099 (`437cf225a6`, INV-SEC-104).
   SHAPE: accepting legacy shared-secret user JWTs in a production stand-in fails
   to exercise the asymmetric issuer-bound JWKS authentication production requires.
   This merge strengthens a Docker/provider proof, not runtime code. Read its diff
   and both backend verification paths through algorithm selection and
   admittedLegacyHs256Secret. Three-root search found no separate portal or script
   user-token verifier. C3's F4 unit suite checks configured legacy-secret refusal
   and explicit non-release dual mode with a doubled JWKS fetch. No new confirmed
   sibling; the actual stand-in Docker/provider proof is NOT RUN.

10. SEC-072 (`0158260fae`, INV-SEC-234).
    SHAPE: whole-object/computed environment access materializes every public-
    prefixed builder input instead of a closed set of statically named fields.
    Read all three projections, the feature-key vocabulary, AST scanner and artifact
    checker. C4's existing checker suite passes, and C7 reports the present sources
    clean under that checker. B76-R3 demonstrates the new scanner's own blind spot;
    no current production leak or complete artifact-canary escape is asserted.

## Search inventory

For EACH shape, `search_files(pattern, path=root, limit=10000)` ran over
`backend/src`, `scripts`, and `apps/portal/src`. Candidate lists excluded the
paths returned by `git diff --name-only <merge>^1 <merge>`, tests/fixtures/vendor
paths and non-code extensions. All search responses were checked for truncation.
Counts below are matching untouched files, NOT defects or files individually read.
The code-path reads above were the subsequent triage, not name-only conclusions.

| Shape | Search terms / expression | backend/src | scripts | apps/portal/src |
| --- | --- | ---: | ---: | ---: |
| SEC-050 | quoted items/data/success/code membership; Object.keys/entries | 339 | 91 | 283 |
| SEC-062 | path_regexp; /auth/v1/; /storage/v1/; /rest/v1/ | 11 | 3 | 2 |
| SEC-083 | ISSUANCE_LIMIT; ISSUE_LIMIT; CLAIM_ATTEMPTS; VERIFICATION_LIMIT; MAX_SECONDS; MAX_VALUE; POSITIVE_INT | 17 | 0 | 3 |
| SEC-091 | normalizeBudgetIdentifier; normalizeMailbox; normaliseIdentifier; recipientKey; identifier/budget/limit | 28 | 2 | 1 |
| SEC-103 | owner/signature; owner/adr007; owner-signature-receipts; target_branch; receipt_branch | 0 | 0 | 0 |
| SEC-104 | AppThrottlerGuard; generateKey; principalAggregateBudget; THROTTLE_SHORT/MEDIUM/LONG | 17 | 2 | 0 |
| P4 | scheduledRun; scheduledRequestAdmitted; CronOperationAdmissionGuard; CronSecretGuard; runCronCli | 26 | 1 | 0 |
| SEC-098 | report.only; REPORT_ONLY; isReleaseRestrictedRuntime; isExplicitDevelopmentOrTest | 74 | 6 | 0 |
| SEC-099 | HS256; AUTH_JWKS_VALIDATION; verifySupabaseToken; verifyBffProviderToken | 5 | 1 | 0 |
| SEC-072 | import.meta; findWholeEnvAccesses; loadEnv( | 0 | 163 | 40 |

Verbatim search-session result:

    PATROL_SWEEP_COMPLETE shapes=10 roots=3 excludes_each_fix_diff=true

## Commands and result lines

Commands below ran from the repository root. Each heavy Jest/gate run was preceded
by `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`,
which returned OK. Dependencies were synchronized before tests, with networking
disabled for the install:

    npm_config_offline=true nice -n 10 pnpm install --frozen-lockfile --prefer-offline
    Lockfile is up to date, resolution step is skipped

### C1: expected-red backend regressions (exit 1)

    nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/auth-ceremonies/b76-patrol-count-ceilings.spec.ts src/release-authority/b76-patrol-scheduler-emergency-disable.spec.ts

    Test Suites: 2 failed, 2 total
    Tests:       5 failed, 2 passed, 7 total

Failures are behavior assertions, not setup/import errors. The approved native
configuration and enabled scheduler are the two passing positive controls.

### C2: expected-red environment guard regressions (exit 1)

    nice -n 10 node --test --test-concurrency=3 scripts/portal-env-projection-patrol-b76.test.mjs

    ℹ tests 3
    ℹ pass 0
    ℹ fail 3
    ℹ skipped 0

### C3: existing focused owning/preservation tests (exit 0)

    nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/common/interceptors/response-primitives.SEC-050.http.spec.ts src/auth/web-ceremonies/ceremony-issue-limit.attack.spec.ts src/auth-ceremonies/SEC-091.subaddress-budget.spec.ts src/auth/auth-verification.issue-budget.spec.ts src/auth/auth-verification.verify-budget.spec.ts src/common/session-custody/login-budget-recovery.guard.spec.ts src/auth/jwks-enforce-default.f4.spec.ts src/release-authority/scheduled-control-plane-bounds.spec.ts src/release-authority/scheduled-run-receipt.spec.ts src/common/guards/sec-098-report-only.http.spec.ts

    Test Suites: 10 passed, 10 total
    Tests:       307 passed, 307 total

### C4: existing proxy/environment source tests (exit 0)

    nice -n 10 node --test --test-concurrency=3 scripts/selfhost-proxy-case.test.mjs scripts/portal-env-projection-canary.test.mjs

    SEC-062 CASES deploy/selfhost/Caddyfile checked=8448 canonical_auth_storage=preserved
    SEC-062 CASES deploy/selfhost/staging/Caddyfile.staging checked=8448 canonical_auth_storage=preserved
    ℹ pass 12
    ℹ fail 0
    ℹ skipped 0

### C5: existing owner-signing fixtures (exit 0)

    nice -n 10 node --test --test-concurrency=3 scripts/sign-adr007-amendment-4.test.mjs scripts/sign-owner-receipt.test.mjs

    ℹ pass 25
    ℹ fail 0
    ℹ skipped 0

### C6: memory-only burst tests (exit 0)

    nice -n 10 pnpm --filter backend exec jest --maxWorkers=3 --runTestsByPath src/common/guards/app-throttler-page-load.SEC-104.spec.ts --testNamePattern=nestjs-memory

    SEC104 nestjs-memory: one page admitted 8/8; short buckets=7; max short hits=2/5; aggregate hits=8/600; no duplicate charges
    Tests:       5 skipped, 4 passed, 9 total

The selector excludes the four database-backed cases and SQL fixture-mount case.
No source-level skip was added; no PostgreSQL storage pass is claimed.

### C7: source-only environment census (exit 0)

    nice -n 10 node scripts/portal-env-projection-canary.mjs --source-only

    portal-env-projection: PASS source sweep; 4948 production files; 0 whole-object/computed env accesses

This result is bounded by the checker; B76-R3 demonstrates false negatives.

### C8: changed-file ESLint (exit 0)

    nice -n 10 pnpm --filter backend exec eslint src/auth-ceremonies/b76-patrol-count-ceilings.spec.ts src/release-authority/b76-patrol-scheduler-emergency-disable.spec.ts --max-warnings=0 && printf 'PATROL_BACKEND_ESLINT_PASS changed_specs=2\n'
    PATROL_BACKEND_ESLINT_PASS changed_specs=2

    nice -n 10 backend/node_modules/.bin/eslint --config scripts/agent-tool-eslint.config.mjs scripts/portal-env-projection-patrol-b76.test.mjs --max-warnings=0 && printf 'PATROL_NODE_ESLINT_PASS scripts/portal-env-projection-patrol-b76.test.mjs\n'
    PATROL_NODE_ESLINT_PASS scripts/portal-env-projection-patrol-b76.test.mjs

The first Node lint invocation from backend was ignored as outside its base path;
it was rerun successfully from the root with the explicit Node config. Two
Prettier errors in the scheduler test were corrected and lint rerun. No rule was
suppressed. Searches for the new script basename in scripts, apps/portal/e2e and
backend/src found no referring test; C2 executes the new test itself and is red
under the explicit patrol contract, not an implementation failure to mask.

### C9: source-only invariant checks (exit 0)

    nice -n 10 node scripts/check-tenancy-invariants.mjs --selftest
    selftest OK: 38 probe and ratchet cases hold

    nice -n 10 node scripts/check-tenancy-invariants.mjs
    tenancy invariants: 529 findings (TENANCY-001=522, TENANCY-002=7); 207 current / 207 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9253 tenant-scoped calls scanned

    nice -n 10 node scripts/security-inventories.mjs --check
    security inventories: current

Tenancy output is existing ratcheted debt, not zero findings.

## Unconfirmed items and limits

- UNCONFIRMED: the cause of the historical SEC-104 staging 429 burst. Tried the
  compressed source-derived page-load memory fixture; a single boot is admitted
  and repeated config reads are handler-local. No live counter/timing evidence
  is available under this source-only authorization.
- UNCONFIRMED: a complete SEC-072 artifact-level escape with the wrappers. Tried
  TypeScript erasure plus scans of original/emitted source; proved only the
  source-guard gap. No build/browser or complete artifact canary run is claimed.
- NOT RUN: actual Caddy normalization, SEC-099's Docker/provider test, P4 database
  installation/concurrency runners, full backend or module suites, full CI,
  Swagger/client generation, typecheck/build, staging or deployment. Selected
  HTTP tests are local controller-level fixtures, not external network probes.
- Coverage: only tests and this evidence document are added. Changed non-test
  statements/functions: none; uncovered changed production lines: none.
  Base/current full-module statement percentages for auth-ceremonies and
  release-authority are NOT MEASURED. Whole-module runners include database
  fixtures forbidden by this task; a targeted subset is not substituted for
  that measurement. No coverage configuration, exclusion or threshold is changed.
- The external ledger was read without edits. SEC-105 is not recounted as a new
  issue. Historical fix labels for SEC-098, SEC-099 and SEC-104 are not converted
  into invented product-code repairs.
- No new invariant, controller route, DTO, release-catalogue entry, product Prisma
  query or production signing call is introduced. No regeneration, census move,
  baseline edit or invariant-spec change is needed. Failing proofs are retained
  for the fixing lanes, as requested.
