VERDICT: FIX — sound direction (37 of 40 mutants killed, no real assertion lost, no product code touched), but two rewritten tenant-scoping tests prove nothing when run alone, 28 swallowed blocks remain despite "resolve the last" commits, and the branch turns ci-local-gates gate [11] red.

Branch feature/b80-cloud6-real-tests-p3-20261218 @ fb9deb90e, BASE 3cb2ce2e9d (ancestor: yes), 39 commits, 71 *.spec.ts files, +2461/-3558. Verifier: independent cloud worker, 2026-12-18.

## Findings
1. scripts/assertion-free-spec-ratchet.sh:84 — blocker. Gate [11] exits 1: `FAIL: detector found only 1936 assertion-free blocks (floor 2300); the pattern may be blind` (BASE: 2384 / `PASS`). The 448-block drop is legitimate, but MIN_BLOCKS must follow it down with proof and backend/.assertion-free-spec-baseline be tightened; the branch does neither. p1+p2+p3+p5 merged (disjoint files) measure 1198, so re-derive floor and baseline once on the merged batch. CTO decision.
2. backend/src/analytics/advanced-analytics.service.spec.ts:1176 (getStudentEngagement) and :1182 (getClassPerformanceComparison) — should-fix (order-dependent, vacuous in isolation). `expectEveryQueryScopedToTenant` (spec:1165-1173) only requires `calls.length > 0` and exempts the caller's own profile lookup; run alone with `-t`, that lookup is the only Prisma call (`CALLS [[{"where":{"id":"user-1"},"select":{"tenant_id":true}}]]`), `profiles.findUnique` returns undefined and the method returns early. Mutant: drop `tenant_id` from `students.findMany` at advanced-engagement.service.ts:77-79 → survives with `-t` (`1 passed`), killed only in a full-file run (`1 failed, 65 passed`) because earlier tests leave mock implementations behind. Give these tests self-contained mocks (as stats/settings specs do with `withNeutralPrismaAnswers`) and require ≥1 non-profile call.
3. Changed spec files — should-fix (claim false, not a regression). Commits "resolve the last assertion-free blocks" leave 28 `catch (_) {}` blocks, most wrapping `expect(result).toBeDefined()`: export.service.spec.ts:434-448 (same pattern as three sibling blocks this branch deleted), advanced-analytics.service.spec.ts:1255,1280…, parents.service.spec.ts:1048-1093,1235,1257, financial.service.spec.ts:2747, stats.service.spec.ts:1943-2055, integrations.service.spec.ts:1073-1115, insights.service.spec.ts:864, activities-sports-facade.spec.ts:1000. Per-file `grep -c "catch (_)"` base→branch: 3→2, 12→8, 8→1, 26→4, 5→1, 31→2, 17→4, 14→6.
4. `expectEveryQueryScopedToTenant` (boarding, integrations, insights, advanced-analytics specs) — note. Checks only that `JSON.stringify(args)` contains `"tenant-1"` anywhere: dropping the top-level `tenant_id` at boarding-stats.service.ts:50 (pending exeat count) survives because the nested `students` filter still carries the tenant (`75 skipped, 1 passed`).
5. ~13 tests assert a generic TypeError from calling a service with no arguments (incidental crash, not a designed refusal) — note. E.g. financial.service.spec.ts:2624/2631/2646, enrollments.service.spec.ts:3423/3443, transport.service.spec.ts:1618.
6. settings.service.spec.ts '— empty tenantId' tests (~1041-1111) — note. They lock in that the service queries with `tenant_id: ''` instead of refusing (safe today: matches no rows, but fail-open shaped).
7. audit.module.spec.ts:15 — note. Empty `describe('AuditModule', () => {})` left behind (wiring check is in the next describe).

## Product code, deletions, weakening
- `git diff --name-only 3cb2ce2e9d..FETCH_HEAD | grep -v '\.spec\.ts$'` → (empty). No product code changed; no product defect named. No file deleted.
- No file's count of `as any`, `as unknown as`, eslint-disable, ts-ignore, `.skip/.only/.todo`, `xit` went up (added `as any` lines are re-indented moves).
- 141 removed tests (rewrites kept their titles): 72 vacuous existence ('should be defined', 'should have GET/POST/PATCH/DELETE methods', …), 69 assertion-free/swallowed deleted outright (22 stale M-Pesa/payment blocks in financial.service, 12 integrations testMpesa/testStripe fallbacks, …), 0 real assertions lost. Whitespace-normalised expect() comparison base→branch per file: only 72 `toBeDefined()` existence checks and 2 swallowed `expect(result).toBeDefined()` disappear; no toEqual/toHaveBeenCalledWith/exception-class assertion lost or weakened.

## Commands (last lines)
- `npx jest <71 changed specs>` (branch) → `Tests: 2429 passed, 2429 total` (71/71 suites)
- same 71 files with BASE content in place, restored by cp → `Tests: 2570 passed, 2570 total`
- `sh scripts/assertion-free-spec-ratchet.sh` → `FAIL: detector found only 1936 assertion-free blocks (floor 2300); the pattern may be blind` (exit 1)
- backend vacuous ratchet (gate [34b] invocation) → `backend vacuous tests: 24 (baseline 26) ... PASS (improved — tighten with ...)`
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS` (no scripts/docs/baseline files changed)
- backend tsc: not applicable — tsconfig.json excludes `**/*.spec.ts` and no non-spec file changed.
- full backend jest with coverage (`npx jest --coverage --maxWorkers=3`, unit config) → `Statements 99.03% / Branches 87.97% / Functions 99.5% / Lines 99.39%` (gate 99/99/99/81 holds); `Test Suites: 2 failed, 6954 passed, 6956 total` / `Tests: 1 failed, 74291 passed, 74292 total`. Failures are environmental: tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts (unchanged) lost its worker to a host OOM SIGKILL and passes alone (`Tests: 17 passed, 17 total`); src/common/SEC-F18.run-anchored-pattern.spec.ts:84 (wall-clock `< 250` ms budget, unchanged) fails identically at BASE on this host (`Received: 1290.6`).

## Mutation proofs (40; product file saved, mutated, targeted `-t` run, restored by cp, `git status` clean). FAIL = good.
- activities.controller.ts:57-61 drop tenant+actor guards (×2 shapes); activities-sports.controller.ts:84 → FAIL ×3
- boarding-operational-list.helper.ts:110 lte→gte, :109 drop gte; boarding-allocations.service.ts:41 drop tenant where, :46 drop 404; boarding-stats.service.ts:21 roomWhere w/o tenant → FAIL ×5; boarding-stats.service.ts:50 drop top-level tenant_id → SURVIVED (finding 4)
- enrollments-query.service.ts:32 drop tenant_id, :34 drop NotFound; enrollments.controller.ts:58 → FAIL ×3
- parents-children.service.ts:99 drop organization_id IN; parents-consents.service.ts:40 drop tenant_id, :49 granted_at always, :113 drop 404; parents-profile.service.ts:166 drop tenant_id → FAIL ×5
- finance-organization-scope.helper.ts:11 accept empty tenant; financial-payment-invoice-scope.helper.ts:75 ≤→<, :50 drop invoice tenant_id; financial-mpesa-callback-admission.helper.ts:34 fallback host; financial.controller.ts:65 → FAIL ×5
- settings-comms.service.ts:38 where {}; settings-ai.service.ts:168 drop where, :194 drop take:100 → FAIL ×3
- mpesa-canonical-settings.helper.ts:53 drop tenant_id, :58 legacy where {}; integrations.controller.ts:50 → FAIL ×3
- analytics.controller.ts:70, :86 drop empty-tenant return, :102 default 30→90; analytics-access-scope.helper.ts:31-36 drop 3 guards → FAIL ×4
- insights-tenant-data.helper.ts:19 drop attendance tenant; stats-dashboard.service.ts:93 drop tenant_id → FAIL ×2
- advanced-engagement.service.ts:79 drop tenant_id → SURVIVED with -t, FAIL in full file (finding 2)
- boarding-rooms.controller.ts:61; transport-routes.controller.ts:132-136 → FAIL ×2; dto/transport.dto.ts:652 drop @ValidateNested → FAIL; analytics.module.ts:99 unwire controller → FAIL
- parents.controller.ts:45-48 + parents-access-scope.helper.ts:60 drop guards → survived, equivalent (organization-scope.helper.ts:67 still throws Forbidden before Prisma)

## Collisions
No clause id, gate number, floor or baseline is added or changed; nothing to collide. The four sibling branches touch disjoint files (merge of p1+p2+p3+p5 is conflict-free).

## Could not run here
Canonical Docker backend verification (no Docker daemon here); the full ci-local-gates.sh (only the gates a spec-only diff can move were run: [11], [34b], bash -n, traceability); `npm ci` at BASE fails (`Missing: chokidar@4.0.3 from lock file`), so deps came from `pnpm install --frozen-lockfile`. This verdict is the single deliverable file (V forbids any other change, so no separate cloud-reports file).
