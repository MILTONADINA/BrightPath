VERDICT: FIX - the old finding is repaired: my own mutation of the alumni organizer-scope AND on the event update write now fails two tests. But the repair adds two new `as any` casts to a spec, and RULES.md forbids adding them, the same defect the tenancy-p1 verdict sent back.

Reviewed: feature/b80-cloud7-repair-tenancy-p4-20261218 @ d839747a2. BASE 3cb2ce2e9d (merge-base with origin/dev; ancestor: yes).
- Repair range 487507caa..d839747a2 has 2 commits: 44b2b4f7e (source + spec) and d839747a2 (report).
- a5f7cdd8b (update-write AND) was already in the old range.
- Whole range: 37 files, +340/-61.

## Old findings (docs/evidence/verdicts/tenancy-p4.md on origin/feature/b80-cloud3-verdict-tenancy-p4-20261217)
1. REPAIRED. The `alumni-events.service.ts:130` organizer-scope AND on alumni_events.update now has two tests:
   - `alumni.service.spec.ts:1017` checks the exact where for a school scope: id + tenant_id + AND [users.is.staff.is {organization_id in, deleted_at null}].
   - `alumni.service.spec.ts:1055` checks that a tenant-wide scope gives `AND: [{}]`.
   - My mutation M1 kills both (see below).
2-8. Notes only. No repair was needed. The baseline is still 19 deletions and 0 additions (207 -> 188), and the checker, gates and spec are unchanged (re-checked below).
- Report file: present (`docs/evidence/cloud-reports/b80-cloud7-repair-tenancy-p4-20261218.md`). Its line 1 is `REPAIR tenancy-p4: 0 blockers fixed, 1 should-fix fixed, 0 left; ...`.
  Its commands and mutation results match what I reproduced.

## New findings
1. should-fix: the repair adds two `as any` casts in `backend/src/alumni/alumni.service.spec.ts`, and RULES.md ("No suppressions (... as any ...)") forbids adding them:
   - `:1034` `{ organizer_id: 'org-user' } as any`
   - `:1120` `(mockPrismaService.alumni_events as any).deleteMany = jest...`
   Evidence: `git diff 3cb2ce2e9d HEAD | grep -E '^\+' | grep -nE 'as any'` gives 2 lines; `grep -c "as any"` gives BASE 33 and HEAD 35.
   eslint passes because the file already has 33 casts. The tenancy-p1 verdict (finding 1) treated the same pattern as should-fix.
   Repair:
   - type the dto as `Prisma.alumni_eventsUncheckedUpdateInput`;
   - add `deleteMany: jest.fn()` to the `alumni_events` block of the mock at `alumni.service.spec.ts:125` instead of patching it through a cast.
   The report does not mention these casts.
2. note (sound): the new deleteEvent scoping (`alumni-events.service.ts:142-148`) gives deleteMany the same `AND: [eventOrganizerScopeWhere(scope)]` as the update.
   - eventOrganizerScopeWhere returns `{}` or a nested relation filter. It can only narrow and has no OR.
   - findEventById(id, tenantId, scope) already applies the same filter, so the change only adds defence in depth.
   - It only narrows behaviour, never widens it. All values come from the server-derived tenantId/scope.
   - The test at `alumni.service.spec.ts:1114` pins the exact where, and my mutation M2 kills it.
3. note: `alumni-events.service.ts` is 185 lines, under the 200-line cap. The two changed files pass eslint and prettier.
   The report's sweep names three remaining bare `where:{id}` alumni writes. They are recorded TENANCY-001 baseline debt (not new, not widened).

## Commands (exit, last line)
- `cd backend && npx jest --coverage=false src/alumni/alumni.service.spec.ts src/alumni/alumni-events.service.spec.ts` -> 0, "Tests: 100 passed, 100 total"
- `npx jest --coverage=false <18 specs changed in BASE..HEAD>` -> 0, "Tests: 447 passed, 447 total"
- `node scripts/check-tenancy-invariants.mjs` -> 0, "... 188 current / 188 recorded identities; ... 9269 tenant-scoped calls scanned"
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `node scripts/check-spec-traceability.mjs` -> 0, "PASS"; `bash -n scripts/ci-local-gates.sh` -> 0
- `git diff --stat 3cb2ce2e9d HEAD -- scripts docs/architecture/specs` -> "scripts/tenancy-invariants-baseline.json | 19 -------------------" (only deletions)
- `npx eslint src/alumni/alumni.service.spec.ts src/alumni/alumni-events.service.ts` -> 0; `npx prettier --check` -> "All matched files use Prettier code style!"
- Suppression grep on added lines (eslint-disable|ts-ignore|as any|as unknown as|.skip/.only/.todo|`|| true`|prisma-scan-allow): only the 2 `as any` in new finding 1.
- OpenAPI: no controller or DTO changed, so no freshness or breaking check applies.

## My mutation proofs (cp the saved file -> mutate -> jest -> cp back, cmp identical; git status clean)
- M1: deleted `AND: [eventOrganizerScopeWhere(scope)]` from the update write (line 130) -> exit 1, "Tests: 2 failed, 98 passed, 100 total"
  (the school-scoped and tenant-wide update tests). This was the old finding 1 mutation, which used to survive with 97 passed.
- M2: deleted the same line from the deleteMany write (line 146) -> exit 1, "Tests: 1 failed, 99 passed, 100 total".
- M3: changed the update write to `eventOrganizerScopeWhere(undefined)` -> exit 1, "Tests: 2 failed, 80 passed, 82 total".
- Restored -> exit 0, "Tests: 100 passed, 100 total".

## Collisions
No clause ids or gate numbers were added in BASE..HEAD, so there is nothing to collide on.

## Not run here
- The backend typecheck (`NODE_OPTIONS=--max-old-space-size=11000 tsc --noEmit -p tsconfig.json`) was killed twice with exit 137.
  The kernel OOM killer stopped it because 4 parallel verifications share a 15 GB host, so the branch is not at fault.
  The worker reports exit 0 at 11000 MB.
  ts-jest is transpile-only, so the typing of the new spec lines is unverified here.
- The canonical Docker backend verification (no daemon), the full ci-local-gates.sh and the full backend jest/coverage run.
- `npm ci` (the old verdict found lockfile drift), so I used the pnpm-installed node_modules.
