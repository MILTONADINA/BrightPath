REPAIR draft-889-repair: 0 blockers fixed, 1 should-fix fixed, 0 left; decisions needed: record "CTO ruling 2026-12-18" (FR-008 exit replay) in feature 16 or an owner-decision file (verdict note 3; cited at employment-exit-fence.helper.ts:111, employment-transition.service.ts:73, feature-16-exit-replay-row.spec.ts:2)

DELIVER: feature/b80-cloud7-repair-draft-889-repair-20261218 (BASE feature/b80-cloud7-repair-draft-889-20261218 @ 74faa0530)
Head SHA: the commit that adds this file (see `git log -1` on the branch).

## What changed
- should-fix 1 (tenant predicate of the prior-instant read unpinned): backend/src/staff/feature-16-exit-replay-row.spec.ts, one new row.
  It seeds an OTHER_TENANT hr_exit_transitions row with the same intent id and reason and a later same-day instant (23:00),
  runs the real trigger with a tenant-wide scope (so requiredOrganizationRecordScopeWhere returns `{}`) at NOW_1 and NOW_2,
  and asserts: first = effected/fenced at NOW_1, retry equals first, exactly one row for this tenant, the foreign row untouched.
  No product code changed.
- Other instances of the class on the branch: every other `tenant_id` predicate the range adds was mutated (deleted) one at a time
  against `jest src/staff/feature-16 src/staff/employment-transition` (64 tests):
  - employment-exit-fence.helper.ts:61 (staff lookup) -> `3 failed, 61 passed`
  - employment-exit-fence.helper.ts:162 (other scheduled exit) -> `1 failed, 63 passed`
  - employment-transition-contract.helper.ts:24 / :35 -> `1 failed, 63 passed` each
  All restored by cp; all pinned already.
- Notes 2 and 4: no action needed (as the verdict says). Note 3: decision above.

## Commands (last lines)
- `npx jest src/staff/feature-16-exit-replay-row.spec.ts` -> exit 0, `Tests: 5 passed, 5 total`
- `npx jest --maxWorkers=3 src/staff` -> exit 0, `Tests: 1929 passed, 1929 total` (258 suites; verdict had 1928 + this row)
- `node scripts/check-spec-traceability.mjs` -> exit 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> exit 0
- backend tsc: not re-run; the change is one spec file and backend/tsconfig.json excludes `**/*.spec.ts`.

## Mutation proof
- M4 (verdict's surviving mutant): `tenant_id: input.tenantId` removed from the prior-instant `findFirst` in employment-exit-fence.helper.ts
  -> `jest src/staff/feature-16-exit-replay-row.spec.ts` exit 1, `Tests: 1 failed, 4 passed, 5 total`;
  restored by cp, `cmp` equal -> `Tests: 5 passed, 5 total`. `git status` shows only the spec change.

## Could not run here
- Canonical Docker backend battery (no Docker daemon); full ci-local-gates.sh.

## LESSONS
- anomaly: a repair added a tenant-scoped read whose tenant predicate no test pinned
  | instance fix: foreign-tenant same-intent row in the replay spec (above)
  | tool cause: the in-memory store's `matches()` (feature-16-exit-replay-row.spec.ts:42) only checks the predicates a query names, so a store that never holds a foreign row cannot notice a dropped tenant predicate
  | class check: per-predicate deletion sweep over every `tenant_id` the range adds (scripted, results above); a standing gate for it would need a reserved clause id, not given to this task
  | proof: M4 above fails with the new row and survived without it (verdict: `1928 passed`)
