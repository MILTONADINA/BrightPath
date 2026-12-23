REPAIR real-tests-p3: 1 blocker fixed, 2 should-fix fixed, 4 left (notes 4,5,6 need product/test-design calls; note 7 fixed); decisions needed: merged-batch floor re-derivation for gate [11] (see Decisions)

DELIVER: feature/b80-cloud7-repair-real-tests-p3-20261218 (base fb9deb90e = tip of feature/b80-cloud6-real-tests-p3-20261218). Head SHA: see `git log -1` on the branch (this file is in that commit).

## What changed
- Finding 2 (should-fix, order-dependent): advanced-analytics.service.spec.ts getStudentEngagement / getClassPerformanceComparison tenant-scoping tests now set their own one-shot answers (profile with tenant, 1 student / 1 section, counts, aggregate, raw rows) and `expectEveryQueryScopedToTenant` requires a minimum number of NON-profile tenant-carrying calls (4 and 2), plus asserts `students.findMany` / `class_sections.findMany` where.tenant_id.
- Finding 3 (should-fix, 28 swallows left): all 28 `catch (_) {}` / `catch { /* guard */ }` blocks in the branch's changed specs are gone (per-file detector 476 -> 0 over 71 files). 12 tests were unwrapped and pass as real tests; 1 re-targeted (stats fetchEngagementMetrics: a non-Error rejection is rethrown, the duplicate merged into it); 16 deleted because, unwrapped, they cannot run: they call methods that no longer exist (identifyAtRiskStudents, getInstitutionKPIs, getSchoolOverview x3, generateFromAI, generatePdf, getAttendanceRateForDashboard, getStudentTimetable, getStudentTeachers, getPreferences, checkTransactionStatus) or a stale testConnection signature (integrations x4: BadRequest 'No credentials' before any assertion; testStripe is still covered at integrations-test.service.spec.ts:265). Their only assertions were swallowed: none ever executed.
- Note 7: empty `describe('AuditModule', () => {})` removed; same class swept: empty `describe('M-Pesa settings')` in settings.controller.spec.ts removed.
- Finding 1 (blocker, gate [11]): cause = hard-coded MIN_BLOCKS=2300 not re-derived. Per the documented procedure: 0 files gained a block, selftest PASS; MIN_BLOCKS 2300 -> 1875 (just under live 1908, provenance comment), baseline TIGHTENED 2384 -> 1908 via shrink-only `--update`.

## Commands (last lines)
- `npx jest src/analytics src/activities src/export src/financial/financial.service.spec.ts src/integrations src/parents src/audit/audit.module.spec.ts src/settings` -> `Tests: 4020 passed, 4020 total`
- each finding-2 test alone with `-t` -> `Tests: 65 skipped, 1 passed, 66 total`
- `sh scripts/assertion-free-spec-ratchet.sh` -> `PASS` (`1908 (baseline 1908)`, exit 0); `--selftest` exit 0
- gate [34b] invocation -> `PASS (improved — tighten with: ...)` (`backend vacuous tests: 24 (baseline 26)`), exit 0
- `bash -n scripts/ci-local-gates.sh` exit 0; `node scripts/check-spec-traceability.mjs` exit 0; prettier --check on edited specs clean

## Mutation proofs (each with -t, alone; restored by cp, git status clean)
- advanced-engagement.service.ts:79 drop students.findMany tenant_id -> `1 failed, 65 skipped` (verdict: survived alone)
- advanced-engagement.service.ts attendanceWhere drop tenant_id -> `1 failed`; `if (user) return emptyResult` early return -> `1 failed`
- advanced-class-comparison.service.ts:67 drop class_sections tenant_id -> `1 failed, 65 skipped`
- stats-metrics.service.ts fetchEngagementMetrics `throw error` -> `return []` -> `3 failed` (new test among them)
- activities-house-points.service.ts:169 `?? 0` -> `?? 7`: unwrapped facade spec `2 failed, 44 passed`; reviewed-branch spec `1 failed` (the unwrapped test now kills it too)
- MIN_BLOCKS=1909 -> FAIL exit 1; planted swallow -> `INCREASED (1908 -> 1909)`; restored -> PASS

## Left (notes)
- 4 expectEveryQueryScopedToTenant in boarding/integrations/insights specs matches "tenant-1" anywhere (nested filter hides a dropped top-level tenant_id, boarding-stats.service.ts:50) — needs a per-call where.tenant_id rewrite.
- 5 ~13 tests assert an incidental TypeError from no-arg calls; 6 settings empty-tenantId tests pin query-with-'' (product decision: refuse vs match nothing).

## Could not run here
Canonical Docker backend verification (no Docker daemon); full ci-local-gates.sh; full backend coverage run (16 dead tests removed: they threw TypeError/BadRequest before reaching product lines beyond the method entry, so coverage impact should be nil, NOT_PROVEN without the run).

## Decisions needed from the CTO
- Gate [11] floor/baseline re-derived per branch (p1/p2/p3 edit the same two lines); re-derive once on the merged batch (verdict: 1198) with the same proof. Approve.

## LESSONS
- tests pass only because an earlier test leaves mock implementations behind | one-shot answers + min non-exempt call count | jest clearAllMocks keeps implementations (spec afterEach) | -t isolation run of each scoping test | mutants above
- "resolve the last swallow" claim false | unwrapped/re-targeted/deleted all 28 | per-file count never checked against the commit claim | per-file detector diff (0 files increased, 476 -> 0) | ratchet mutation above
