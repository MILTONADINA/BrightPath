VERDICT: FIX — all three draft-889 findings are repaired and proven, but the repair adds a tenant-scoped read whose `tenant_id` predicate no test pins. This is the same class as old finding 3, and my mutation of it survives the whole staff suite.

Branch `feature/b80-cloud7-repair-draft-889-20261218` at 74faa0530. BASE 3cb2ce2e9d is an ancestor (`git merge-base --is-ancestor` exit 0).
The repair commit 74faa0530 sits on dc66d746d, the tip that the earlier verdict reviewed. It changes 10 files (+620/-22).
Every hunk read. Verifier: independent cloud worker, 2026-12-18.

## Old findings, rechecked
1. Old blocker 1 (a retried exit dated today or earlier got 409): REPAIRED.
   - What changed:
     - `EmploymentExitFenceTrigger.fromTransition` (employment-exit-fence.helper.ts:71-82) reads this intent's stored `hr_exit_transitions.effective_at`, keyed by tenant + intent + reason + actor scope.
     - `exitInstantFor` (:114-123) returns that stored instant when it is on or after the start of the date.
     - A future-dated retry still returns the start of the date, and a retry after the boundary also returns the stored start.
   - New `feature-16-exit-replay-row.spec.ts` runs the REAL trigger, `scheduleStaffExit` and `scheduleExitIn` against an in-memory store with NOW_1 and NOW_2 five seconds apart. This is exactly the test the old verdict asked for.
     - The retry equals the first result.
     - The store holds one exit row and `create` was called once.
     - An intent reused for a different reason is still 409.
2. Old should-fix 2 (half-committed exit when the fence refuses for a lasting reason): REPAIRED by the "check before commit" option.
   - `assertExitFenceable` runs inside the serializable recording transaction (service.ts:149-150). It runs after the transition rules and before any write.
   - It checks three things: the rank ceiling (`authorizeStaffExit`), an active employment (`resolveExitEmployment`) and another scheduled exit.
   - The other-exit query is scoped by tenant + organization + employment and excludes this intent.
   - A replay returns at service.ts:115 before the preflight, so retries are unaffected.
   - The remaining window (a concurrent change between commit and fence) is stated in the helper's comment. It does not have its own spec row; I note this, it is not a blocker.
   - New `feature-16-exit-preflight-row.spec.ts`: 5 tests.
3. Old should-fix 3 (school predicate of the contract helper unpinned): REPAIRED.
   - New `employment-transition-contract.helper.spec.ts` evaluates the real where-clauses.
   - Sibling-school and other-tenant employment and version rows bind nothing.

## New findings
1. should-fix (test gap, tenant isolation): employment-exit-fence.helper.ts:74-80, the new prior-instant lookup.
   - If you delete `tenant_id: input.tenantId` from that `findFirst`, everything stays green: `jest src/staff` gives `Tests: 1928 passed, 1928 total` (mutation M4).
   - With a tenant-wide actor, `requiredOrganizationRecordScopeWhere` returns `{}` (organization-scope.helper.ts:308). Without the tenant predicate the lookup would then match only on intent_id + reason.
   - `@@unique([tenant_id, intent_id])` is unique per tenant only. So another tenant's row with the same client-chosen intent id could supply an instant later than `now`, and that would delay this tenant's fence.
   - The code is correct today. The predicate is present but unpinned, and the backend bypasses RLS (CLAUDE.md §8).
   - Repair: add an other-tenant prior row to feature-16-exit-replay-row.spec.ts. Its `matches()` already compares the primitive `tenant_id`. Assert that the retry ignores the foreign row.
2. note: `employment-transition.controller.response-shape.spec.ts` now seeds the staff with `user_id: null`, so the response-shape rows skip the preflight and the fence. The comment says this is deliberate, and the preflight and fence are proven by the feature-16-* rows (M2 below).
3. note (carried from the old verdict, finding 7): "CTO ruling 2026-12-18" is cited in employment-exit-fence.helper.ts:111, service.ts:73 and the replay spec header.
   - The only repo record of it is the branch's own cloud report (`grep -rl "CTO ruling 2026-12-18" --include=*.md`).
   - The CTO should record the ruling in feature 16 or an owner-decision file.
4. note: service 196 lines (cap 200), fence helper 171. No controller or DTO change, so no OpenAPI check is needed.

## Commands (last lines)
- `npx jest --maxWorkers=3 src/staff` -> exit 0, `Tests: 1928 passed, 1928 total` (258 suites; this includes every spec naming a changed file)
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`
- `git diff --stat BASE..tip -- scripts docs/architecture backend/*.baseline .semgrep-baseline features` -> empty: no gate, floor, baseline or spec change
- Scan of added lines for suppressions (as unknown as|as any|eslint-disable|ts-ignore|ts-expect|.skip(|.only(|.todo(||| true) -> hits only the branch's report prose
- `NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` (backend) -> `tsc exit=0`, 0 `error TS`

## Mutation proofs (saved copy -> break -> run -> cp back -> cmp equal -> run; `git status` clean afterwards)
- M1 `exitInstantFor` ignores the stored instant -> replay spec `Tests: 2 failed, 2 passed`; restored `4 passed`
- M2 `assertExitFenceable` call removed from recordInTransaction -> preflight spec `3 failed, 2 passed`; restored `5 passed`
- M3a contract helper drops `organization_id` on the hr_employments lookup (:25) -> contract spec `1 failed, 3 passed`
- M3b the same on the hr_employment_versions lookup (:36) -> `1 failed, 3 passed`; restored `4 passed`
- M4 prior-instant lookup drops `tenant_id` -> `jest src/staff` `1928 passed` (SURVIVES, new finding 1)

## Collisions
The range adds no spec clause id, no gate number and no floor, so there are no collisions.

## Could not run here
- The canonical Docker backend battery: there is no Docker daemon.
- The full ci-local-gates.sh.
- The backend typecheck at the RULES heap of 6656 MB, which OOMs at BASE. I ran it at 11000 MB (line above).
