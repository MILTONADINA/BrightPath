# Journeys harness continuation evidence

## 2026-12-08 — record-11 test-owned repairs

Status: PARTIAL. These are local staging A results, not canonical convergence,
graph admission, release readiness or production evidence. Failing and
unexecuted journeys are not credited as passes.

### Authority and changes

- INV-SEC-108
  (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:14649-14669`) requires a
  current-session challenge for every already-verified factor. The fixture now
  follows the live server-rendered challenge rather than a principal allowlist,
  submits the real seeded TOTP through the real form, observes the challenge
  response, and waits for the signed-in shell. Password-only principals remain
  password-only when the server does not challenge them.
- The session journey is decomposed into bounded serial refusal,
  accepted-password and landing steps sharing one context. Cookie, opacity,
  provider-call, refresh, rotation and old-handle-refusal assertions remain.
- Finance keeps the ten-resume bound and every
  completion/zero-pending/result-table assertion; each resume waits for POST
  plus GET batch/items and the rendered pending count. It does not rely on
  networkidle or a stale button count.
- Enrollment replaces the unused E2E_BACKEND_URL presence boolean with the
  authenticated /api/v1/students response and protected-screen readiness. Its
  three form tests run without a fabricated availability flag.
- Sign-in diagnostics reduce auth responses to status and key NAMES only, with
  public readiness/refusal stages. No credential, TOTP, cookie, response value
  or trace was printed by these diagnostics.
- The new helper is included explicitly in tsconfig.app.json because the
  existing composite app includes auth.fixture.ts through tests. The first
  typecheck identified TS6307; no baseline was changed. Two JSON comments were
  removed because the editing tool validates this JSON-named file as strict
  JSON.

### Decisions taken

- Use E2E_EXTERNAL_STAGING=true with exact
  APP_URL=https://bp-staging.localhost:18443. This mode registers no webServer,
  refuses any other origin, and refuses a production-build/PWA claim. The
  supplied run-listA-dev-v3.sh builds and rsyncs into the read-only staging
  checkout, so it was read but NOT executed.
- Reproduce the runner's invited administrator via
  E2E_ADMIN_SEEDED_PRINCIPAL=stepup, resolved in the existing credential
  fixture; no credential export/read by a diagnostic tool. Normal explicit
  E2E_ADMIN_* precedence remains. The other job's parent projection and seed
  consumers are untouched.
- Keep genuine form-field validation rather than stale selectors: separate First
  Name / Last Name visibility assertions become Full Name / Admission Number
  visibility assertions for StudentDialog.tsx:95-109; a DOM error-node assertion
  becomes native required/valueMissing/focus assertions for the same invalid
  empty submission. No product validation was changed.
- No MFA policy, role grant, release admission, refusal assertion, floor,
  threshold, baseline or ratchet was relaxed. No seed rerun, stack
  reconfiguration, rebuild, restart, migration or deployment was performed.
- Count configuration-only rejected invocations against the two-attempt cap. No
  group is invoked a third time. No product fix is included.

### Exact runner

Working directory: apps/portal. Each actual staging invocation sets the
following environment inputs explicitly:

```text
E2E_EXTERNAL_STAGING=true
APP_URL=https://bp-staging.localhost:18443
E2E_LIST_A_JOURNEYS=true
E2E_ADMIN_SEEDED_PRINCIPAL=stepup
BP_SEED_CREDENTIALS=/Users/milto/Projects/BrightPath-runtime/work/staging-20261123/deploy/selfhost/seed-credentials.local.env
BP_E2E_FIXTURES=/Users/milto/Projects/BrightPath-runtime/work/staging-20261123/deploy/selfhost/e2e-fixtures.local.env
E2E_STAGING_LEAF_SPKI=<computed from the staging public leaf certificate with the runner's openssl SPKI pipeline; not a credential>
pnpm exec playwright test e2e/<group>.spec.ts --workers=1 --retries=0 --reporter=list --trace=off --output=test-results/journeys-harness-20261208/<group>-2
```

The first eight non-session invocations had no effective external-staging
environment in the separate background shell and stopped during configuration,
before test enumeration. Exact error:

```text
Error: REFUSED: VITE_SUPABASE_PUBLISHABLE_KEY is not set. Set it to the publishable key of the target project (for the local stack, see `supabase status`).
```

The corrected batch sets all inputs in the same command as Playwright. Each of
those first invocations executed zero tests; all returned 1. No key was obtained
to work around the refusal.

The second batch used one worker, serial groups, with no added start spacing.
Later 429s are preserved as stack/budget failures; neither their exact budget
bucket nor other workers' contribution is established. A follow-up run must
coordinate the shared principals and budget windows, not lower the product
budget.

### Per-group final-attempt results

| Group                | passed | failed | skipped | did not run | exit | reason/class                                                                                                                                                                                                                                                                            |
| -------------------- | -----: | -----: | ------: | ----------: | ---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| list-a-session       |      1 |      1 |       0 |           4 |    1 | Stack gap: wrong-password login returned 429 rather than 401 on attempt 2. Attempt 1 reached the refresh test but redirected away from /teacher/home after refresh; the exact product cause is unresolved.                                                                              |
| list-a-finance       |      3 |      1 |       0 |           6 |    1 | Test defect: the seeded fee is not on the first list page; the snapshot exposes Show more drafts. Issuance never began, so the resume fix and the six following money-movement tests remain unverified.                                                                                 |
| list-a-statement     |      1 |      0 |       0 |           0 |    0 | No executed failure.                                                                                                                                                                                                                                                                    |
| student-enrollment   |      6 |      2 |       0 |           0 |    1 | Stack gap / unresolved product candidate: first admin and seededAdmin logins returned 200 but their following status reads returned 403; public refusal was classified immediately. All three form tests executed and passed.                                                           |
| full-school-ops-a    |     24 |      4 |       0 |           0 |    1 | Stack gap / unresolved product candidate: teacher, finance, guardian and student first logins returned 200 then status 403/public refusal. Later guardian/student sign-ins completed real MFA and subsequent audience-refusal tests passed.                                             |
| full-lms             |     15 |      1 |       0 |           0 |    1 | Stack gap / unresolved product candidate: assignment-form navigation lost the teacher session; the failure snapshot is the empty sign-in form. All four learner refusal tests passed after a real second-factor challenge.                                                              |
| full-communication   |      3 |      8 |       0 |           0 |    1 | Stack gap: eight staff fixture sign-ins received login 429. All three guardian refusal journeys passed after a real MFA challenge.                                                                                                                                                      |
| multi-role-dashboard |      7 |      2 |       1 |           0 |    1 | Stack gap: seededAdmin and teacher logins received 429. Student completed MFA and its dashboard passed. Seed gap: parent still lacks E2E_PARENT_EMAIL / E2E_PARENT_PASSWORD; its existing skip remains.                                                                                 |
| list-p3-guardian     |      3 |      3 |       0 |           2 |    1 | Stack gap: relationshipAdmin login 429 twice; payer login 200 followed by status 403/public refusal. Guardian and learner completed real MFA. Seed gap: the G-10 invitation journey is undeclared for its three missing fixture inputs, separate from the two serial did-not-run tests. |

Final-attempt totals (programmatically checked against each one-worker
enumeration): 63 passed, 22 failed, 1 skipped, 12 did not run across 9 groups.
The G-10 undeclared journey is additional missing coverage, not a Playwright
skipped/did-not-run test.

Session attempt 1 is additional evidence, not overwritten by the final row:
terminal output was `  1 failed` and `  5 passed (38.6s)`, with
`journey=list-a-session attempt=1 exit_code=1`. Failure was
`Expected authenticated navigation to remain on /teacher/home; a redirect or access-denied route means the product view was not exercised.`
at the refresh step; snapshot showed the public school setup/sign-in start
screen. The first five decomposed sign-in/session steps passed. Its raw output
is in the worker command transcript, not a local log file. Attempt 2 returned
`Received: 429` at the unchanged password-refusal status assertion; four later
serial tests did not run.

### Failure follow-ups (not fixes claimed here)

- Test defect: apps/portal/e2e/list-a-finance.spec.ts:193 assumes the fixed fee
  is in the first page.
  apps/portal/src/pages/finance/collection/FeeDraftsPage.tsx:131-138 exposes
  Show more drafts; failure snapshot line 182 contains that button. Add bounded,
  response-and-render-synchronized pagination through that real control, then
  rerun the entire ten-test serial group. The resume loop in this commit did not
  execute on staging, and the six settlement/allocation/correction/reversal
  tests did not run.
- Unresolved product/stack candidate: login 200 -> status 403 -> public refusal,
  now observed in student-enrollment, full-school-ops-a and the payer P3 case.
  The entry points are backend/src/auth/bff-web-session.controller.ts:99-107
  (status is AllowWithoutMfa),
  apps/portal/src/lib/api/auth/web-session-core.ts:49-56 and
  apps/portal/src/lib/auth/usernameAuth.ts:198-207 (status/login failure maps to
  opaque refusal). Response key names and statuses do NOT identify the failing
  guard. A product root cause is not established; do not change MFA policy or
  accept the refusal as success.
- Unresolved product/stack candidate: session loss during refresh/navigation
  (list-a-session.spec.ts:250) and assignment creation transition
  (full-lms.spec.ts:58, snapshot on /auth). Exact root cause remains open; do
  not claim a product patch from a later sign-in success.
- Stack/budget gap: observed login 429s in session, communication, multi-role
  and P3 relationship-admin paths. PasswordLoginBudgetGuard at
  backend/src/auth-ceremonies/password-login-budget.guard.ts:6-13 charges every
  attempt before the provider; these diagnostics do not establish which limiter
  emitted each 429. Coordinate future runs and keep every identity-opaque
  refusal assertion.
- Seed gaps remain owned by the other job: parent credentials and G-10
  invitation inputs. No seed-owned spec or seed file was edited.

### Same-shape sweep

`search_files` over apps/portal/e2e found no other static challenge-population
decision. Remaining hand-written auth-navigation sites outside this bounded
ownership are apps/portal/e2e/list-a-identity.spec.ts:74, list-a-sessions.ts:46
and roles/support.ts:51; the teacher-only/password and role-suite ceremonies
need separate review rather than being silently refactored here. Logout waits in
auth.spec.ts:150, list-a-sessions.ts:74 and fee-payment-flow.spec.ts:165-181 are
sign-out controls, not the stale sign-in population.

### Local verification

- `pnpm exec vitest run src/tests/e2e-auth-principals.test.ts src/tests/e2e-auth-session-contract.test.ts --no-coverage --maxWorkers=2`:
  `      Tests  23 passed (23)`; `focused-auth-session-unit exit_code=0`.
- Mutation in an isolated source copy: replace only the live challenge predicate
  with one that never recognizes the real challenged state. Same credential
  tests: `      Tests  2 failed | 16 passed (18)`;
  `challenge-decision-mutation exit_code=1` (EXPECTED). The normal source was
  never mutated, and the focused passing run above is separate restoration
  evidence.
- An initial mutation command omitted a positional test filter and used
  mergeConfig, which concatenated the include globs with the base corpus. It
  accidentally began unrelated portal tests and was stopped by the 600 s tool
  timeout: `[Command timed out after 600s]`, exit 124. This violated the
  bounded-suite instruction; it is not credited as mutation evidence or a
  completed full portal suite. The corrected mutation command supplies the exact
  file and replaces the include array.
- Ordinary portal eslint ignored e2e/** and playwright.config.ts and returned 1
  for ignored-file warnings. A temporary strict TypeScript ESLint config
  (recommended JS + typescript-eslint strict, noInlineConfig, no suppressions)
  under the ignored test-results directory checked every changed TypeScript
  file: `changed-file-strict-eslint exit_code=0`.
- External-staging config behavior checks: staging A has no webServer and
  workers=1; an unapproved origin and a production-build claim both throw.
  `external-staging-config checks exit_codes=0,0,0`.
- Required self-check gates ran: check-spec-traceability,
  check-tenancy-invariants, check-behavioural-proofs,
  check-ratchet-maintenance-policy and portal-vacuous-test-ratchet each
  returned 0. Ratchet output:
  `portal vacuous tests: 1443 (baseline 1443) over 26386 tests in 3262 files`;
  no baseline updated.
- OpenAPI compatibility and response-schema checks returned 0; no backend
  controller/DTO or generated contract changed.
- Portal typecheck after helper registration:
  `portal typecheck: 0 errors (baseline 0, syntax-class 0)`;
  `portal-typecheck-after-include exit_code=0`. The E2E surface also reports
  `portal E2E typecheck surface: 154/154 exact files, 0 errors`.
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `check-openapi-freshness exit_code=0`.
- The self-check ran: allowed-path and added-diff assertions, helper
  registration, no new committed test files, source caps, same-shape sweep,
  formatting, zero-warning changed-file strict ESLint, the required gates above
  and whitespace checks. Output:
  `self-check: allowed paths only; no added unsafe casts/suppressions; helper registered; no new test files; no production source changes; same-shape sites recorded`.
  Final committed-diff and history secret-scan results are retained in the
  worker command transcript after the one commit; no pass is pre-credited here.
- Full backend / Flutter suites: NOT RUN (orchestrator). Full portal suite: NOT
  COMPLETED; the accidental unfiltered invocation above is disclosed, not
  credited. No canonical backend receipt, production build, release approval or
  code-convergence claim is made.

### Retained raw logs (gitignored, local to this checkout)

The table below hashes the UTF-8 log text read by the verification helper. Paths
are relative to the repository root. Logs contain only the existing test output
plus sanitized status/key/stage diagnostics; storage-state artifacts must not be
published.

| Path                                                                               | digest                                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| apps/portal/test-results/journeys-harness-20261208/logs/list-a-session-2.log       | "sha256:dc330158bc60c802ba05381fa969cfacdbd21143fc0dc829adffadd21c0e655d" |
| apps/portal/test-results/journeys-harness-20261208/logs/list-a-finance-2.log       | "sha256:987d75dcf983dde89ff5ff8d7b2fddf6b51ad92f9e8a88e168cc8216454a37f9" |
| apps/portal/test-results/journeys-harness-20261208/logs/list-a-statement-2.log     | "sha256:0bf0c792787fc791187a2ce57728026ad8d3d0d8c6450f86fab56aa94543802d" |
| apps/portal/test-results/journeys-harness-20261208/logs/student-enrollment-2.log   | "sha256:5a5ec2767786beeaebb3a6360ad27ec012d2a0979de89e6747df9e4f6315c95a" |
| apps/portal/test-results/journeys-harness-20261208/logs/full-school-ops-a-2.log    | "sha256:1c19c57593df247addf86db80e393f920188192503def4916df61a4253b26b34" |
| apps/portal/test-results/journeys-harness-20261208/logs/full-lms-2.log             | "sha256:37ac51c2056729fe4bd3a41e5831896c790550c75733c0e47bfcff1b18b1a29f" |
| apps/portal/test-results/journeys-harness-20261208/logs/full-communication-2.log   | "sha256:d7e44572bb009786483b8996ffe8b9b0525623f6426d1ef96c08419524aa9988" |
| apps/portal/test-results/journeys-harness-20261208/logs/multi-role-dashboard-2.log | "sha256:2673a0e83da8cf77101670c0706bb449dc328583509f5e344506a4c20709a160" |
| apps/portal/test-results/journeys-harness-20261208/logs/list-p3-guardian-2.log     | "sha256:8e653b158b4842280b74cc64d0c3be8b2120619b4d6d2e2aaa1a5f52b28f57a6" |
