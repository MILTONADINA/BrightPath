REPAIR tenancy-p2: 1 blockers fixed, 1 should-fix fixed, 1 left (finding 2 needs a CTO decision; its code already fails closed and is unchanged); decisions needed: (1) confirm tenant-less notification-preference sessions see only tenant-less rows (403 on tenant-bound); (2) accept OTP stamping a caller's own NULL-tenant public_users row, or order a backfill and then go strict; (3) a PLATFORM capability for finance/credit-note-apply.helper.ts:122 (not sanctioned as global)

DELIVER feature/b80-cloud7-repair-tenancy-p2-20261218; BASE 7d8fec1d8 (tip of feature/b80-cloud8-ten-partition-2-20261218, verified). Code head 9c0ad95ad; this report is the next commit.

## What changed
- Finding 1 (blocker) backend/src/alumni/alumni-event-registration-scope.helper.ts: the cancel write is now `where: { id, alumni_events: { tenant_id } }`. It repeats the parent-event tenant the read proved. It no longer uses the row's own nullable, never-backfilled column, the same pattern tenancy-p1 uses for alumni_employment. The owner can again cancel a legacy NULL-tenant row. New spec alumni-event-registration-scope.helper.spec.ts (where-honouring fake, P2025 on a miss) covers 3 cases: the owner cancels a NULL-tenant row; a foreign tenant gets a 404 and the row is untouched; the write WHERE alone never matches another tenant's row. alumni.service.spec.ts is re-targeted to the new WHERE.
- Finding 3 (should-fix) backend/src/misc/misc-auth-otp-challenge-write.helper.ts: the stamp WHERE is now `{ id: userId, OR: [{ tenant_id }, { tenant_id: null }] }`, and `count !== 1` throws ForbiddenException inside the transaction. On a miss the consumed code and the audit row roll back, so a success with phone_verified_at unset can no longer happen. The owner and legacy NULL rows behave as on BASE. A row bound to another tenant is never written. New spec misc-auth-otp-challenge-write.helper.spec.ts uses a where-honouring fake whose transaction commits only on resolve (owner / NULL / foreign). Two spec fakes now resolve updateMany as `{ count: 1 }` like Prisma: misc-auth-otp-challenge.service.spec.ts and misc-auth-otp-code-digest.spec.ts.
- Finding 2: not changed (the verdict found the code correct and fail-closed). It is decision (1).
- Sweep of the same class: these partition-2 writes are on nullable tenant_id: user_sessions, idempotency_keys, notifications, notification_preferences, profiles. Each one either matches a row created with the same tenant, or follows a read that already filters on it. No other legacy-NULL regression. The rest are on NOT NULL columns.

## Commands (last lines)
- node scripts/check-tenancy-invariants.mjs → `506 findings (TENANCY-001=499, TENANCY-002=7); 184 current / 184 recorded identities; ... 9267 tenant-scoped calls scanned` exit 0
- node scripts/check-tenancy-invariants.mjs --selftest → `selftest OK: 38 probe and ratchet cases hold` exit 0
- node scripts/check-spec-traceability.mjs → `PASS` exit 0; bash -n scripts/ci-local-gates.sh → exit 0
- jest --runTestsByPath <66 specs: those the branch changed + every spec that names a changed source basename> → `Tests: 1065 passed, 1065 total` exit 0
- jest src/misc → `Tests: 589 passed, 589 total`; eslint <7 changed backend files> → exit 0
- NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json → exit 0
- Suppression grep over the diff → none. No floor, gate, baseline or clause touched. No god-file over its cap (helpers are 109 and 89 lines).

## Mutation proofs
- Cancel WHERE restored to the branch's `{ id, tenant_id }` → `2 failed, 1 passed`. Changed to `{ id }` → `1 failed, 2 passed`. Restored → `3 passed`.
- OTP helper restored to the branch version → `2 failed, 1 passed` (the NULL row and the foreign-row rollback). count check weakened to `> 1` → `1 failed, 2 passed`. Restored → `18 passed` (src/misc/misc-auth-otp-challenge*).

## Not run in the cloud
canonical-backend-verification (needs Docker), the full ci-local-gates.sh, the full backend jest/coverage run, and a real Postgres P2025 / rollback run. Both findings were proven only with where-honouring fakes.

## Notes
- The merge conflict with tenancy-p0/p1 in tenancy-invariants-baseline.json is mechanical (verdict note 6). This branch does not touch that file.
- No clause ids or gate numbers were added, so there are no collisions.
- The OR-with-null predicate passes the tenancy checker only because a `tenant_id` key counts as a scope whatever its value. That is acceptable here, since the row is the caller's own. A reviewer may want the checker to treat `tenant_id: null` inside OR as a scope only when it is paired with a tenant branch.

## LESSONS
- backend `npm ci --workspaces=false` fails with EUSAGE: lockfile missing chokidar@4.0.3 / readdirp@4.1.2 | used the RULES root pnpm install (exit 0) | backend/package-lock.json is out of sync with backend/package.json; RULES.md install line assumes it is in sync | class check: run `npm ci --dry-run` in CI on backend/ (not added: no clause id reserved) | proof: npm error log above, pnpm Done in 59.7s
- tsc with 6656 MB heap OOMs (exit 134) | reran with 10240 MB, exit 0 | RULES.md backend typecheck line sets a heap too small for the current program | class check: none added (CTO owns RULES.md) | proof: FATAL heap OOM, then exit 0
- bare `updateMany: jest.fn()` resolves undefined, which Prisma never does, so a count check crashes specs | the fakes now resolve { count: 1 } | spec fakes that do not model the write's result shape | class check: run every spec that names a changed source basename, not just its own spec (caught misc-auth-otp-code-digest) | proof: 1 failed → 252 passed
