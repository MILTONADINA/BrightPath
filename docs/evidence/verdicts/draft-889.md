VERDICT: FIX — the exit fence and the FR-004 renewal check are scoped and fail closed, but a retried exit transition dated today or earlier now returns 409 instead of the stored fact, which breaks the endpoint's idempotency contract.

Branch: feature/b80-cloud8-draft-889-20261218 at dc66d746d; BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
One commit, 11 files, +584/-39. Every hunk read. No controller, DTO, guard, operation-catalogue, release-catalogue, spec-clause, gate or baseline change.

## Findings

1. blocker — backend/src/staff/employment-exit-fence.helper.ts:86-89 together with backend/src/staff/employment-relationships-exit.helper.ts:33-38.
   `exitInstantFor` moves an exit dated today or earlier up to `now`, so every call produces a different `effective_at`. On a retry with the same intent_id,
   `EmploymentTransitionService.record` replays the stored transition and then runs the fence again (service.ts:71-82). `scheduleExitIn` finds the
   earlier hr_exit_transitions row and compares `effective_at` exactly. now1 is not equal to now2, so it throws ConflictException
   IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST. Result: a client that retries a successful resignation, retirement or contract end (for example after a
   network timeout) gets a 409. At BASE it got the stored fact. The fix's own claim "an interrupted fence resumes on retry" is also false for these dates.
   Most real exits are recorded on or after their date, so this is the common path.
   Proof (verifier's scratch spec, deleted afterwards): scheduleExitIn with stored effective_at=exitInstantFor('2026-12-18', 09:00:00), replayed with
   exitInstantFor('2026-12-18', 09:00:05) at 09:00:05:
   `Rejected to value: [ConflictException: This intent id was already used for a different request]` / `Tests: 1 failed, 1 total`.
   The branch's replay test (employment-transition.service.spec.ts:105-125) mocks the fence, so it cannot see this.
   Needed: an effective instant that does not change between calls, such as the stored transition's created_at or the date's start clamped once. Also a test
   that runs the real scheduleStaffExit/scheduleExitIn replay with two different `now` values.
2. should-fix — backend/src/staff/employment-transition.service.ts:71-82. The transition, staff exit column and audit row commit first. The fence then
   runs outside that transaction. If the fence refuses for a lasting reason, the fact stays recorded and every retry returns the same error. Lasting reasons:
   EXIT_EMPLOYMENT_REQUIRED (a login staff row with no active hr_employments row), an existing `scheduled` exit from DELETE /staff/:id (notSchedulable), or
   authorizeStaffExit's rank ceiling (the actor ranks below the target). The client never sees success for an exit that is recorded. The documented intent
   is "client never sees success", which is safe, but this half-committed state has no spec row, test or operator signal. Name the state in feature 16
   FR-008, or check the fence's preconditions before the transaction commits.
3. should-fix (test gap) — backend/src/staff/employment-transition-contract.helper.ts:22-30. Deleting the `organization_id: organizationId` predicate from
   the hr_employments lookup leaves every test green (`Tests: 20 passed, 20 total`, mutation M4). The code is scoped correctly (tenant + organization on
   both queries), but nothing pins the school scope. The backend bypasses RLS (CLAUDE.md §8), so add a sibling-school negative.
4. note (authorization) — the route keeps BASE's `@Roles(UserRole.ADMIN)` label gate (employment-transition.controller.ts:74). The new fence effect relies
   on authorizeStaffExit, which uses the role-rank ceiling `assertActorCanMutateRole`. This equals DELETE /staff/:id (staff.controller.ts:136-137), so the
   change adds no new authority, but it is still role-label authorization, not a grant/capability check. Pre-existing debt; not introduced here.
5. note (release profile) — `POST /api/v1/staff/:id/employment-transitions` is still listed in backend/release-catalogue-unmapped.baseline:2731 and is
   unchanged in operation-catalogue.json. The change enables nothing in the first-school profile.
6. note — the tenant and school scope of the new queries is correct: fence lookup employment-exit-fence.helper.ts:51-61 (tenant_id + staffTenantRelationWhere
   + actor scope); contract helper (tenant_id + organization_id on both queries); scheduleStaffExit/fenceStaffExit unchanged and scoped.
   Provider registration is correct (staff.module.ts:121; DI compiled in feature-16-exit-transition-rows.spec.ts via Test.createTestingModule).
   Service is 188 lines (cap 200).
7. note — re-homed assertions: the FR-015 row (feature-16-exit-transition-rows.spec.ts:258) drops "writes no access state" and now asserts the fence is
   driven once, citing a "CTO ruling 2026-12-18" that the verifier cannot see in the repo. The CTO should confirm the ruling. No assertion was deleted
   from employment-dismissal-containment.spec.ts or the response-shape spec (constructor changes only, plus one added assertion).

## Commands (worktree at branch tip)
- `jest --maxWorkers=2 src/staff` → exit=0, `Tests: 1915 passed, 1915 total` (255 suites; includes every spec naming a changed file)
- `bash -n scripts/ci-local-gates.sh` → exit 0
- `node scripts/check-spec-traceability.mjs` → exit 0, last line `PASS`
- Suppression grep on added lines (eslint-disable|ts-ignore|as any|as unknown as|skip/only/todo|`|| true`) → only hits are the branch's report prose
- `git diff --stat BASE..HEAD -- scripts docs/architecture backend/*.baseline .semgrep-baseline` → empty (no floor/baseline/gate touched)

## Mutation proofs (save copy → break → run → cp back → run; cmp equal, git status clean afterwards)
- M1 renewal gate disabled (`false && terms`, rules.ts:108) → rows spec `Tests: 1 failed, 4 passed`; restored `5 passed`
- M2 tenant/scope predicates removed from fence lookup → fence-row spec `4 failed, 1 passed`; restored `5 passed`
- M3 fence call removed from service.record → service spec `3 failed, 12 passed`; restored `15 passed`
- M4 organization_id removed from contract helper's hr_employments lookup → `20 passed` (SURVIVES; finding 3)
- Finding 1 scratch proof above (not committed).

## Collisions
The branch adds no clause id or gate number, so it has no collisions.

## Not run in this environment
- Backend typecheck (coordinator re-run, serial, alone on the host, `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json`): branch `exit=0`, BASE `exit=0`, 0 `error TS`. At the RULES heap of 6656 MB it is OOM-killed on BASE too.
- Canonical docker verification (no Docker daemon). There is no OpenAPI check because no controller or DTO changed.
- Anomaly (LESSONS): at BASE, `cd backend && npm ci --workspaces=false --include-workspace-root=false` fails with `Missing: chokidar@4.0.3 from lock
  file` (backend/package-lock.json is out of sync). Deps were installed with root `pnpm install --frozen-lockfile` (exit 0) instead. The RULES.md install
  line needs updating, or the lock needs regenerating; that is a CTO decision.
