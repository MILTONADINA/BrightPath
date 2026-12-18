VERDICT: FIX — the six rebuilt fixes are correct, scoped and enable nothing in the release profile, but one changed write line (term update end_date) is proven by no test: my mutation of it survives the whole academic suite.

Branch: feature/b80-cloud8-draft-prs-899-900-902-903-895-892-20261218 @ 9d9cc8934; BASE 3cb2ce2e9d (ancestor: yes); 6 commits, 22 files, +851/-37.
Verifier: independent cloud worker, 2026-12-18. No product, test, gate or spec file changed by this verdict.

## Findings
1. backend/src/academic/academic-term-write.helper.ts:109 (updateTermSafely end_date -> academicCalendarDate) — should-fix (test gap).
   Mutation `end_date: input.end_date as string,` -> `jest src/academic`: `Tests: 1815 passed, 1815 total` (survives).
   The Prisma-oracle case (academic-calendar-prisma-validation.spec.ts:124) sends only start_date; add end_date to that
   update payload and assert it equals the UTC-midnight Date. The code itself is correct.
2. Date fix vs schema — correct. terms.start_date/end_date and academic_years.start_date/end_date are `DateTime @db.Date`
   (backend/prisma/schema.prisma, the right models). Base wrote a date-only string, which the real Prisma client refuses
   ("Expected ISO-8601 DateTime"); the branch writes the UTC-midnight Date. The two deleted `toMatch(/^\d{4}-..$/)`
   expects in academic-calendar-dates.spec.ts were re-targeted to `toEqual(new Date(...T00:00:00.000Z))`, not dropped.
3. asj-maintenance.service.ts:82-93 (#902) — sound. The asset read and requireActivatedClass both use scopeWhere(scope)
   = tenant_id + organization_id (school); the operation is gated by the capability `maintenance.workorder.issue` via
   resolveJourneyScope (not a role label); a missing asset or class row fails closed (404 / ASSET_CLASS_INPUTS_MISSING).
   Note: the activation read is outside the write transaction (a concurrent deactivation can race); acceptable, not blocking.
4. boarding-stats.service.ts:58 and boarding-dormitory-dashboard.helper.ts:68,73 (#900) — sound. 'departed' is the status
   written by boarding-exeat-departure.helper.ts:142 and required by the return helper; scoping (tenant + boardingStudentWhere
   / leaveForPlaced) is unchanged from BASE.
5. asj-disposal.dto.ts:45 @IsDefined on review (#899) — sound; missing review now 400 at validation, no swagger change.
6. build_blueprint_task_catalog.py --selftest (#895) — sound. Drift decision is shared by --check and --selftest
   (catalogue_is_stale); 10 hostile cases + clean case; no network/subprocess calls (grep). It runs first, before --check,
   in the gate-[41] block; gate [86] accepts it. Note: the script name is not cited in any clause's Enforced by; it sits in a
   block already cited, and traceability passes.
7. Boarding anchors (#903) — the 5 repointed D4 anchors match test names in BoardingCustodyRows.test.tsx exactly; 5/5 pass.
   Note (pre-existing at BASE): the WELFARE D4 anchor still names apps/portal/src/pages/boarding/BoardingDashboard.test.tsx,
   which does not exist. `python3 features/check_specs.py .` exits 1 with the same 4 errors at BASE and branch (no new error).
8. Release profile: no file under docs/product/release-profiles, release-catalogue or operation-catalogue changed; nothing enabled.
9. Hygiene: no suppression added (grep of + lines); no baseline/floor touched; node_test_floor count unchanged; no new
   clause or gate id, so no collision with other b80 branches. Note (pre-existing): 'blueprint reconciliation mutation proofs'
   floor is 23 but the file collects 24 tests. Service files under cap (180/165/81 lines).

## Commands (last lines)
- backend jest, 27 changed/naming suites: `Tests: 572 passed, 572 total` (exit 0)
- portal vitest BoardingCustodyRows.test.tsx: `Tests 5 passed (5)` (exit 0)
- python3 scripts/masterpiece/build_blueprint_task_catalog.py --selftest: `SELFTEST PASS 10 hostile cases classified` (exit 0)
- ... --root . --check: `Blueprint reconciliation task catalogue is current` (exit 0)
- pytest test_build_blueprint_task_catalog.py: `1 passed`; test_blueprint_reconciliation.py: `24 passed, 10 subtests passed`
- bash -n scripts/ci-local-gates.sh: exit 0
- node scripts/check-spec-traceability.mjs: `PASS` (exit 0; 526 clauses, 108 gates, 0 UNENFORCED)
- node scripts/check-gate-mutation-proofs.mjs: `PASS: INV-VERIFY-001 — 107 gates, 187 checker invocations, 82 mutation proofs ...` (exit 0)
- NODE_OPTIONS=--max-old-space-size=11000 tsc --noEmit -p tsconfig.json (backend): exit 0, no output
- node scripts/check-openapi-freshness.mjs: `PASS: backend/openapi.json exactly matches a fresh deterministic export` (exit 0)
- node scripts/check-openapi-breaking.mjs: `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`

## Mutation proofs (mutated -> restored by cp from saved copy; git status clean after each)
- M1 dashboard openLeave 'departed'->'approved': boarding-dashboard.spec 1 failed -> 5 passed
- M2 stats onExeat 'departed'->'approved': boarding-stats.service.spec 1 failed -> 3 passed
- M3 skip requireActivatedClass: asj-maintenance-activation.spec 3 failed -> 4 passed
- M9 asset read drops organization_id: 1 failed -> 4 passed; M10 activation read drops organization_id: 1 failed -> 4 passed
- M4 remove @IsDefined: asj-disposal.dto.spec 1 failed -> 3 passed
- M5 year create start_date raw string: prisma-validation spec 1 failed -> 4 passed
- M7 term create start_date raw string: src/academic 2 failed -> 1815 passed
- M8 year update start_date raw string: src/academic/academic 1 failed -> 258 passed
- M6 term update end_date raw string: SURVIVES (finding 1)
- catalogue_is_stale without is_symlink: SELFTEST FAIL symlinked-current-bytes (exit 1); always-stale: SELFTEST FAIL clean (exit 1); restored PASS
- portal isOverdueNotArrived ignoring sign_in_time: vitest 1 failed -> 5 passed

## Collisions
None: the range adds no clause id and no gate number.

## Could not run here
- canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; coverage floors.
- tsc at the RULES heap (6656 MB) OOMs on this backend (FATAL heap limit, exit 134); passed only at 11000 MB.

## LESSONS
- backend `npm ci --workspaces=false --include-workspace-root=false` fails at BASE: "Missing: chokidar@4.0.3 from lock file"
  | installed via root `pnpm install --frozen-lockfile` | backend/package-lock.json not kept in sync with backend/package.json
  | needs a lockfile-sync check (`npm ci --dry-run` in backend) in ci-local-gates | not added (verifier makes no gate change).
- RULES backend typecheck heap 6656 MB is now too small (OOM at ~6.5 GB) | used 11000 MB | RULES.md typecheck line
  | CTO decision: raise the documented heap or split the project | not proven both ways here.
