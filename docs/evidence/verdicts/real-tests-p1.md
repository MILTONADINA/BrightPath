VERDICT: FIX — the rewrites are mostly real proofs (50 of 52 mutants killed, no product code touched), but one real assertion was deleted behind a comment that falsely says it is still proven, and the branch turns ci-local-gates gate [11] red.

Branch feature/b80-cloud6-real-tests-p1-20261218 @ b1b221f58, BASE 3cb2ce2e9d (ancestor: yes), 10 commits, 48 *.spec.ts files, +1781/-3185. Verifier: independent cloud worker, 2026-12-18.

## Findings
1. backend/src/organization/organization.service.spec.ts:1355-1356 — should-fix (lost assertion). The non-swallowed BASE test 'defaults current_step to 1 when not provided' (BASE spec ~line 1503; asserted `onboarding_state.create` called with `objectContaining({ current_step: 1 })`) is deleted. The added comment says it is "proven above" under that title; no test with that title or assertion exists on the branch (`grep -rn current_step src --include=*.spec.ts` shows only fixtures/other paths). Product line: organization-onboarding.service.ts:67 `current_step: data.current_step || 1`. Mutant `|| 1`→`|| 2`: branch `npx jest src/organization` → `Tests: 646 passed, 646 total` (survives); BASE spec → `Tests: 1 failed, 78 skipped, 79 total` (killed). Restore the test and correct the comment.
2. scripts/assertion-free-spec-ratchet.sh:84 — blocker. Gate [11] exits 1: `FAIL: detector found only 2100 assertion-free blocks (floor 2300); the pattern may be blind` (BASE: 2384 / `PASS`). The 284-block drop is legitimate, but MIN_BLOCKS must follow it down with proof and backend/.assertion-free-spec-baseline be tightened; the branch does neither. p1+p2+p3+p5 merged (disjoint files) measure 1198, so re-derive floor and baseline once on the merged batch. CTO decision.
3. disciplinary-sanction-update.helper.ts:40 — note. Dropping `requireActorId` alone survives 'updateAction — empty user object' (tenant check fires first; every new identity shape lacks both tenant and sub). The actor guard is still proven elsewhere: over src/disciplinary the mutant gives `18 failed`.
4. users.controller.spec.ts ('getMyProfile/updateMyProfile/updateMyConsents/markOnboardingComplete forwards exactly the (empty) sub'), organization-onboarding.controller.spec.ts ('… reads by sub only', 'forwards sub, body and the (empty) tenant claim') — note. They pin that an empty sub/tenant reaches the service, i.e. bless permissive controller behaviour (SupabaseGuard should stop it upstream) and largely restate the mock.
5. disciplinary.controller.spec.ts 'createIncident — {user absent|falsy|empty} → DomainException' — note. createIncident() takes no arguments (retired route); three copies of one proof.
6. backup.service.spec.ts 'restores only %s, tenant-predicated' — note. Rows carry no tenant_id, so it cannot tell forced tenant from copied tenant; the forcing-line deletion mutant is still killed.

## Product code, deletions, weakening
- `git diff --name-only 3cb2ce2e9d..FETCH_HEAD | grep -v '\.spec\.ts$'` → (empty). No product code changed; no product defect named. No file deleted.
- Added `.skip/.only/.todo/xit/xdescribe/eslint-disable/ts-ignore/as any/as unknown as/expect.anything/bare rejects.toThrow()` → 0 lines.
- 344 removed tests: 56 vacuous existence checks (6 'should have GET/POST/PATCH methods' replaced by METHOD_METADATA verb tests), 287 assertion-free/swallowed, 1 real assertion lost (finding 1). Other real expects re-homed ('Failed to initialize tenant' → organization.service.spec 'refuses with "Failed to initialize tenant"…'; group setup → 'group setup creates no school row…'). No other assertion weakened; DTO specs go toBeDefined → exact constraint keys.

## Commands (last lines)
- `npx jest <48 changed specs>` (branch) → `Tests: 1333 passed, 1333 total` (48/48 suites)
- same 48 files with BASE content in place, restored by cp → `Tests: 1450 passed, 1450 total`
- `sh scripts/assertion-free-spec-ratchet.sh` → `FAIL: detector found only 2100 assertion-free blocks (floor 2300); the pattern may be blind` (exit 1)
- backend vacuous ratchet (gate [34b] invocation) → `backend vacuous tests: 20 (baseline 26) ... PASS (improved — tighten with ...)`
- `bash -n scripts/ci-local-gates.sh` → exit 0; `node scripts/check-spec-traceability.mjs` → `PASS` (no scripts/docs/baseline files changed)
- backend tsc: not applicable — tsconfig.json excludes `**/*.spec.ts` and no non-spec file changed.
- full backend jest with coverage (`npx jest --coverage --maxWorkers=3`, unit config) → `Statements 99.03% / Branches 87.97% / Functions 99.5% / Lines 99.39%` (gate 99/99/99/81 holds); `Tests: 1 failed, 74332 passed, 74333 total`. The one failure is src/common/SEC-F18.run-anchored-pattern.spec.ts:84 (wall-clock budget `< 250` ms, received ~1242 ms), untouched by the branch and failing identically at BASE on this host (`Received: 1290.6`, `Tests: 1 failed, 13 passed, 14 total`): pre-existing host-speed flake, not caused by this branch.

## Mutation proofs (52; product file saved, mutated, targeted `-t` run, restored by cp, `git status` clean). FAIL = good.
- exams-sessions.controller.ts:57, exams-completeness.controller.ts:40, exams-operations.controller.ts:55 tenant guard bypassed → FAIL ×3
- alumni.controller.ts:83, alumni-contributions.controller.ts:122, assignments.controller.ts:55, assignments-admin-routes.helper.ts:13, backup.controller.ts:55 → FAIL ×5
- disciplinary.controller.ts:118, disciplinary-sanctions.controller.ts:63, disciplinary-hearings.controller.ts:73 fake actor → FAIL ×3; disciplinary-sanction-update.helper.ts:40 requireActorId only → survived (finding 3)
- medical-records.controller.ts:57, :111 bypass → FAIL ×2
- disciplinary-sanction-update.helper.ts:66 drop tenant_id; disciplinary-incidents.service.ts:62 gte→lte; disciplinary-counseling.service.ts:108 drop lte; counseling-organization-scope.helper.ts:29 drop tenant_id → FAIL ×4
- alumni-events-read.helper.ts:21 drop tenant_id, :36 take 100→1000, :29 drop lte → FAIL ×3
- exams-session-statistics.helper.ts:22 drop organization_id, :23 drop deleted_at:null, :25 drop entry tenant_id → FAIL ×3
- backup-restore.service.ts:126 deleteMany where {}; backup-restore-allowlist.ts:85 drop tenant forcing → FAIL 4/4 each
- medical-records.service.ts:121 count!==1→<0; medical-records-organization-scope.helper.ts:35 drop tenant_id → FAIL ×2
- users-profile.service.ts:57 drop throw, :64 guard→true, :60 where id→'other' → FAIL ×3
- subscription-lifecycle.service.ts:95 drop rethrow, :131 rethrow per-tenant, :53 drop TRIALING, :69 drop cancel_at_period_end, :185 String(error)→'x' → FAIL ×5
- organization-onboarding.controller.ts:119 drop analytics admission; organization.controller.ts:54 if(false), :92 'Admin'→'User' → FAIL ×3
- organization-init.service.ts:121 message→'Unknown error'; organization-init.steps.ts:120 owner→school_admin, :126 tenant_id→'x' → FAIL ×3
- users-accessibility-preferences.service.ts:42 drop guard, :66 ??false→??null → FAIL ×2
- exams-pdf.service.ts:121 ??100→??50, :139 always wrap, :139 message changed, :117 'Unknown'→'', :123 >0→>=0 → FAIL ×5
- release-authority-execution-boundary.helper.ts scope filter dropped → FAIL; users-admin.controller.ts:96 bypass → FAIL
- organization-onboarding.service.ts:67 `||1`→`||2` → survived on branch (finding 1)

## Collisions
No clause id, gate number, floor or baseline is added or changed; nothing to collide. The four sibling branches touch disjoint files (merge of p1+p2+p3+p5 is conflict-free).

## Could not run here
Canonical Docker backend verification (no Docker daemon here); the full ci-local-gates.sh (only the gates a spec-only diff can move were run: [11], [34b], bash -n, traceability); `npm ci` at BASE fails (`Missing: chokidar@4.0.3 from lock file`), so deps came from `pnpm install --frozen-lockfile`. This verdict is the single deliverable file (V forbids any other change, so no separate cloud-reports file).
