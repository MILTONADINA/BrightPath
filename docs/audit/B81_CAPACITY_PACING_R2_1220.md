# B81 capacity/pacing R2: retained fixtures, unchanged policies

Status: bounded task complete; all three final runs pass 21/21. This is local stack-B harness
work, not canonical backend coverage, graph admission, code convergence, release
approval or production evidence.

## Authority, requirements and containment

The bounded worker task records CTO authorization dated 2026-12-20 22:5x CST:
pace first, without raising policy values or bypassing controls. A fresh synthetic
leaf is permitted only if the invitation window makes pacing impractical (for
example, a daily window). No new leaf is used: the observed invitation issue
window is hourly, and the initial real wait was 133,262 ms.

Acceptance criteria:

- R2-INV: retain all invitation records and wait until the existing inviter/hour
  and pending/leaf policies admit at least twice one run's consumption.
- R2-MFA: retain all failed verification records and wait for the existing
  operator/purpose budget to admit the deliberately wrong-code proof and the
  subsequent successful reservation. No authority or factor is replaced.
- R2-READ: wait the full read-throttler window before a list-A authenticated
  fixture navigates, and make explicit helper status reads honor 429 Retry-After
  on the same session. Never retry a mutation or use sign-in as throttle relief.
- R2-PROOF: three final runs of both named specs through the sanctioned wrapper;
  distinguish actual Playwright counts from the wrapper's exit status. Run
  G3.4 PGlite and all three disposable PostgreSQL domains, backend lint and
  relevant named suites. Preserve every assertion and every policy value.

These requirements implement the task's pacing decision, not a new product
limit. INV-SEC-197 owns the distinction between throttling and a session verdict;
feature 21 O-21-1 and feature 05 AUTH-CEREMONY-LIFETIMES own the unchanged budgets.
A failure of the unchanged refusal/read-back assertions falsifies completion.

## Found windows and values before/after

All three failure classes take the PACING route. No seed capacity is raised,
no retained row or counter is deleted/updated, and no per-run leaf is created.

| Control | Before | After | Source |
| --- | ---: | ---: | --- |
| Invitation issues per inviter/tenant/hour | 20 | 20 | backend/src/identity/identity-invitation-issue-policy.helper.ts:13 |
| Live pending invitations per leaf | 150 | 150 | same file:14 |
| Invitation issue window | 3,600 s | 3,600 s | same file:15,45-50 |
| Configured MFA failed-verification capacity | 3 | 3 | deploy/selfhost/staging/gen-staging-bff-env.sh:79 |
| Configured MFA verification window | 900 s | 900 s | same file:80 |
| Read short tier | 5 / 1,000 ms | unchanged | backend/src/common/guards/throttler-tiers.helper.ts:26-49 |
| Read medium tier | 30 / 10,000 ms | unchanged | same file |
| Read long tier | 120 / 60,000 ms | unchanged | same file |
| Principal aggregate | 600 / 60,000 ms | unchanged | same file:62-75 |
| Existing synthetic learner capacity | 200 | 200 | deploy/selfhost/seed/synthetic-seed.sql:95 |

The two invitation-policy source lines and the seeded MFA settings are checked
byte-for-byte against HEAD by list-a-budget-pacing.check.ts. Runtime allowlisted
reads confirmed 5/30/120/600, MFA limit 3 and MFA window 900. `git diff --exit-code
-- backend deploy supabase` returned 0 with `PRODUCT_POLICY_DIFF unchanged exit=0`.
No application environment or credentials file was manually inspected or printed;
the sanctioned wrapper/fixtures keep their existing in-process credential load.

Initial read-only census of the exact step-up inviter returned:

    INVITATION_STEPUP retained=30 hourly=17 pending=24
    MFA_CENSUS purpose=ELEVATE_ROLE_GRANT retained=10 recent=2

An earlier query using a different seeded principal returned zero invitations;
that was not treated as the step-up inviter's census. The authoritative inviter
lookup joins profiles by tenant and the seed's synthetic.stepup@example.org.

## Implementation and headroom

`apps/portal/e2e/list-a-budget-pacing.ts` accepts only the exact stack-B Compose
project and loopback HTTPS origin. Its database statements begin BEGIN READ ONLY
and select only a wait duration; they never export invitation payloads, user
records, factors, passwords or cookies. Only the MFA limit and window are read
from the backend container, by an explicit two-name printenv allowlist.

Three issueInvitation calls consume at most three invitation records per full
run. The hook requires six available slots: at most 14 recent issues and at
most 144 live pending invitations before the run's people journeys. It waits
until enough existing rows naturally leave the applicable window, then re-reads
the census to detect intervening consumption. Pending invitations are counted
across the whole seeded leaf, not only this inviter. The wait bound refuses a
longer-than-hour window rather than truncating it or mutating a quota.

The operator issue journey deliberately submits one wrong code, then a fresh
valid code. A failed attempt retains one row; successful verifications release
their own reservation. The hook therefore needs two slots out of the existing
three, leaving at most one recent failure before the wrong-code proof. The
operator revoke's successful reservation still fits after that failure. No
failure row is forgiven. PLATFORM_ROLE_GRANT uses the existing
ELEVATE_ROLE_GRANT budget purpose, as the backend platform-scope suite proves.

The hooks have an explicit 3,720,000 ms scheduling budget so an hourly wait is
not mistaken for product failure; the test bodies retain their existing step-up
budgets and assertions. This is timing, not capacity. Four consecutive occupied
census reads or an invalid wait fail visibly. This is not a reservation across
independent workers: concurrent users of these same dedicated synthetic
principals can consume headroom after the observation; the server remains the
final authority and any denial remains a real failure.

`auth.fixture.ts` waits 60,000 ms before each authenticated list-A fixture's
first restore/sign-in navigation, inside the existing 360,000 ms fixture budget.
The wait is enabled only for list-A on the exact stack-B target. This lets the
previous journey's shell fan-out leave both the route-long and aggregate
windows before the next document loads. No response is intercepted or replaced.

`list-p3-bff.ts` now routes sessionOf's explicit status GET through the same
bounded full-Retry-After loop as a write's CSRF read, and returns that single
successful read rather than fetching status a second time. A non-429 refusal
still stops immediately and cannot authorize a write. Browser-fixture checks
exercise both callers against a real local HTTP server, including elapsed-time,
one-write-only and unauthorized-no-write assertions.

## Verification commands and results

Heavy commands ran after mem-guard and with nice -n 10. Jest used maxWorkers=3,
Vitest maxWorkers=3, Node tests test-concurrency=1, and the sanctioned wrapper
used its fixed single Playwright worker.

- Named portal helper checks (list-a-budget-pacing, bff-status-pacing,
  operator-grant-fixture, throttle-pacing, sign-in-evidence,
  sign-in-diagnostics, shell-read-evidence): 51 tests passed, zero failures,
  skips or cancellations. Includes actual PGlite evaluation of the read-only
  wait SQL at invitation/MFA boundaries and retained-row preservation.
- Full E2E TypeScript check: `tsc --noEmit -p tsconfig.e2e.json`, exit 0.
  Explicit E2E ESLint on all changed TypeScript files with
  e2e/eslint.roles.config.mjs and max-warnings=0: exit 0. The combined command
  ends `FINAL_PACING_HELPERS_TYPES_LINT exit=0`.
- Harness/session-bookkeeping/role-boundary-evidence: 51 passed, no failures,
  skips or cancellations; `PACING_AUTH_HARNESS_REGRESSIONS exit=0`. The offline
  listing uses only the low-entropy test-key-1 publishable fixture.
- Portal useInviteStaff.reissue, InviteStaffForm.reissue and PlatformGrantsPage:
  3 files / 15 tests passed; `PACING_PORTAL_MODULE_SUITES exit=0`.
- Backend `npm --prefix backend run lint:ci` and initial explicit E2E lint:
  `BACKEND_AND_PACING_LINT exit=0`. No backend module was changed.
- Diagnostic backend policy suites ceremony-budget.store,
  bp-session-elevate-001-platform-scope,
  identity-US-21.2-US-21.3-invitation-flow and identity-invitation-denial-audit:
  4 suites / 67 tests passed. G3.4 census pins: operations=169, tables=307,
  files=2. PostgreSQL admission/summary guards: 5 passed. Combined command:
  `PACING_POLICY_AND_G34_GUARDS exit=0`.
- G3.4 PGlite: 310 tests, 310 passed, zero failures/cancellations/skips/todo;
  `PACING_G34_PGLITE exit=0`. Raw ignored log:
  docs/audit/B81_PACING_G34_PGLITE_1220.log.
- Disposable PostgreSQL: all three domains passed and owned containers were
  removed. `PACING_G34_POSTGRES exit=0`; aggregate:
  `PG_RLS_PASS domains=3 tables=307 tests=310 exit=0`. Raw ignored log:
  docs/audit/B81_PACING_G34_POSTGRES_1220.log.

      PG_RLS_DOMAIN_PASS domain=academic tables=58 tests=59 exit=0
      PG_RLS_DOMAIN_PASS domain=finance tables=45 tests=46 exit=0
      PG_RLS_DOMAIN_PASS domain=identity-platform tables=204 tests=205 exit=0

- Final backend lint and whitespace check:
  `FINAL_BACKEND_LINT_AND_DIFF_CHECK exit=0`.

### Mutation and initially failing check

With only the new list-A full-window return changed to zero, the unchanged
throttle-pacing.check.ts suite reported 12 passed / 1 failed and
`0 !== 60000`. Command marker:

    MUTATION_SESSION_WAIT_REMOVED expected_exit=1 actual_exit=1

The full-window return was restored immediately, before the final battery.
The restored complete helper/types/lint command passed as recorded above.

The expanded helper battery also found an inherited stale boundary fixture:
shell-read-evidence.check.ts expected a 60-second wait to exceed a cap already
changed to 60 seconds by da1495d4ec. The existing false/no-retry assertion is
preserved with an actual above-cap input of 61 seconds; an additional assertion
checks that exactly 60 seconds is honored. The initial 48/49 failure is not
reported as a pass. No cap or product rate control changed in this task.

## Diagnostic runs before full-window fixture pacing

Both use the sanctioned command, with BP_PORTAL_CLONE set to this checkout:

    nice -n 10 bash "$HOME/Projects/BrightPath-runtime/staging-b/bin/run-journey-b.sh" e2e/list-a-learners.spec.ts e2e/list-a-operator.spec.ts

The wrapper exits 0 even on failing Playwright; counts below come from
`python3 scripts/b81-last-journey-evidence.py --trace-denials <logs>`.

| Diagnostic log | Selected | Passed | Failed | Not run | Skipped | Playwright rc |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| run-225657.log | 21 | 19 | 1 | 1 | 0 | 1 |
| run-230454.log | 21 | 19 | 1 | 1 | 0 | 1 |

In each, BP-ACADEMIC-ASSIGNMENT-001 saved its assignment but the post-reload
Current assignments row was not visible at list-a-academic.ts:230.
BP-ENROLMENT-CREATE-001 was the serial successor and did not run, not a pass.
The first trace records GET /api/v1/me/capabilities and several other shell
reads returning HTTP 429 TOO_MANY_REQUESTS, `ThrottlerException: Too Many
Requests`. The second records the same refusal on GET /api/v1/me/capabilities,
GET /api/v1/billing/plans/:id/tier and POST /api/v1/security/events. These are
observed responses, not proof that every refusal caused the missing row.
Both invitation issue/revoke and operator issue/revoke cases passed.

Run one waited 133,262 ms on the read-only invitation census, then re-read zero
wait before issuing. This is actual window expiry, not a refreshed quota or
new leaf. These diagnostics prompted full-window fixture pacing. The final
three-run battery uses the restored full-window code throughout.

## Final three-run battery

All three final runs completed on the same pacing implementation, without
intervening seed maintenance, quota updates, budget resets or fresh leaves.
Logs and artifacts live under
~/Projects/BrightPath-runtime/evidence/staging-b-20261127/.

| Final log | Selected | Passed | Failed | Not run | Skipped | Playwright rc |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| run-231219.log | 21 | 21 | 0 | 0 | 0 | 0 |
| run-233831.log | 21 | 21 | 0 | 0 | 0 | 0 |
| run-000430.log (2026-12-21 CST) | 21 | 21 | 0 | 0 | 0 | 0 |

`python3 scripts/b81-last-journey-evidence.py --quota-targets --trace-denials`
on all three exact paths returned `FINAL_THREE_PACING_COUNTS exit=0` and
`QUOTA_TARGETS runs=3 cases=6 passed=6 failed=0`. Each selected spec battery
fully passed, including invitation issue/revoke, the deliberately wrong-code
operator issue proof, fresh-session operator revoke, assignment reload and
durable enrolment read-back. There are no final failures to name. Each
Playwright summary reports 21 passed: 26.0m, 25.8m and 25.8m respectively; the wrapper's final marker is
`FINAL_PACING_JOURNEY_END run=3 wrapper_exit=0`. The time cost is deliberate
harness pacing, not a product latency measurement. The passing level/subject
cases still assert release-disabled states and do not establish their activation.
No retained-failure trace archive exists for a passing case under the wrapper's
retain-on-failure setting.

Final READ-ONLY database read-back, after the third run, returned:

    INVITATION_FINAL retained=45 hourly=6 pending=34
    MFA_FINAL purpose=ELEVATE_ROLE_GRANT retained=15 recent=1
    LEARNER_FINAL cap=200 retained=140 held=0
    FINAL_PACING_RETAINED_CENSUS exit=0

The invitation and MFA totals include the two diagnostics and all three final
runs. They preserve the initial retained records; only time removes them from
the rolling budgets. The existing learner capacity stays 200 throughout.

## Recovery and remaining authority boundaries

Revert only the harness diff if pacing is no longer wanted; no database rollback,
authority repair, migration, quota reduction or production operation is needed.
A policy/target mismatch or long pending-invitation expiry refuses before a
write; do not clear counters or raise a cap in response. Reuse of the dedicated
principals by another job can invalidate an observation, so keep every actual
refusal and independently inspect the endpoint/response before declaring a pass.
The deliberate wrong-code and fresh-session/refusal proofs remain intact.
