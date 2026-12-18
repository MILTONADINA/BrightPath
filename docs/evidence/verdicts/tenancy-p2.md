VERDICT: FIX — most of the 23 removals are sound, but alumni-event-registration-scope.helper.ts now refuses to cancel legacy registrations whose own tenant_id is NULL, a behaviour regression that is mislabelled as a restructure.

Branch feature/b80-cloud8-ten-partition-2-20261218 @ 7d8fec1d8, BASE 3cb2ce2e9d (ancestor: yes). 3 commits, 42 files, no schema/controller/DTO/gate/spec-clause change.

## Findings
1. backend/src/alumni/alumni-event-registration-scope.helper.ts:86 (blocker). The cancel update changed from `{ id }` to `{ id, tenant_id: tenantId }`.
   - alumni_event_registrations.tenant_id is `String?`. It was added by 20260321000002_add_tenant_id_to_fk_tables.sql:12 with no backfill, and no migration sets it.
   - The preceding findFirst (:73-82) proves scope through the `alumni` and `alumni_events` relations, not the row's own column. A legacy row with NULL tenant_id therefore passes the read and then fails the write with P2025.
   - tenancy-p0 (alumni-registration.helper.ts) and tenancy-p1 (alumni-employment.helper.ts) both deliberately use the relation predicate for exactly this reason.
   - Fix: `where: { id: registrationId, alumni_events: { tenant_id: tenantId } }`, plus a test with a NULL-tenant row.
   - Evidence: a throwaway spec (not committed) with a fake that honours `where` (in-memory-where.matches) and a legacy row {tenant_id:null}. Branch helper → `Tests: 1 failed, 1 total` (P2025). BASE helper → `Tests: 1 passed, 1 total`.
2. users-notification-preferences.service.ts (should-fix: needs a CTO decision; the code is correct). This is the one "real fix". It is a behaviour change, not a restructure. A session without tenant_id now reads and writes only tenant-less rows (profiles and prefs `tenant_id: tenantId ?? null`). A tenant-bound row now gives 403 instead of being updated. The only caller is the self-service controller (users-notification-preferences.controller.ts:59, user.sub/user.tenant_id), so this closes a cross-tenant read and write for tenant-less sessions. It fails closed. Three negatives were added, and the old "legacy upsert" test is re-targeted, not dropped. The report itself asks for the owner to confirm it (decision 2).
3. misc-auth-otp-challenge-write.helper.ts:67 (should-fix). `public_users.updateMany({ id, tenant_id: tenantId })`: public_users.tenant_id is `String?`, and the count is not checked. For a user whose public_users row has NULL or another tenant_id, the OTP is consumed and user_phone_verifications is written, but phone_verified_at is silently not set. Before, it was set. Either prove that every tenant user's mirror row carries its tenant_id, or check `count === 1` and fail closed.
4. Restructures verified behaviour-preserving (note):
   - transport-stats.helper.ts: routeWhere is inlined (identical object, :54).
   - platform-settings-json.service.ts: `tenant_id: null` matches the global findFirst predicate.
   - api-replay: the row was created with `tenant_id: binding.tenantId` (:137).
   - mfa-session-proof: the read already filters user_id and tenant_id.
   - medical-records sweep: pinned to `row.tenant_id`, which is NOT NULL.
   - notification-delivery: tenantId comes from the saved row.
   - recruitment and ict: organization from the proven offer/change.
   - The others follow a tenant-scoped read of a NOT NULL tenant_id column.
5. Baseline (note). The diff has 23 `-` lines and 0 `+` lines. The pin, allowlist and gates are untouched. Checker: `506 findings (TENANCY-001=499, TENANCY-002=7); 184 current / 184 recorded identities` (exit 0). No sanctioned-global entry was added.
   Of the 4 global candidates the report lists, finance/credit-note-apply.helper.ts:122 is not truly global-safe: assertPlatformAdminCaller authorises by the role label platform_admin/super_admin in user_roles of any tenant (pre-existing). Do not sanction it; it needs a PLATFORM capability (the report's decision 1).
6. Merge (note). This branch conflicts with tenancy-p0 and tenancy-p1 only in tenancy-invariants-baseline.json. The conflict is mechanical.

## Commands (worktree at the branch tip)
- `node scripts/check-tenancy-invariants.mjs --selftest` → exit 0; `node scripts/check-tenancy-invariants.mjs` → `…184 current / 184 recorded identities; …9267 tenant-scoped calls scanned` exit 0
- `node scripts/check-spec-traceability.mjs` → exit 0; `bash -n scripts/ci-local-gates.sh` → exit 0
- `jest --maxWorkers=3 --runTestsByPath <62 specs: changed + every spec naming a changed source basename>` → `Tests: 1049 passed, 1049 total` exit 0
- `NODE_OPTIONS=--max-old-space-size=10240 tsc --noEmit -p tsconfig.json` → exit 0; `eslint <changed backend files>` → exit 0
- Suppression grep over the diff → none. The 3 removed expect() lines are re-targeted (counseling, rubrics, notification-prefs). No floor touched. No god-file over cap.

## My mutation proofs (break, then restore by copying the saved file back; the tree was clean afterwards)
- users-notification-preferences.service.ts: the profiles read lost `tenant_id: tenantId ?? null` → spec `1 failed, 13 passed`. Restored → `14 passed`.
- api-replay-intent-transaction.helper.ts: the COMPLETED update lost `tenant_id` → api-replay-fr-002.spec `1 failed, 3 passed`. Restored → `4 passed`.
- Finding 1 repro as above (branch fails, BASE passes).

## Collisions
No clause ids or gate numbers were added, so there is nothing to collide on.

## Not run here
canonical-backend-verification (Docker), the full ci-local-gates.sh, the full backend jest/coverage run, and a real Postgres P2025 run of finding 1 (it was shown with a where-honouring fake).
