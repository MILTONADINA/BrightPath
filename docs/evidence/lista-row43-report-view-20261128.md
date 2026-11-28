# List A row 43 — `BP-REPORT-VIEW-001` made drivable (FIRST_SCHOOL_PORTAL_V1)

Date: 2026-11-28. Branch: `feature/lista-row43-report-view-20261128` (from the dev tip f1f8335526).

## Kind of gap: (c) partly each

- **Built (a):** the documents fully specify the report envelope (feature 37
  FR-011/FR-012, already implemented) and the attendance content rules
  (feature 31 FR-013/FR-014). What was missing was engineering: no projection
  definition was registered and no `report_projection_versions` row existed,
  so every projection answered the neutral 404.
- **Blocked (b), and not pre-empted:** an attendance *rate* in a report.
  LB-07 (status OPEN) leaves to the school "Which statuses count as attended
  in reports." The projection therefore reports raw per-status counts and
  labels `attended_rate: NOT_COMPUTED`; no rate basis was invented.

## Sentences relied on

| Source | Line | Sentence |
| --- | --- | --- |
| `docs/release/V1_LIST_A_INVENTORY.md` | 78 | "NOT_PROVEN: BP-REPORT-VIEW-001 (no report projection is registered: report-projection.registry.ts has no registerReportProjection() caller, so every projection answers 404)" |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | 129 | "`BP-REPORT-VIEW-001` — Bounded report views with declared completeness" (list A, OWNER-UX-001) |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md` | 119 | "Missing backend operation: at least one registered report projection definition (with its `report_projection_versions` row)." |
| `features/feature-37-tenant-isolation.md` | 78 | FR-011: "A report view MUST label empty, live, snapshot, capped ... states, and MUST NOT leak data or masquerade as a complete exact cohort." |
| `features/feature-37-tenant-isolation.md` | 79 | FR-012: "A tenant-wide report principal without clinical, guardian or finance resource authority MUST receive only the minimum approved aggregate, never a full cross-leaf learner record" |
| `features/feature-37-tenant-isolation.md` | 160 | "`GET` `/reports/:projection` `report.view.<projection>` One bounded projection with `consistency`, `cohort`, `as_of` fields" |
| `features/feature-37-tenant-isolation.md` | 689 | Out of scope: "Report content definitions for academic, attendance and finance reports (their own features)." — so the definition lives with the attendance owner (`record-boundaries/attendance-projections/`), not in `reports/`. |
| `features/feature-31-record-boundaries.md` | 107 | FR-013: "Attendance views and reports MUST use an explicit numerator, denominator, exclusions, period, timezone and policy version; ... UNMARKED never counts as absence." |
| `features/feature-63-lms-analytics-recognition.md` | 462 | "staff reports use raw, labelled counts under `BP-REPORT-VIEW-001` only." |
| `docs/product/owner-decisions/LB-07-SCHOOL-POLICY.md` | 30-31 | "Which statuses count as attended in reports." (Status: OPEN) |

`grep -rn "BP-REPORT-VIEW-001" docs/product/owner-decisions` returned nothing:
no owner decision names the operation. OWNER-UX-001 (cited by the profile
row) is OPEN on screens/devices, the same status under which the other list A
rows were proven; it does not decide report content.

No release-authority code, catalogue or ADR was changed: the route, its
`BP-REPORT-VIEW-001` grant check and the role catalogue already admitted the
operation for `school_administrator`.

## What was built

- `backend/src/record-boundaries/attendance-projections/attendance-daily-report.projection.ts`:
  the `attendance-daily` definition (capability `report.view.attendance-daily`,
  no resource authority because rows carry counts only). One row per
  attendance session in the granted schools, keyset by session id, bounded by
  the page (at most 100 + 1) and by 20,000 marks (typed
  `ErrorCode.ATTENDANCE_PROJECTION_SIZE_EXCEEDED` refusal, never truncation). Every
  read carries `tenant_id`, `organization_id IN (granted schools)` and the
  as-of bound (`opened_at`, `committed_at`, `corrected_at <= as_of`). Row
  detail: session date, tenant timezone, cohort id, configured session,
  `register` COMMITTED/NOT_COMMITTED, present/absent/excused/other_status/
  unmarked, counted_marks, corrected_marks, policy_version_id,
  policy_changed, `unmarked_treatment: EXCLUDED_NOT_ABSENT`,
  `attended_rate: NOT_COMPUTED` with the LB-07 reason, `decision_use: NONE`.
  The latest appended correction supersedes the commit mark. No learner id
  leaves the function.
- `backend/src/reports/report-projection.definitions.ts` and
  `report-projection.module.ts`: the reports module registers the built-in
  definitions on init (idempotent).
- `supabase/migrations/20261128200000_report_projection_attendance_daily_version.sql`:
  inserts version `1` / rule `attendance-daily-r1` into the existing
  PLATFORM_CATALOGUE `report_projection_versions` (RLS already enabled, no
  client grant); no table, policy or grant changes, so gate [73]
  declarations are unchanged (`--check` passes).
- `apps/portal/e2e/list-a-report-view.ts`: the NOT_PROVEN title is replaced by
  a real journey (below). The inventory row is NOT marked PROVEN.

Contract: the response DTO (`TenantIsolationReportResponseDto`) and route are
unchanged, so `backend/openapi.json` and the generated clients need no
regeneration. The portal screen (`ReportProjectionView.tsx`) already renders
`NETWORK_PAGE` rows; no portal source changed. `LINKED_REPORT_PROJECTIONS` in
`apps/portal/src/lib/api/tenant-isolation-reports.ts` is still empty: the
admin reaches the projection by its route, and `/principal/reports` is not an
admin route (journey matrix row 43), so linking it is a portal decision left
open.

## Tests

- `backend/src/reports/BP-REPORT-VIEW-001.attendance-daily.spec.ts` (7): the
  module registers attendance-daily so a granted administrator gets a LIVE
  page instead of 404; counts use current marks, UNMARKED is never absence,
  no rate, no learner id; another tenant sees none of this tenant's sessions;
  a sibling school's sessions never reach a principal granted school A only
  (every source read carries `tenant_id` and `organization_id IN [A]`); no
  capability, or a grant without BP-REPORT-VIEW-001 through the real
  controller, gets the neutral 404; no version row gets 404; as-of excludes a
  later session and a capped page carries a bound cursor.
- `backend/src/record-boundaries/attendance-projections/attendance-daily-report.projection.cov.spec.ts`
  (6): no school reads nothing; the session read's predicates; no commit
  reads no marks; the size bound refuses; other statuses and policy change.
  The new definition file is at 100% statements/branches/functions/lines.
- `supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs`
  (3, whole-chain PGlite replay): version 1 in force; catalogue keeps RLS and
  no anon/authenticated grant; duplicate and malformed names refused.

Mutation proofs (both run, both restored):
1. Remove `registerBuiltInReportProjections()` from the module init: 5 of 7
   row-43 tests fail.
2. Remove `organization_id: { in: query.organizationIds }` from the source
   scope: the sibling-school test (and the as-of/paging test) fail.

## Checks run here

`npx jest src/reports src/record-boundaries/attendance-projections src/common/validation src/common/security-content --maxWorkers=3`: 59 suites, 864 tests passed.
`node scripts/check-tenancy-invariants.mjs`, `check-endpoint-dto-binding.mjs`,
`node --test scripts/operation-catalogue.test.mjs` (23 pass, 0 fail),
`check-migration-rls.mjs`, `check-migration-review.mjs`,
`add-migration-review-declarations.mjs --check`, the portal vacuous-test and
backend assertion-free ratchets, and the semgrep invariants ratchet all
passed. Backend eslint and prettier on the changed backend files are clean;
`npx tsc --noEmit -p tsconfig.e2e.json` (portal) passed.

Not clean, not caused by this change:
- `npx tsc --noEmit -p tsconfig.build.json` (backend) reports 19 errors, all
  `restricted_at` on `clinic_visits` in clinic/gdpr/health/sync files: this
  clone's generated Prisma client predates that column (the generated
  `index.d.ts` has 0 occurrences of `restricted_at`; `schema.prisma` has it).
  None is in a file this change touches. I did not run `prisma generate`
  because its output under `node_modules/.pnpm` may be hard-linked into the
  shared pnpm store used by other jobs.
- `npx prettier --check apps/portal/e2e/list-a-report-view.ts` cannot load
  `prettier-plugin-tailwindcss` in this clone; portal eslint ignores `e2e/`.

## What the next staging run must show

Staging needs the new migration applied (CTO, at integration). In the
`list-a-attendance.spec.ts` run, after its attendance journeys, the test
"BP-REPORT-VIEW-001: the school administrator opens the daily attendance
report ..." must pass: `GET /api/v1/reports/attendance-daily` answers 200 with
version `1`, rule `attendance-daily-r1`, shape `NETWORK_PAGE`,
`complete_exact_cohort: false`, at least one row and at least one
`register: COMMITTED` row on page 1; the screen shows
"Version 1 (rules attendance-daily-r1)", the consistency chip, no denied
state, and exactly one `Report rows` table row per server row with that row's
school, register, present and absent values. Only after that recorded run may
the CTO mark row 43 PROVEN.

## Open questions

1. LB-07 (school): which statuses count as attended in reports? Answer A
   (named statuses) would require a policy-bound rate field with its basis and
   a rule_version 2 row; answer "none / counts only" keeps rule r1 as is.
2. Page-1 risk: rows are ordered by session id; if staging accumulates more
   than 25 sessions and none on page 1 is committed, the "some COMMITTED"
   assertion fails. Acceptable today because every journey session is
   committed; revisit if staging keeps uncommitted sessions.
3. Portal: should `/principal/reports` (not an admin route today) list
   `attendance-daily` through `LINKED_REPORT_PROJECTIONS`?
4. One commit was made, per the worker rule "ONE commit", although the task
   text asks for one commit per behaviour.
