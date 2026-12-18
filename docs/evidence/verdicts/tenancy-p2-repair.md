VERDICT: ACCEPT — both code findings of verdict tenancy-p2 (alumni cancel on legacy NULL-tenant rows; unchecked OTP mirror stamp) are repaired, fail closed and are mutation-proven; the CTO decision of finding 2 is still open but needs no code.

Branch feature/b80-cloud7-repair-tenancy-p2-20261218 @ dc59821ca, BASE 3cb2ce2e9d (merge-base with origin/dev; ancestor). Repair range 7d8fec1d8..dc59821ca: 4 commits, 8 files (5 backend specs/helpers + 2 new specs + report). No schema, controller, DTO, gate, floor, baseline or spec-clause change.

## Old findings (verdict tenancy-p2)
1. alumni cancel (blocker) — REPAIRED. alumni-event-registration-scope.helper.ts:90 now writes `where: { id, alumni_events: { tenant_id } }`, the parent-relation predicate the read proved, as the verdict asked.
   - alumni_event_registrations.event_id is required and alumni_events.tenant_id is NOT NULL (schema.prisma:683,690,704), so the write is always tenant-bound.
   - New alumni-event-registration-scope.helper.spec.ts uses a where-honouring fake (in-memory-where `matches`, which models nested relation objects and OR) with a NULL-tenant row: owner cancels; another tenant gets 404 and the row is untouched; the write's own WHERE never matches another tenant's row (P2025).
   - alumni.service.spec.ts:1283 expectation re-targeted, not deleted.
2. notification-preferences (CTO decision) — unchanged and still correct; still needs the owner/CTO confirmation the old report asked for. No code needed.
3. OTP mirror stamp (should-fix) — REPAIRED. misc-auth-otp-challenge-write.helper.ts:72-83: `updateMany({ id, OR: [{ tenant_id }, { tenant_id: null }] })`, then `count !== 1` throws ForbiddenException inside the same `prisma.$transaction`, so the consumed code and the user_phone_verifications insert roll back.
   - New misc-auth-otp-challenge-write.helper.spec.ts fakes commit-on-resolve transaction semantics: owner row stamped; legacy NULL row stamped; other-tenant row → 403, code still unverified, no audit row.
   - Two existing doubles now resolve `{ count: 1 }` like Prisma (re-targeted, no assertion removed).
4–6. Notes; no action needed. Baseline unchanged (checker below).

## New findings
1. note (CTO awareness): a user whose public_users mirror row is bound to a different tenant now gets 403 on phone verification where BASE (pre-p2) stamped the row by id. Mirror rows are created tenant-bound (identity-invitation-accept-user-mirror.helper.ts:35-59, staff-identity-attachment.helper.ts:25,40), so this is the fail-closed option verdict tenancy-p2 offered, not a regression of a supported path.
2. note: the fail-closed rollback leaves the OTP code reusable after a 403; attempts are still bounded by the existing rate limit around the challenge (unchanged).
3. note: test constant `USER = '…0000000000u1'` is not a hex UUID; harmless in a fake, would fail a real `@db.Uuid` column.

## Commands (exit; last line)
- jest, 5 specs (2 new + 3 changed): exit 0 `Tests: 104 passed, 104 total`
- `node scripts/check-tenancy-invariants.mjs` exit 0 `tenancy invariants: 506 findings (TENANCY-001=499, TENANCY-002=7); 184 current / 184 recorded identities; … 9267 tenant-scoped calls scanned`; `--selftest` exit 0
- `node scripts/check-spec-traceability.mjs` exit 0 `PASS`
- eslint on the 7 changed backend files: exit 0, 0 errors
- `prisma generate` (branch schema) then `NODE_OPTIONS=--max-old-space-size=8192 tsc --noEmit -p tsconfig.json`: exit 0, no output
- Diff read: no suppression, no `as any`, no floor/baseline line, no deleted assertion.

## My mutation proofs (saved copy → sed → jest → cp back; `git status --short` clean after, tree ends 6/6 green)
- M1 alumni write back to `{ id, tenant_id: tenantId }`: `2 failed, 1 passed, 3 total`.
- M2 alumni write unscoped `{ id }`: `1 failed, 2 passed, 3 total`.
- M3 OTP `if (stamped.count !== 1)` → `if (false)`: `1 failed, 2 passed, 3 total`.
- M4 OTP OR → `tenant_id: tenantId` only (drops legacy NULL): `1 failed, 2 passed, 3 total`.
- M5 OTP OR removed (stamp by id only): `1 failed, 2 passed, 3 total`.
- Restored: both new specs `Tests: 6 passed, 6 total` exit 0.

## Collisions
No clause id or gate number added; nothing to collide.

## Not run here
canonical-backend-verification (Docker) and the coverage gate, full backend jest, ci-local-gates.sh, a real Postgres run of the two repaired writes (proved with where-honouring fakes).
