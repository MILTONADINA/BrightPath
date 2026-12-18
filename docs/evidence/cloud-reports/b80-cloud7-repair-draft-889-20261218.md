REPAIR draft-889: 1 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: confirm CTO ruling 2026-12-18 is recorded in-repo (verdict note 7); name the residual concurrent half-committed exit state in feature 16 FR-008 (product doc, not changed here)

DELIVER: feature/b80-cloud7-repair-draft-889-20261218 (head: the commit holding this file). BASE dc66d746d246dac76162619b3f45303db4590321
(tip of feature/b80-cloud8-draft-889-20261218, checked equal). Verdict: origin/feature/b80-cloud3-verdict-draft-889-20261217 docs/evidence/verdicts/draft-889.md.
Ruling applied (task prompt): a retried exit transition is an idempotent replay returning the stored fact; only a genuinely conflicting request is 409.

## What changed (backend/src/staff)
1. blocker (retry 409): employment-exit-fence.helper.ts. `fromTransition` now reads this intent's stored hr_exit_transitions row
   (tenant_id + intent_id + reason `employment_transition.<type>` + actor organization scope) and `exitInstantFor(date, now, stored)`
   returns the stored instant when the date is today or earlier and the stored instant is on/after the date's start. Future dates stay
   at the date's start (already deterministic). A different request under the same intent still gets a fresh instant and the existing
   scheduleExitIn comparison refuses it (409); a different payload is refused earlier by replayTransitionOrConflict.
   New feature-16-exit-replay-row.spec.ts runs the REAL trigger -> scheduleStaffExit -> scheduleExitIn (in-memory hr_exit_transitions)
   at 09:00:00 then 09:00:05: today and past dates replay the same fact (one row, one create); future date replays; other-reason intent -> 409.
2. should-fix (half-committed state): new `assertExitFenceable` (same helper) runs inside the recording serializable transaction after the
   transition rules pass and before any write: actor rank ceiling (authorizeStaffExit), active employment / intent replay
   (resolveExitEmployment, now exported), and no other `scheduled` exit for that employment (intent excluded) -> EMPLOYMENT_EXIT_CONFLICT.
   A lasting fence refusal therefore commits no fact. Residual: a change committed concurrently between preflight and fence can still refuse
   the fence after the fact; that request returns the error and a retry replays and re-drives (named in the helper doc comment).
   New feature-16-exit-preflight-row.spec.ts: each lasting refusal writes nothing and never reaches the fence; no-login staff skips preflight.
   employment-transition.controller.response-shape.spec.ts seeds its staff with `user_id: null` (a response-shape row; fence proven elsewhere); no assertion removed.
3. should-fix (test gap): new employment-transition-contract.helper.spec.ts evaluates the exact predicates: sibling-school and other-tenant
   employment bind nothing; sibling/other-tenant version rows are never read as the renewal.
Service is 196 lines (cap 200). No controller, DTO, catalogue, clause, gate, floor or baseline change.

## Commands (last lines)
- `npx jest --maxWorkers=2 src/staff` -> `Tests: 1928 passed, 1928 total` (258 suites; verdict BASE 1915/255 + 13 new tests)
- eslint on the 9 changed/new files -> exit 0
- backend typecheck `NODE_OPTIONS=--max-old-space-size=11000 tsc --noEmit -p tsconfig.json` -> exit=0, 0 `error TS` (6656 MB is OOM-killed, exit=134, also at BASE per verdict)
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0
- added-line suppression scan (eslint-disable|ts-ignore|as any|as unknown as|skip/only/todo|`|| true`) -> no hits

## Mutation proofs (file copied back each time)
- M1 fence helper reverted to BASE -> replay-row spec `2 failed, 2 passed` (today + past: `ConflictException: This intent id was already used
  for a different request`); restored -> `4 passed` (with fence-row spec `9 passed`).
- M2 organization_id dropped from the hr_employments lookup -> contract spec `1 failed, 3 passed`; from the versions lookup -> `1 failed, 3 passed`; restored `4 passed`.
- M3 preflight call removed from the service -> preflight spec `3 failed, 2 passed`; restored -> `5 passed`.

## Not run here
Canonical docker verification (no daemon); full ci-local-gates.sh; no OpenAPI check needed (no controller/DTO change); no hosted service touched.

## Collisions
No clause id, gate number or floor added.

## Decisions for the CTO
- Verdict note 7: the FR-015 row cites "CTO ruling 2026-12-18" not present in the repo; record it, or confirm the task prompt is the record.
- Should feature 16 FR-008 name the residual concurrent state (fact recorded, fence refused by a race)? Product doc left unchanged.
- Verdict note 4 (pre-existing): the route is still `@Roles(ADMIN)` + rank ceiling, not a grant/capability check.
- RULES.md install (`npm ci` lock out of sync) and tsc heap (6656 OOM; 11000 passes) lines.

## LESSONS
- retry re-dated to a fresh `now` -> 409 | stored instant replayed | employment-exit-fence.helper.ts:86-89 (BASE) derived a time-varying
  idempotency input | class check: replay-row spec runs the real replay comparison with two `now` values | M1.
- fence preconditions checked only after commit | in-transaction preflight | employment-transition.service.ts:71-82 (BASE) | preflight-row spec | M3.
- mocked collaborators hid both (fence mocked in the service spec) | real-path rows added | spec design | the two rows above | M1, M3.
