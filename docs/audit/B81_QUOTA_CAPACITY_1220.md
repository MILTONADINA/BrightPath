# B81 fixed synthetic learner capacity

Status: quota-valid target journeys PROVEN in all three runs; full-spec battery
PARTIAL because unrelated rate/ceremony failures remain in runs two and three.

Bounded task authority: CTO staging-seed arrangement, 2026-12-20. This is local
staging evidence, not canonical backend coverage, graph admission, release
approval or production evidence. No release profile or product quota control
is changed.

## Requirement and boundary

The positive onboarding and enrolment cases in B81_LAST_JOURNEY_FIX_1220.md
failed at POST /api/v1/schools/:id/learner-onboarding with HTTP 403,
QUOTA.STUDENTS_LIMIT, `Student limit reached`. The controlling value is the
synthetic tenant row's max_students, not the release profile:
backend/src/tenancy-lifecycle/quota-reservation.helper.ts locks that row and
counts live students plus held reservations. The backend implementation and
its denial remain unchanged (feature 36 FR-002).

Before maintenance, the read-only local stack-B census returned:

    QUOTA_BEFORE max_students=100 retained=102 live=102 held=0

The maximum consumption of the two selected specs on one complete run is five:
two roster learners (ROSTER_CREATION_CASES), one withdrawal bootstrap learner,
one single-onboarding learner, and one placement-onboarding learner. Membership
intent replays do not create additional learners. The operator spec creates no
learners. All retained rows, including withdrawn/deleted history, stay in place.

The fixed synthetic quota is 200, explicitly seeded rather than relying on the
tenants column's default of 100. It is not recomputed from current consumption
on each run. At the observed retained count, it exceeds retained records plus
three complete runs (the authorization requires at least two). The capacity
SQL also counts every held reservation and refuses insufficient headroom.
The changed literal is deploy/selfhost/seed/synthetic-seed.sql:95; the one-time
existing-seed arrangement pins the same 200 at seed/list-a-capacity.sql:11.

## Maintenance and recovery

Initial rebuilds use deploy/selfhost/seed/synthetic-seed.sql. Existing stack B
was maintained ONCE, without replaying the main seed or rotating credentials:

    nice -n 10 node deploy/selfhost/seed/list-a-capacity.mjs

The dedicated transport accepts only bp-v1b-20261127-db-1 with its matching
Compose project label. SQL locks and checks the exact synthetic tenant ID,
slug, school ID, organization and code; accepts only the old default 100 or
the already-arranged fixed 200; and updates only that tenant's max_students.
It contains no deletion, reservation/session/auth write or migration. The
journey wrapper and fixtures never invoke capacity maintenance.

Actual maintenance and immediate database read-back:

    NOTICE:  LIST_A_CAPACITY before=100 after=200 retained=102 held=0 max_per_run=5 proof_runs=3
    QUOTA_AFTER max_students=200 retained=102 live=102 held=0
    CAPACITY_ARRANGEMENT_AND_READBACK exit=0

An unexpected target, cap, or insufficient three-run capacity aborts the
transaction. Do not raise the cap per run; exhaustion requires an approved
rebuild/owner decision. Do not revert to 100 on a retained database above that
cap: it would deliberately reintroduce the refusal. Rebuild from the previous
seed only when disposal of that synthetic stack has independent authorization.
No production maintenance or migration application is authorized by this note.

## Verification

Heavy commands use mem-guard first and nice -n 10. Jest uses --maxWorkers=3;
Node suites are serial; the sanctioned wrapper uses one Playwright worker.

- `node --test --test-concurrency=1 deploy/selfhost/tests/list-a-capacity.test.mjs
  deploy/selfhost/tests/synthetic-seed.test.mjs`: 41 passed, zero failures,
  skips or cancellations, exit 0. Explicit repo-root ESLint with
  deploy/selfhost/eslint.config.mjs on the new transport and suite: exit 0.
  Combined command ends `CAPACITY_TESTS_AND_ROOT_LINT exit=0`.
- `npm --prefix backend run lint:ci`: `BACKEND_LINT_CI exit=0`.
- `pnpm --filter backend exec jest --maxWorkers=3
  quota-reservation.FR-002.spec.ts quota-sinks.FR-002.spec.ts
  tenant-seat-quota.helper.spec.ts entitlements-quota.service.spec.ts`:
  `Test Suites: 4 passed, 4 total`, `Tests:       36 passed, 36 total`,
  `QUOTA_MODULE_SUITES exit=0`. No backend module changed; these are diagnostic
  quota-control regressions, not canonical backend coverage.
- G3.4 PGlite section, `node --test --test-concurrency=1 --test-reporter=tap`
  with explicit preflight_g3_4_academic.test.mjs, preflight_g3_4_finance.test.mjs
  and preflight_g3_4_identity_platform.test.mjs under supabase/migrations/tests:
  `# tests 310`, `# pass 310`, `# fail 0`, no cancellations/skips/todo, exit 0.
  Raw log: docs/audit/B81_QUOTA_G34_PGLITE_1220.log (gitignored).
- `node scripts/run-preflight-g3-4-postgres.mjs`: exit 0; all three domains
  replayed 734 migrations with zero replay failures. Raw log:
  docs/audit/B81_QUOTA_G34_POSTGRES_1220.log (gitignored).

      PG_RLS_DOMAIN_PASS domain=academic tables=58 tests=59 exit=0
      PG_RLS_DOMAIN_PASS domain=finance tables=45 tests=46 exit=0
      PG_RLS_DOMAIN_PASS domain=identity-platform tables=204 tests=205 exit=0
      PG_RLS_PASS domains=3 tables=307 tests=310 exit=0

- `node scripts/lib/preflight-g3-4-census.mjs --check`:
  `PASS: G3.4 census pins operations=169 tables=307 files=2 mode=--check`.
  `node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs`:
  5 passed, exit 0. No census, floor or migration changed.

## Three sanctioned runs on one fixed capacity

Each uses the authorized command, without seed maintenance between runs:

    BP_PORTAL_CLONE="$PWD" nice -n 10 bash "$HOME/Projects/BrightPath-runtime/staging-b/bin/run-journey-b.sh" e2e/list-a-learners.spec.ts e2e/list-a-operator.spec.ts

Counts come from `python3 scripts/b81-last-journey-evidence.py <run logs>`,
which validates the actual Playwright summary, not the wrapper's exit status.
Logs/artifacts are under ~/Projects/BrightPath-runtime/evidence/staging-b-20261127/.

| Run | Selected | Passed | Failed | Not run | Skipped | Playwright rc |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| run-222946 | 21 | 21 | 0 | 0 | 0 | 0 |
| run-223512 | 21 | 20 | 1 | 0 | 0 | 1 |
| run-224143 | 21 | 18 | 2 | 1 | 0 | 1 |

Both quota-blocked target cases (BP-LEARNER-ONBOARD-001 and
BP-ENROLMENT-CREATE-001) passed in ALL THREE logs, including their unchanged
read-back/intent assertions. The evidence helper's new --quota-targets option
refuses a missing, failed or duplicated passing target line; six unit tests
also cover the original summary checks and closed-code/identifier filtering.
The helper gained only the three observed invitation/factor refusal codes in
its closed diagnostic vocabulary; it emits no request payloads or session data.

    python3 scripts/b81-last-journey-evidence.test.py
    Ran 6 tests in 0.002s
    OK

    python3 scripts/b81-last-journey-evidence.py --quota-targets <the three log paths above>
    QUOTA_TARGETS runs=3 cases=6 passed=6 failed=0
    QUOTA_TARGET_EVIDENCE exit=0

Final READ-ONLY database census after the third run (exit 0):

    QUOTA_FINAL max_students=200 retained=117 live=117 held=0
    FINAL_QUOTA_READBACK exit=0

No capacity maintenance or rebuild occurred between the runs: the unchanged
200 cap covered all 15 new records, preserving the initial 102. No per-run
quota increment, held-seat release, retained-record deletion or guard change
was used. The wrapper exited 0 for every run, including the failed batteries;
the table reports the real Playwright result and rc instead.

Run two's remaining failure is BP-SESSION-REVOKE-001 (named principal), not
learner creation: `Test timeout of 30000ms exceeded.` while waiting for the
`/school access/i` heading on /admin/role-grants (list-a-sessions.ts:51), before
the revoke action. The retained trace, extracted with
`python3 scripts/b81-last-journey-evidence.py --trace-denials <run-223512.log>`,
records GET /api/v1/me/capabilities returning HTTP 429, code TOO_MANY_REQUESTS,
message `ThrottlerException: Too Many Requests`. It also records that response
for POST /api/v1/security/events and GET /api/v1/billing/plans/:id/tier, and an
HTTP 401 AUTH.SESSION.REQUIRED (`Unauthorized`) on GET
/api/v1/auth/web-session/status. Those are observed responses, not proof that
every refusal caused the failed heading (an unauthenticated initial status
read can be normal). No revocation/read-throttle assertion or control was
changed to make this run pass. Three wholly green runs are not established.

Run three's invitation-revoke test fails while issuing its prerequisite
invitation, before revocation. Its exact response is POST
/api/v1/identity/invitations, HTTP 429, IDENTITY.INVITATION.QUOTA,
`Too many invitations right now. Try again later.` The test reports neither the
step-up dialog nor the issued-invitation result visible at list-a-people.ts:81.
The operator issue test submits the intentionally wrong factor and receives
POST /api/v1/auth/web-session/elevate, HTTP 401,
AUTH.MFA.VERIFICATION_FAILED, `The code could not be verified.` Its subsequent
fresh-code submission returns HTTP 429, AUTH.MFA.BUDGET_EXHAUSTED,
`Too many attempts. Try again later.` The dialog therefore remains visible
at list-a-step-up.ts:41. The initial POST /api/v1/access/role-grants/platform
returns the expected HTTP 403 AUTH.ELEVATION.REQUIRED. The serial operator
revoke successor did not run and is not a pass. These exact refusal bodies are
reproducible with --trace-denials on run-224143.log. No invitation or factor
budget was cleared/raised, principal re-enrolled or step-up bypassed.

Focused capacity tests execute the real SQL against a minimal PGlite schema,
not the application quota implementation. They check exact preservation of
records/holds/other tenant, idempotent fixed quota, three-run headroom including
holds, and refusal of wrong seed/NULL/unexpected quota. The existing synthetic
seed suite exercises its stubbed Docker transport, not a live credential reset.
The first new preservation test exposed unordered SQL row assumptions; it was
corrected with stable ID ordering and explicit tenant lookup, keeping every
assertion. An initial ESLint invocation from backend ignored files outside its
base path and failed --max-warnings=0; the repo-root explicit ESLint invocation
then completed with exit 0 before maintenance.
