# B81 verifier fix items 1220 — local verification

Scope: `feature/b81-batch-20261218`, starting at `6ce7b07946`.
This is local diagnostic evidence, not canonical backend coverage, graph
admission, release approval or production evidence.

## Source-derived census maintenance

Ran `node scripts/lib/preflight-g3-4-census.mjs --write`, then `--check`.
The source census measures 169 operations and 307 tables. Contrary to the task's
initial attribution, `supabase/migrations/tests/preflight-g3-4.helper.mjs` already
pinned 169 operations (unchanged); the PostgreSQL runner still pinned 157.
The writer updated `scripts/run-preflight-g3-4-postgres.mjs` to 169. Both table
pins remain 307. No ACL/RLS assertion, aggregate floor or migration changed.

The G3.4 section's three PGlite domain tests were run serially with
`node --test --test-concurrency=1 --test-reporter=tap` and their explicit paths
`supabase/migrations/tests/preflight_g3_4_{academic,finance,identity_platform}.test.mjs`:
310 tests passed, no failures, skips or cancellations.

`node scripts/run-preflight-g3-4-postgres.mjs` exited 0 and produced:

    PG_RLS_DOMAIN_PASS domain=academic tables=58 tests=59 exit=0
    PG_RLS_DOMAIN_PASS domain=finance tables=45 tests=46 exit=0
    PG_RLS_DOMAIN_PASS domain=identity-platform tables=204 tests=205 exit=0
    PG_RLS_PASS domains=3 tables=307 tests=310 exit=0

Each domain replayed 734 migrations with zero replay failures. The runner removed
its own disposable PostgreSQL containers. It did not reset the shared stack.
The five tests in `scripts/preflight-g3-4-postgres.test.mjs` also passed.

## Invitation reissue attribution

The route is present, not renamed: `IdentityInvitationReissueController` is
registered by `identity.module.ts` and serves
`POST /api/v1/identity/invitations/:id/reissue`. Its independent
`InvitationReissueGate` requires `BP-INVITATION-REISSUE-001`, which is not a
list-A operation. Issue/revoke admission does not admit reissue.

The final stack-B run observed:

    [invitation-reissue] endpoint=POST /api/v1/identity/invitations/:id/reissue status=404 code=RELEASE.OPERATION.DISABLED

The captured response message was `This operation is not available in this
release.` This is release-admission state, not a missing branch route. No
profile, capability, guard or release admission was changed to force success.
The journey now reports only the failing endpoint, status and error code; no
one-time link, request body or session material is logged. Its success assertions
remain unchanged, so this test still fails on stack B.

## Fixture corrections

Withdrawal now bootstraps a fresh synthetic learner and legacy
`student_enrollments` row for each execution, copying only school/year/class
references from the synthetic template. It does not reuse or reset the withdrawn
row. The bootstrap requires both the exact local stack-B Compose project and
origin, predicates the template by synthetic tenant and school, validates UUIDs,
and inserts only test records. It never changes auth, grants or rate counters.
The browser still uses the existing shared administrator sign-in and exercises
the actual withdrawal and reload read-back assertions.

The role-boundary journey requested `adminPage` and `teacherPage`, which both use
the same Playwright page. It now uses the existing `adminSeparatePage` fixture,
keeping the observer and administrator in separate contexts without an extra
administrator login. A harness regression checks this wiring.

Final run: the withdrawal journey passed in 3.1 seconds, including its reload.
The attempted seeded-admin variant was not retained: that principal had no
admitted workflows, so it could not exercise the view.

## Local suites

All heavy commands were preceded by the worker memory guard and used `nice -n 10`.
Jest/Vitest were capped at three workers; the sanctioned journey target used one.

- `node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs`:
  5 passed, exit 0.
- `pnpm --filter backend lint:ci`: exit 0.
- `pnpm --filter backend exec jest --maxWorkers=3
  identity-invitation-reissue-admission.spec.ts identity-invitation-reissue.spec.ts
  enrolment-exit.bp-progression-withdraw-001.spec.ts`: 3 suites, 49 tests passed,
  exit 0. These are diagnostic module tests, not canonical coverage.
- `pnpm --filter @brightpath/portal exec vitest run --no-coverage --maxWorkers=3`
  with `useInviteStaff.reissue.test.tsx`, `US-14.5.withdraw-learner.test.tsx`,
  `FR-010.withdraw-client.test.ts` and `FR-005.civil-date.test.ts`: 4 files,
  25 tests passed, exit 0.
- `pnpm --filter @brightpath/portal exec tsx --test --test-concurrency=1
  e2e/withdrawal-fixture.check.ts e2e/enrolment-journey-evidence.check.ts
  e2e/harness.check.ts`: 47 passed, exit 0. The offline listing checks used
  `VITE_SUPABASE_PUBLISHABLE_KEY=test-key-1`; no network credential was invented.
- `pnpm --filter @brightpath/portal exec tsc --noEmit -p tsconfig.e2e.json`:
  exit 0.
- ESLint with `-c e2e/eslint.roles.config.mjs --max-warnings=0` on the five changed
  E2E files: exit 0. The portal's default config excludes E2E, so it is not used
  as evidence for these files.

## Sanctioned journey target and remaining failures

Executed the required target three times; the final run used the final journey
source (the subsequently added harness-only regression changes no journey):

    BP_PORTAL_CLONE="$PWD" nice -n 10 bash "$HOME/Projects/BrightPath-runtime/staging-b/bin/run-journey-b.sh" e2e/list-a-learners.spec.ts e2e/list-a-operator.spec.ts

Final log:
`/Users/milton/Projects/BrightPath-runtime/evidence/staging-b-20261127/run-213936.log`.
Final artifacts are the sibling `artifacts-213936` directory.
Result: 21 selected, 15 passed, 4 failed, 2 did not run. The wrapper itself exits
0 even when Playwright reports `rc=1`; its shell exit is not a passing verdict.

Remaining failures, without weakened assertions:

1. Invitation reissue: POST `/api/v1/identity/invitations/:id/reissue`, 404,
   `RELEASE.OPERATION.DISABLED`, message above. Its serial revoke successor did
   not run.
2. Enrolment creation replay: GET `/api/v1/auth/web-session/status`, 429,
   `TOO_MANY_REQUESTS`, `ThrottlerException: Too Many Requests`. The helper failed
   before sending its last prerequisite replay because it had no CSRF proof.
3. School-administrator platform boundary: POST
   `/api/v1/access/role-grants/platform`, 403, `AUTH.ELEVATION.REQUIRED`,
   `Confirm your password and authenticator code to continue.` The expected
   denial arrived, but `boundaryBody` failed with `expected a backend object`.
   This trace also contains a status-read 429 and a subsequent 401. No complete
   unchanged-state boundary proof is claimed.
4. Operator grant issue: `operatorPage` setup exceeded its 75000 ms fixture
   timeout. Its trace includes POST
   `/api/v1/auth/identity/5e1f000d-0000-4000-8000-000000000001/reauth`, 403;
   no code/message body was captured for that response. Its serial revoke
   successor did not run. Operator issue/revoke passed in the preceding run
   (`run-213334.log`), not in the final run.

The signal journey was not declared because `E2E_OPS_SIGNAL_JOURNEY` was missing;
it is not included among the 21 selected tests. No missing fixture is called a
pass. Remaining admission, pacing, envelope and operator-fixture issues are
reported, not bypassed.
