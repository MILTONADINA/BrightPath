REPAIR tenancy-p4-repair: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: none

DELIVER feature/b80-cloud7-repair-tenancy-p4-repair-20261218. BASE = tip of feature/b80-cloud7-repair-tenancy-p4-20261218 @ d839747a2 (as reviewed). Fix commit 5dafc2baf; head = the commit that adds this report.
Verdict: docs/evidence/verdicts/tenancy-p4-repair.md on origin/feature/b80-cloud3-verdict-tenancy-p4-repair-20261217.

## What changed (backend/src/alumni/alumni.service.spec.ts only)
1. SHOULD-FIX (verdict new finding 1, two added `as any`):
   - `{ organizer_id: 'org-user' } as any` -> plain object; it already satisfies Prisma.alumni_eventsUncheckedUpdateInput
     (the declared parameter type of AlumniService.updateEvent), so no cast or annotation is needed.
   - the `alumni_events` mock block now declares `deleteMany: jest.fn()`; both deleteEvent tests use
     `mockPrismaService.alumni_events.deleteMany.mockResolvedValue({ count: 1 })` instead of patching through a cast.
     This also removes the pre-existing cast in the first deleteEvent test (same pattern, same block).
   - Reproduced first: `git diff 3cb2ce2e9d d839747a2 -- <spec> | grep -cE '^\+.*as any'` -> 2. After: `git diff 3cb2ce2e9d -- <spec>` added-line suppression grep -> 0.
     `grep -c "as any" <spec>`: BASE 33, reviewed head 35, now 32.
2. Notes 2-3: sound, nothing to repair. The three bare `where:{id}` alumni writes stay recorded TENANCY-001 debt.

## Commands (exit, last line)
- `cd backend && npx jest --coverage=false src/alumni/alumni.service.spec.ts src/alumni/alumni-events.service.spec.ts` -> 0, "Tests:       100 passed, 100 total"
- `npx eslint src/alumni/alumni.service.spec.ts` -> 0 (synckit warning only); `npx prettier --check` same file -> 0, "All matched files use Prettier code style!"
- `node scripts/check-tenancy-invariants.mjs` -> 0, "tenancy invariants: 510 findings (TENANCY-001=504, TENANCY-002=6); 188 current / 188 recorded identities; 12 sanctioned IDENTITY_LIFECYCLE decisions; 310 triaged BASELINE; 9269 tenant-scoped calls scanned"
- `node scripts/check-tenancy-invariants.mjs --selftest` -> 0, "selftest OK: 38 probe and ratchet cases hold"
- `node scripts/check-spec-traceability.mjs` -> 0, "PASS"; `bash -n scripts/ci-local-gates.sh` -> 0
- `cd backend && NODE_OPTIONS=--max-old-space-size=11000 ./node_modules/.bin/tsc --noEmit -p tsconfig.json` -> 0, no output (at 6656 MB it hit the V8 heap limit, exit 134;
  the RULES.md 6656 MB figure is too small for this tree - see LESSONS)

## Mutation proofs (cp saved copy -> mutate -> jest -> cp back, cmp identical)
- M1: removed `deleteMany: jest.fn()` from the alumni_events mock -> alumni.service.spec exit 1, "Tests:       2 failed, 80 passed, 82 total"
  (both deleteEvent tests now depend on the declared mock, not a cast-patched one).
- M2 (verdict M2): removed `AND: [eventOrganizerScopeWhere(scope)]` from the deleteMany write -> exit 1, "Tests:       1 failed, 81 passed, 82 total".
- Restored -> both specs exit 0, "Tests:       100 passed, 100 total".

## Not run in the cloud environment
- Canonical Docker backend verification (no daemon), full ci-local-gates.sh, full backend jest/coverage.

## Decisions needed from the CTO
- none. (Optional: reserve a clause id if you want the class check below as a gate.)

## LESSONS
- anomaly: a repair added `as any` casts to a spec and eslint passed | instance fix: 5dafc2baf (typed object, declared mock method) |
  tool cause: backend/eslint.config.mjs:29 sets '@typescript-eslint/no-explicit-any' to 'off' (all backend files), and no ratchet counts
  casts on added lines | class check: NOT added - a new ci-local-gates step needs a clause id and none was reserved for this task;
  proposed: an added-lines suppression scan (as any|as unknown as|eslint-disable|ts-ignore) on BASE..HEAD | proof: n/a.
- anomaly: the RULES.md backend typecheck at 6656 MB died with V8 heap OOM (exit 134) | instance fix: re-ran at 11000 MB -> exit 0 |
  tool cause: docs/evidence/cloud-tasks/RULES.md (Installing bullet) pins 6656 MB | class check: none (doc on the briefs branch, not mine to edit) |
  proof: both exits above. Coordinator: raise the brief's figure or tell workers to retry at 11000 MB when the host has >= 12 GB free.
