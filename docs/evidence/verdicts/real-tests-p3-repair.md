VERDICT: ACCEPT — every finding in the earlier real-tests-p3 verdict that the repair says it fixed is fixed. Both tenant-scoping tests now fail alone under 5 of 5 mutants. The repair adds no forbidden cast or suppression, and the only tests it deletes call methods that no longer exist and whose assertions were swallowed. One merge-time action remains: re-derive the gate [11] floor and baseline once on the merged batch (finding 3).

Branch feature/b80-cloud7-repair-real-tests-p3-20261218 @ 24123aa24. BASE = merge-base with origin/dev = 3cb2ce2e9d (ancestor: yes). The range holds 39 reviewed p3 commits + 1 repair commit, 74 files. Earlier verdict: docs/evidence/verdicts/real-tests-p3.md @ feature/b80-cloud3-verdict-real-tests-p3-20261217. I did not trust the repair report; every claim below was checked independently. Verifier: independent cloud worker, 2026-12-18 10:14-10:25 UTC.

## Old findings: repair status
1. Blocker, gate [11] red: REPAIRED. `sh scripts/assertion-free-spec-ratchet.sh` → `assertion-free spec blocks: 1908 (baseline 1908)` / `PASS` (exit 0). The baseline went from 2384 to 1908, a tightening. MIN_BLOCKS went from 2300 to 1875, which is the detector-blindness floor following the real count down with a provenance comment, as the earlier verdict required. `--selftest` → `PASS: assertion-free baseline parser (3 mutation shapes)`.
2. Should-fix, order-dependent tenant tests: REPAIRED. In advanced-analytics.service.spec.ts:1182 and :1212 each test now supplies its own one-shot answers. `expectEveryQueryScopedToTenant` (:1162) now requires at least `minScopedCalls` non-profile calls (4 and 2), and each test asserts `where.tenant_id` on the primary query. Each run alone with `-t` → `Tests: 60 skipped, 1 passed, 61 total` (exit 0). Mutants are listed below; all 5 are killed when the test runs alone.
3. Should-fix, 28 swallowed blocks left: REPAIRED for every file this commit touched. Per file, `catch (_)|catch {` counts went from 2/8/1/4/1/2/4/6 to 0 in activities-sports-facade, advanced-analytics, insights, stats, export, financial.service, integrations.service and parents.service. 18 `it()` blocks were removed and 1 was added. Of the deleted blocks, 16 call methods that `grep -rlE "\b<m>\s*\(" backend/src --exclude='*.spec.ts'` shows exist nowhere: identifyAtRiskStudents, getInstitutionKPIs, getSchoolOverview, generateFromAI, generatePdf, getAttendanceRateForDashboard, getStudentTimetable, getStudentTeachers and checkTransactionStatus all give 0. getPreferences exists only in the notifications and security services, not in ParentsService. The integrations testConnection deletions are backed by Stripe coverage at integrations-test.service.spec.ts:265-276. Every deleted assertion sat inside a swallowing catch, so none had ever run. Nothing real was lost.
4–6. Notes: still open, as the repair report says. The other `expectEveryQueryScopedToTenant` copies still match "tenant-1" anywhere; the TypeError tests and the empty-tenantId settings tests are unchanged. These need a test-design or product decision, not a merge block.
7. Note, empty describe: REPAIRED. audit.module.spec.ts was cleaned up and the same class swept: settings.controller.spec.ts lost its empty `describe('M-Pesa settings')`.

## New findings (repair commit)
1. backend/src/parents/parents.service.spec.ts, in the old getPreferences test — note. The dead `getPreferences('u1')` call was re-targeted to `getParentLinkedStudents('g1')` with only `expect(result).toBeDefined()`. That assertion is weak and close to vacuous, but it now actually runs. The same goes for the other ~12 unwrapped `toBeDefined()` tests, e.g. financial.service.spec.ts:2747 `getFeeStats`. This strengthens nothing beyond executing the call; it weakens nothing either.
2. advanced-analytics.service.spec.ts:1195 and :1221 — note. `Object.assign(mockPrismaService, { attendance_entries / class_sections: ... })` replaces delegates on the shared mock object, so the replacement can leak forward into later tests. The full file passes in declared order (`Tests: 583 passed` over the 10 repaired specs). Random-order runs were not tested.
3. scripts/assertion-free-spec-ratchet.sh:84 and backend/.assertion-free-spec-baseline:1 — should-fix at merge time, not on this branch. The p1, p2 and p5 repair branches edit the same two lines: MIN_BLOCKS 2075, 2100, 2150 and baselines 2100, 2123, 2191 (from `git ls-remote` plus `git show FETCH_HEAD:<file>`). Merging them conflicts textually, and no single branch's value is right for the merged batch. Re-derive once on the merged result with the same proof (selftest, floor+1 → FAIL, planted swallow → INCREASED). The branch itself flags this as a CTO decision.

## Forbidden-construct / deletion / weakening scan (repair commit 24123aa24)
- Added lines: `git diff 24123aa24^ 24123aa24 -- '*.spec.ts' | grep '^+' | grep -E 'as any|as unknown as|eslint-disable|ts-ignore|ts-expect-error|\.skip|\.only|\.todo|xit\(|xdescribe|\|\| true'` → no matches. (The `as unknown[][]` in the helper at :1168 is a type assertion to an array type, not `as unknown as`.)
- No product (non-spec) file changed in the repair. The files that did change are 10 specs, the ratchet script, the baseline and the cloud report.
- expect() counts per file went down by 0–6, exactly matching the swallowed `expect`s in the deleted dead-method blocks. No toEqual, toHaveBeenCalledWith or rejects assertion was removed from a live test.
- Baseline tightened. The only floor lowered is MIN_BLOCKS, which is a blindness floor and was justified above.

## Commands (last lines)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` → `Done in 45.8s` (exit 0)
- `npx jest <10 specs changed by the repair commit>` → `Tests: 583 passed, 583 total` (10/10 suites)
- `npx jest <all 71 spec files changed in BASE..branch> --maxWorkers=3` → `Tests: 2412 passed, 2412 total` (71/71). The reviewed p3 tip had 2429; 18 removed and 1 added gives −17, which matches.
- `sh scripts/assertion-free-spec-ratchet.sh` → `PASS` (exit 0); `--selftest` → `PASS: ... (3 mutation shapes)`
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS` (exit 0)
- Backend tsc: not applicable. tsconfig excludes specs and no non-spec TypeScript changed.

## My mutation proofs (saved with cp, mutated, run alone with -t, restored with cp, `git status --short` empty). FAIL = killed.
- advanced-engagement.service.ts:79 drop students.findMany tenant_id → `1 failed, 60 skipped` (the earlier verdict found this mutant SURVIVED in isolation; it is now killed)
- advanced-engagement.service.ts:112 drop attendanceWhere tenant_id → `1 failed, 60 skipped`
- advanced-engagement.service.ts:132 drop grades.aggregate tenant_id → `1 failed, 60 skipped`
- advanced-class-comparison.service.ts:67 drop class_sections tenant_id → `1 failed, 60 skipped`
- advanced-class-comparison.service.ts:113 raw SQL `WHERE g.tenant_id = ${tenantId}::uuid` → `WHERE true` → `1 failed, 60 skipped`
- stats-metrics.service.ts:130 fetchEngagementMetrics `throw error` → `return []` → new test 'rethrows a non-Error rejection' `1 failed, 116 skipped`
- ratchet MIN_BLOCKS=1909 → `FAIL: detector found only 1908 assertion-free blocks (floor 1909)` (exit 1). Planted `try{}catch (_) {}` in audit.module.spec.ts → `FAIL: assertion-free spec blocks INCREASED (1908 -> 1909).` (exit 1). Restored → `PASS`.

## Collisions
No clause id or gate number was added. Gate [11] floor and baseline values collide textually with the p1, p2 and p5 repair branches (new finding 3).

## Not checked / could not run
- Canonical Docker backend verification (no Docker daemon here).
- Full backend coverage run. The repair deletes 16 dead-method tests that the earlier run counted, so the 99/99/99/81 gate should be unaffected, but this is not proven here.
- Full ci-local-gates.sh.
- Random-order or isolated runs of the ~12 unwrapped `toBeDefined()` tests.
- The 39 earlier p3 commits, beyond re-running their 71 specs; those were covered by the earlier verdict.
