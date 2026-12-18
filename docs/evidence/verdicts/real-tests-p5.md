VERDICT: FIX — the test rewrites are real (45 mutants killed, no assertion lost, no product code touched), but the branch turns ci-local-gates gate [11] red by dropping the assertion-free count below the detector blindness floor without re-deriving it.

Branch feature/b80-cloud6-real-tests-p5-20261218 @ e048bac94, BASE 3cb2ce2e9d (ancestor: yes), 10 commits, 66 *.spec.ts files, +1210/-2285. Verifier: independent cloud worker, 2026-12-18.

## Findings
1. scripts/assertion-free-spec-ratchet.sh:84 — blocker. Gate [11] (`sh scripts/assertion-free-spec-ratchet.sh`) exits 1 on the branch: `FAIL: detector found only 2191 assertion-free blocks (floor 2300); the pattern may be blind` (BASE: `assertion-free spec blocks: 2384 (baseline 2384)` / `PASS`). The drop of 193 is legitimate test repair, but the script requires MIN_BLOCKS to follow the count down "only with proof" and backend/.assertion-free-spec-baseline to be tightened; the branch does neither. The four G6.4 branches (p1/p2/p3/p5) touch disjoint files; merged together the count is 1198 (`FAIL: detector found only 1198 ...`), so the floor and baseline should be re-derived ONCE on the merged batch (selftest still green: `PASS: assertion-free baseline parser (3 mutation shapes)`). CTO decision.
2. backend/src/files/files.controller.spec.ts:53 — note. A pre-existing vacuous 'should have upload and list methods defined' (`getOwnPropertyNames(controller).length > 1`) survives in a changed file; entitlements.module.spec.ts 'should be instantiable' likewise.
3. backend/src/assessments/assessments.controller.spec.ts ('create — falsy tenant/sub …') — note. sub='' and tenant_id='' cannot distinguish forwarding sub from tenant_id (mutant survives its -t run); the sibling test at spec:140 kills it.
4. lab/entitlements/files controller specs — note. Four added `as Partial<X> as X` double casts model a "user absent" request the type forbids (commented). Not `as unknown as`; `as any` net -214.
5. backend/src/search/search.service.spec.ts — note. Restores NODE_ENV by assignment; would write 'undefined' if NODE_ENV were unset (it is 'test' under jest).
6. backend/src/grades/grades.service.spec.ts — note. Fixtures changed (band minScore 0→20, `max_marks: 100` added) so the titles become true; old toBeDefined lines left beside exact assertions. Legitimate.

## Product code, deletions, weakening
- `git diff --name-only 3cb2ce2e9d..FETCH_HEAD | grep -v '\.spec\.ts$'` → (empty). No product code changed; the branch names no product defect. `--diff-filter=D` → (empty).
- Added `.skip/.only/.todo/xit/xdescribe/eslint-disable/ts-ignore/ts-expect-error/as any/as unknown as/|| true` → 0 lines.
- 268 removed it/test blocks: 69 vacuous existence checks, 199 assertion-free/swallowed (try/catch{}, `if (fn)` on removed methods, calls to methods that no longer exist — confirmed absent by grep), 0 real assertions lost. Expects that sat inside swallowing catches are re-homed (e.g. assessment-calendar-date-paths.spec.ts:49/:64, subscription.guard.spec.ts:618, encryption.service.spec.ts:89, student.indexer.spec.ts:103, grades.service.spec.ts:4276/5947/5980). No assertion weakened; in-place edits tighten (toBeDefined→toEqual/toMatchObject, toHaveLength→toEqual).

## Commands (last lines)
- `npx jest <66 changed specs>` (branch) → `Tests: 1393 passed, 1393 total` (66/66 suites)
- same 66 files with BASE content in place, restored by cp → `Tests: 1509 passed, 1509 total`
- `sh scripts/assertion-free-spec-ratchet.sh` → `FAIL: detector found only 2191 assertion-free blocks (floor 2300); the pattern may be blind` (exit 1)
- backend vacuous ratchet (gate [34b] invocation) → `backend vacuous tests: 22 (baseline 26) ... PASS (improved — tighten with ...)`
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS` (no scripts/docs/baseline files changed)
- backend tsc: not applicable — tsconfig.json excludes `**/*.spec.ts` and no non-spec file changed (note: spec files are therefore never type-checked; ts-jest is transpile-only).
- full backend jest with coverage (`npx jest --coverage --maxWorkers=3`, unit config) → `Statements 99.03% / Branches 87.96% / Functions 99.5% / Lines 99.39%` (gate 99/99/99/81 holds); `Test Suites: 3 failed, 6953 passed, 6956 total` / `Tests: 1 failed, 74236 passed, 74237 total`. Failures are environmental: common/tenancy/G3.3.first-half-operations.spec.ts and tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts (both unchanged) lost workers to a host OOM SIGKILL and pass alone (`Tests: 97 passed, 97 total`); src/common/SEC-F18.run-anchored-pattern.spec.ts:84 (wall-clock `< 250` ms budget, unchanged) fails identically at BASE on this host (`Received: 1290.6`).

## Mutation proofs (45 targets; product file saved, mutated, targeted `-t` run, restored by cp, `git status` clean)
FAIL = targeted test failed (good). All non-equivalent mutants killed.
- assessments.controller.ts:78 / assessments-read.controller.ts:69 requireTenantId removed → FAIL / FAIL
- assessments.controller.ts:59 forward tenant_id??sub → survived '' input (equivalent); killed by spec:140 run
- grades/assessments/assessments.controller.ts:111, :142 requireTenantId removed → FAIL, FAIL
- grades.controller.ts:136 tenant check, :142, :119 requireTenantId → FAIL ×3; grades-read.controller.ts:92, :119 → FAIL ×2
- lab.controller.ts:147, :54; lab-inventory.controller.ts:87, :147 requireTenantId removed → FAIL ×4
- files-management.controller.ts:139 requireTenantId; files-routes.helper.ts:30 requireActorId; :36 'unknown'→'file'; :38 sizeBytes→0 → FAIL ×4
- entitlements-quota.controller.ts:80 guard off, :59 reason changed; entitlements.controller.ts:58 !==→==; entitlements-subscription.controller.ts:71 return {} → FAIL ×4
- entitlements-quota.service.ts:144 tenant eq→'x', :157 `|| 0`→`|| -1` → FAIL ×2
- calendar.controller.ts:48 guard off; calendar-events.service.ts:45 tenant→'x', :76 throw→return, :183 tenant predicate removed; calendar-event-access.helper.ts:36 tenant predicate removed → FAIL ×5
- logs.controller.ts:83 tenant guard off, :97 code changed → FAIL ×2
- search.controller.ts:75 ??→||, :106 offset→0, :96 whole check off → FAIL ×3 (:96 `!tenantId` alone is equivalent: regex still refuses)
- http-exception.filter.ts:134 fallback/object message → FAIL ×2; common.module.ts:53 filter order swapped → FAIL
- assessments.module.ts:41 wrong useClass; api-student-scope-responses.decorator.ts:38 always 200; winston.config.ts:14 level fixed; search.service.ts:45 default host; api-replay-window.config.ts:44 refusal dropped → FAIL ×5
- assessment-edit-cas.ts:34 tenant_id removed; grades-scale.helper.ts:113 always 'F', :108 'N/A'→'F' → FAIL ×3

## Collisions
No clause id, gate number, floor or baseline is added or changed by this branch; nothing to collide. The four sibling branches touch disjoint files (merge of p1+p2+p3+p5 is conflict-free).

## Could not run here
Canonical Docker backend verification (no Docker daemon here); the full ci-local-gates.sh (only the gates a spec-only diff can move were run: [11], [34b], bash -n, traceability); `npm ci` at BASE fails (`Missing: chokidar@4.0.3 from lock file`), so deps came from `pnpm install --frozen-lockfile`. This verdict is the single deliverable file (V forbids any other change, so no separate cloud-reports file).
