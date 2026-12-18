VERDICT: ACCEPT — all three findings of the draft-872 verdict are repaired and I proved each repair with my own mutation; the repair adds no regression, suppression or lowered floor.

Branch `feature/b80-cloud7-repair-draft-872-20261218` at 897089a64; BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
The repair commit 897089a64 sits on 5140b27e1, which is the tip the earlier verdict reviewed. The repair changes 7 files (+170/-86).
The whole range BASE..tip changes 32 files (+2387/-215). Verifier: independent cloud worker, 2026-12-18. I re-read every hunk of the repair commit.
I did not re-review the earlier range in depth: the draft-872 verdict found its findings 4-8 sound, and the repair does not touch those files.

## Old findings, rechecked
1. Old blocker 1 (portal release-call inventory not regenerated): REPAIRED.
   - `docs/security/inventories/portal-release-calls.{json,md}` are regenerated. Counts go from OK=69 to OK=83, and UNCATALOGUED goes from 4514 to 4500.
   - The changed rows are the newly catalogued attendance and grade bindings. The md header still says "Proposed list A requirement membership only; NOT signed operation admission".
   - `node scripts/check-portal-release-calls.mjs --check` -> `portal_release_calls_inventory CURRENT; allowlist_entries=0`. The script exits 1 because of its census failures, and it does the same at BASE. The gate runs the test, not this exit code.
   - `node --test scripts/check-portal-release-calls.test.mjs` -> `# pass 19` / `# fail 0` (gate floor 19, ci-local-gates.sh:479).
2. Old blocker 2 (selfhost smoke test still asserted the two GETs were gaps): REPAIRED.
   - `deploy/selfhost/tests/first-school-smoke.test.mjs` moves `GET /api/v1/attendance/policies/current` and `.../configured-sessions/:id/roster` to the mapped list.
   - `deploy/selfhost/practice/first-school-smoke.mjs:242-254` now really calls `GET /attendance/policies/current`. The call expects 200 and compares id, status `published` and configuration with the published policy.
   - The roster read stays an honest GAP (`roster-read-requires-configured-session`), because the mark step before it is still a gap.
   - The refusal loop now covers 12 requests instead of 11.
   - The controller route needs no query (attendance-policy.controller.ts:98-116, scoped by SchoolCapability). The smoke call is therefore wire-correct.
   - `node --test deploy/selfhost/tests/first-school-smoke.test.mjs` -> `# pass 7` / `# fail 0`.
3. Old should-fix 3 (`as unknown as` in enrolment-grant-scope.helper.spec.ts): REPAIRED.
   - The spec now uses `Reflect.get(controller.prototype, method)` plus a `typeof` narrowing.
   - A scan of the added lines in the whole range for `as unknown as|as any|eslint-disable|ts-ignore|ts-expect|.skip(|.only(|.todo(||| true` hits only the branch's report prose.

## New findings
1. note: `deploy/selfhost/practice/first-school-smoke.mjs` now depends on the practice target admitting `attendance.policy.current`.
   - If the target does not admit it, the smoke stops with that exact refusal, as it does for every other step. That is fail-closed and visible, not silent.
   - `deploy/selfhost/practice/practice-probe.mjs:66-71` probes only the policy draft and publish writes, not this read. The operator should check the practice manifest before the next smoke run.
2. note: `deploy/selfhost/tests/practice-school.test.mjs` fails with `# fail 1` on both the branch and BASE (worktree at 3cb2ce2e9d). This is pre-existing and not caused by the repair. The draft-872 verdict recorded the same.

## Commands (last lines)
- `npx jest --maxWorkers=3` over the 14 spec files changed in BASE..tip -> exit 0, `Tests: 305 passed, 305 total`
- `node scripts/check-release-catalogue.mjs` -> exit 0, `release-catalogue: entries=169 failures=0 ... unmapped_new=0 ...`
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`
- `bash -n scripts/ci-local-gates.sh` -> exit 0
- `node --test` on custodian-run.test.mjs and publication-driver.test.mjs (both name a changed file) -> `# pass 12 # fail 0` and `# pass 17 # fail 0`. BASE gives the same.
- The repair changes no controller or DTO, so there was no new OpenAPI check. The earlier verdict's freshness and breaking checks still apply.
- The repair changes no floor, baseline, ratchet, gate or spec clause (`git diff 5140b27e1 897089a64 --stat`).

## Mutation proofs (saved copy -> break -> run -> cp back -> cmp equal -> run; `git status` clean afterwards)
- M1: `first-school-smoke.mjs`, the policy readback request put back to `line('attendance-policy-readback', 'GAP no-catalogued-policy-read')`.
  The smoke test went to `# fail 2`; restored, it went back to `# pass 7 # fail 0`.
- M2: `portal-release-calls.json`, the first `attendance.policy.current` changed to `attendance.policy.currentX`.
  The census test went to `# fail 1`; restored, it went back to `# pass 19 # fail 0`.
- M3: `enrolment-policy.controller.ts`, `@SetMetadata('roles', ['admin'])` added to `draft`.
  The grant-scope spec went to `Tests: 1 failed, 16 passed`; restored, it went back to `17 passed`. The repaired `Reflect.get` assertion still catches a label gate.

## Collisions
The range adds no spec clause id, no gate number and no `node_test_floor`, so there are no collisions to report.

## Could not run here
- The canonical Docker backend battery: there is no Docker daemon.
- The full `ci-local-gates.sh`.
- The backend typecheck: the repair changes only one spec file in backend, and only its types. The earlier verdict's coordinator re-ran tsc at 11000 MB with exit 0.
