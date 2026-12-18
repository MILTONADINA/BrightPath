VERDICT: FIX — the test rewrites are real (47 of 48 mutants killed, no real assertion lost, no product code touched), but the branch turns ci-local-gates gate [11] red and one rewritten test's title over-claims school scoping.

Branch feature/b80-cloud6-real-tests-p2-20261218 @ 7ca735603, BASE 3cb2ce2e9d (ancestor: yes), 16 commits, 49 *.spec.ts files (one new: attendance-teacher-dashboard.edges.spec.ts), +1695/-2517. Verifier: independent cloud worker, 2026-12-18.

## Findings
1. scripts/assertion-free-spec-ratchet.sh:84 — blocker. Gate [11] exits 1: `FAIL: detector found only 2123 assertion-free blocks (floor 2300); the pattern may be blind` (BASE: 2384 / `PASS`). The 261-block drop is legitimate, but MIN_BLOCKS must follow it down with proof and backend/.assertion-free-spec-baseline be tightened; the branch does neither. p1+p2+p3+p5 merged (disjoint files) measure 1198, so re-derive floor and baseline once on the merged batch. CTO decision.
2. backend/src/library/library-return-fr-020.spec.ts:146 — should-fix (title over-claim). 'a borrowing outside the caller tenant/school scope is one 404' checks only `id` and `tenant_id` in the findFirst where; visibility comes from the test's own `borrowingVisible` flag. Removing `...libraryBorrowingOrganizationWhere(scope)` at library-return.helper.ts:41 survives it (`Tests: 5 skipped, 1 passed, 6 total`). The school predicate is still proven elsewhere (`npx jest src/library` with the mutant → `Tests: 2 failed, 810 passed`, killed by 'library school isolation (INV-TENANCY-002) › scopes complete borrowing reads…'). Assert the organization predicate or rename to "tenant scope".
3. backend/src/owner/owner.controller.spec.ts:908-945 — note. A pre-existing swallowed sweep (`catch { calledAny++ }` with an always-true `expect(calledAny).toBeGreaterThan(0)`) remains in a changed file, contradicting commit 8e1011147's "last assertion-free blocks". Changed files go 264 → 3 catch blocks; these are the 3.
4. Nine empty `describe('…', () => {})` shells left behind — note (attendance.service.spec ×1, messages.service.spec ×2, sms.processor.spec ×2, timetable.service.spec ×4). `git diff 3cb2ce2e9d..HEAD | grep -cE "^\+.*describe\(.*\(\) => \{\}\);"` → 9.
5. Tests only unwrapped from try/catch still assert just `expect(result).toBeDefined()` — note (weak, not weakened: before, their expects were swallowed). E.g. attendance.service.spec findAllRecords 'calls without startDate or endDate', getTrends; owner.service.spec getNetworkStats/getDashboardMetrics; timetable.service.spec 'should add periodNumber to OR conditions'. toBeDefined() in changed files 88 → 32.
6. Product gaps named only in spec comments — note (need a register entry, not a test change): attendance-stats.controller.ts:60 passes `req.user.sub` without requireActorId (service org-scope helper still fails closed); owner services called with no tenant send `tenant_id: undefined` (controllers guard with requireTenantId, owner-schools.controller.ts:47,54).
7. attendance-mark-authorization.helper.ts:166 — note. Guard removal fails 1 of 3 shapes; the other two are refused downstream by createAttendanceMarkAuthorization, so the refusal property holds.

## Product code, deletions, weakening
- `git diff --name-only 3cb2ce2e9d..FETCH_HEAD | grep -v '\.spec\.ts$'` → (empty). No product code changed; no product defect named. No file deleted.
- Added `.skip/.only/.todo/xit/xdescribe/eslint-disable/ts-ignore/ts-expect-error` → 0; `as unknown as` 7→7; `as any` 629→367 (added lines are re-indented moves).
- 286 removed/renamed test names, 275 new: 46 vacuous existence, 240 assertion-free/swallowed (replaced by fail-closed it.each 403/401 + "service not called" tables and real filter/value tests), 0 real assertions lost. The 8 strong-looking removed expects were all inside swallowing catches and are re-homed (email.processor.spec it.each 'records %s'; supabase.service.spec first/last tests; checkSlotConflicts at timetable-entries.controller.spec.ts:117; attendance-bulk.service.spec.ts:327/414/446). getSchoolStats total=0 `toBe(0)` was wrong (product returns null) → now `toBeNull()` + NO_DENOMINATOR. No assertion weakened.

## Commands (last lines)
- `npx jest <49 changed specs>` (branch) → `Tests: 1241 passed, 1241 total` (49/49 suites)
- 48 pre-existing files with BASE content in place, restored → `Tests: 1252 passed, 1252 total`
- `sh scripts/assertion-free-spec-ratchet.sh` → `FAIL: detector found only 2123 assertion-free blocks (floor 2300); the pattern may be blind` (exit 1)
- backend vacuous ratchet (gate [34b] invocation) → `backend vacuous tests: 26 (baseline 26) ... PASS`
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS` (no scripts/docs/baseline files changed)
- backend tsc: not applicable — tsconfig.json excludes `**/*.spec.ts` and no non-spec file changed.
- full backend jest with coverage (`npx jest --coverage --maxWorkers=3`, unit config) → `Statements 99.03% / Branches 87.96% / Functions 99.5% / Lines 99.39%` (gate 99/99/99/81 holds); `Test Suites: 1 failed, 6956 passed, 6957 total` / `Tests: 1 failed, 74438 passed, 74439 total`. The one failure is src/common/SEC-F18.run-anchored-pattern.spec.ts:84 (wall-clock `< 250` ms budget), untouched by the branch and failing identically at BASE on this host (`Received: 1290.6`): pre-existing host-speed flake.

## Mutation proofs (48; product file saved, mutated, targeted `-t` run, restored by cp, `git status` clean). FAIL = good.
- hod.controller.ts:100 requireTenantId, :138 requireActorId; hod-delegations.controller.ts:73-74 both guards → FAIL ×3
- attendance.controller.ts:125, :142, :65(actor); attendance-write.controller.ts:75 → FAIL ×4; attendance-mark-authorization.helper.ts:166 → FAIL (1/3, finding 7)
- organization-scope.helper.ts:67 drop !actorUserId → FAIL
- owner-dashboard.service.ts:144, :84, :109 drop tenant_id; owner-schools.service.ts:64 drop tenant_id; owner-context.service.ts:40 if(false); :84 tenant_id undefined → FAIL ×6
- analytics-finance-scope.helper.ts:39 drop isZero; owner-aggregated-report.service.ts:178 toFixed(0) → FAIL ×2
- messages.controller.ts:75, :100; messages-conversations.controller.ts:68 requireTenantId → FAIL ×3; messages-conversations.service.ts:33 default 50→20 → FAIL
- email.processor.ts:112 drop text arm / swap order → FAIL ×2
- supabase.service.ts:31 anon key first, :45 persistSession true, :35 if(false) → FAIL ×3
- timetable.controller.ts:93, :94; timetable-entries.controller.ts:102; timetable-entries-crud.controller.ts:64, :68 → FAIL ×5
- library.controller.ts:133; library-fines.controller.ts:40 → FAIL ×2
- library-return.helper.ts:40 drop tenant_id, :50 if(false), :45 if(false) → FAIL ×3; :41 drop school-scope spread → SURVIVED (finding 2)
- timetable-schedules.service.ts:107 never push teacher, :88 drop tenant_id, :108 >0→>=0 → FAIL ×3
- attendance-teacher-scope.helper.ts:63 drop callerUserId truthiness / ===→!== → FAIL ×2; attendance-teacher-stats.helper.ts:93 drop zero-denominator guard, :85 drop ?? 0 → FAIL ×2
- attendance-stats.service.ts:59 drop lte, :58 gte→gt; attendance-record-read.helper.ts:49 lte→lt; attendance-projection-labels.helper.ts:94 drop reason → FAIL ×4

## Collisions
No clause id, gate number, floor or baseline is added or changed; nothing to collide. The four sibling branches touch disjoint files (merge of p1+p2+p3+p5 is conflict-free).

## Could not run here
Canonical Docker backend verification (no Docker daemon here); the full ci-local-gates.sh (only the gates a spec-only diff can move were run: [11], [34b], bash -n, traceability); `npm ci` at BASE fails (`Missing: chokidar@4.0.3 from lock file`), so deps came from `pnpm install --frozen-lockfile`. This verdict is the single deliverable file (V forbids any other change, so no separate cloud-reports file).
