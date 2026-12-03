# Custody events scope class (gates [60] and [72]) — 2026-12-02

Branch: fix/custody-events-scope-class-20261202, from dev 3807509eab.
Scope: ADR-012 F18 native custody audit table versus feature 14 FR-014.

## Result

- Gate [60] (migration replay vs Prisma): PASS.
- Gate [72] (feature 14 persistence contract): FAIL. One finding remains: CLOSED_CLASS_CONTRACT_UNREVIEWED for `native_session_custody_unscoped_events`. Closing it needs an independent review, recorded in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`. This change does not record one.
- Gate [73] (migration review, RLS-write checks, history append-only): PASS (after a fix described below).
- Gate [62] (migration RLS lint) and gate [47]: [62] FAIL; [47] PASS.
- Gate [62] fails on the same new table: it has no tenant_id and no entry in `scripts/migration-rls-control-plane-allowlist.json`. The job rules forbid a new allow-list entry, so none was added. Closing it needs the owner's authorization for that entry.

## Decision (FR-014 shape)

Option (a) was rejected. The tenant of a custody event cannot be derived later from its session or user:

- `supabase/migrations/20261129101000_native_session_custody_on_user_delete.sql` writes the custody row from `OLD.tenant_id` in the same statement that deletes the session and its user.
- `supabase/migrations/20261128171000_native_session_custody_events.sql` header: "a row must outlive the session and the account it describes".

Option (b) was built. Tenant-bound events stay in `native_session_custody_events`, with `tenant_id` NOT NULL. Tenant-less events (a platform actor's events, and refused capability presenters, which have no principal) move to `native_session_custody_unscoped_events`, a CONTROL_PLANE closed class with no tenant_id, no client grant, and append-only guards.

## Changes

- `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql` (new, forward only). It asserts there is no NULL-tenant row, sets tenant_id NOT NULL, replaces the presenter CHECK, creates the unscoped table with its CHECKs, index, guards, RLS, and deny policy, and replaces `bp_native_session_custody_on_delete()` to route by the deleted session's tenant. The migration file contains a comment block that `scripts/add-migration-review-declarations.mjs` generated from the restore note.
- `supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs` (new): replays the full chain and writes each event kind into the right table, checks the NOT NULL, the refusals, append-only and no-truncate for both tables, RLS and grants. Registered in `scripts/run-migration-regression-gate.sh` (REQUIRED_MIGRATION_FILES; MINIMUM_MIGRATION_FILES 182 to 183) and pinned in `scripts/r122-verification-wiring.test.mjs` (182 to 183).
- `backend/src/auth/native-custody-audit.helper.ts`: routes a tenant-less fact to the unscoped table.
- `backend/src/auth/native-custody-session-end.helper.ts`: `recordNativeSessionEnds` is now async and runs one statement per tenant scope the call can match: a string tenant runs the tenant table only, null runs the unscoped table only, an identity-wide end runs both.
- `backend/src/auth/adr012-f18-custody-audit.pglite-runner.cjs`: reads the union of both tables; actor-CHECK probes carry a tenant and user.
- `backend/prisma/schema.prisma`: models `native_session_custody_events` (tenant_id NOT NULL, relation to tenants), `native_session_custody_unscoped_events`, and the tenants back-relation. `npx prisma generate` ran.
- Unit specs updated for the new statement shape (no assertion deleted): `native-custody-audit.helper.spec.ts` (routing test added), `native-custody-session-end.helper.spec.ts`, `native-session.spec.ts` (fake store accepts the unscoped insert), `gdpr/gdpr-erasure.service.spec.ts` (10 statements), `staff/staff-offboarding.helper.spec.ts` (4 statements).
- `scripts/migration-review-declarations.json`: restore note for `20261202120000` (no semicolons: the generator refuses SQL-looking lines).
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: INV-TENANCY-032 (id reserved with reserve-inv.py).
- `docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md` (new): who writes and reads the unscoped table. Its status says NOT INDEPENDENTLY REVIEWED. The table is NOT in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`.

Not changed: `backend/openapi.json`, SDKs, controllers, DTOs (no controller or DTO changed), `domain-persistence-contract-baseline.json`, `migration-rls-control-plane-allowlist.json`, any existing migration.

## Verification (command and result line, this session)

- Replay test, red before the migration existed: `node --test supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs` printed `error: relation "public.native_session_custody_unscoped_events" does not exist`.
- Replay test, green: `node --test ...native_session_custody_tenant_scope.test.mjs` printed `ℹ tests 9` / `ℹ pass 9` / `ℹ fail 0`.
- Mutation (`ALTER COLUMN tenant_id SET NOT NULL` removed from a copy of the migration, then restored byte-identical): the same test printed `ℹ tests 9` / `ℹ pass 6` / `ℹ fail 3`.
- F18 suites: `npx jest -c jest.repo-contract.config.js --runInBand --testPathPatterns 'adr012-f18'` printed `Tests:       54 passed, 54 total`.
- Unit set: `npx jest --runInBand --testPathPatterns 'native-custody|native-session\.spec|session-tracking\.helper|gdpr-erasure\.service\.spec|staff-offboarding\.helper\.spec'` printed `Tests:       103 passed, 103 total`.
- Routing mutation (`if (fact.tenantId === null)` replaced by `if (false as boolean)` in a copy, then restored, `cmp` identical): `native-custody-audit\.helper\.spec` printed `Tests:       1 failed, 13 passed, 14 total`. After restore it printed `Tests:       14 passed, 14 total`.
- `cd backend && npx tsc -p tsconfig.build.json --noEmit`: `tsc_exit=0`.
- `npx prettier --check` on the seven changed backend files: `All matched files use Prettier code style!`, exit 0.
- `npx eslint --max-warnings=0` on the same seven files: `eslint_exit=0`.
- `node scripts/check-backend-jest-mount-scope.mjs | tail -1`: `PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3`: `PASS: 6709 backend suites — 0 orphans`.
- `node --test scripts/r122-verification-wiring.test.mjs`: `ℹ pass 48` / `ℹ fail 0`.
- `node scripts/check-migration-review.mjs`: `PASS: migration review - 947 reviewed tables, 0 baselined findings, 43 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks`.
- `node scripts/add-migration-review-declarations.mjs --check`: first run `FAIL: migration review declarations - 291 files, 1 differ`; after the restore-note fix and `node scripts/add-migration-review-declarations.mjs` (write), `PASS: migration review declarations - 291 files, 0 differ from scripts/migration-review-declarations.json`.
- Gate run (one command as specified, output tee'd to scratch), first run before the declarations fix: `SECTION [60]: PASS`, `SECTION [72]: FAIL`, `SECTION [73]: FAIL`, `SECTION [62]: FAIL`, `SECTION [47]: PASS`. The [73] failure was `not ok 28 - the reviewed declarations are present in the migrations (--check)`, caused by the semicolons in my restore note (generator refused it). Fixed as above.
- Gate run, final (same command, after the fix): `SECTION [60]: PASS`, `NEW   FR-014 CLOSED_CLASS_CONTRACT_UNREVIEWED native_session_custody_unscoped_events - CONTROL_PLANE declared in 20261202120000_native_session_custody_tenant_scope.sql without an independently reviewed authorization contract`, `SECTION [72]: FAIL`, `SECTION [73]: PASS`, `SECTION [62]: FAIL`, `SECTION [47]: PASS`.
- Gate [62] detail (first run): `new violation native_session_custody_unscoped_events: unclassified-no-tenant-id`.
- Side effect: the gate run rewrote `supabase/.temp/cli-latest` (Supabase CLI version cache, `v2.115.0` to `v3.5.0`). Restored with `git show HEAD:supabase/.temp/cli-latest > supabase/.temp/cli-latest`; not committed.

## NOT_PROVEN and open items

1. Existing NULL-tenant rows. The migration refuses to apply while `native_session_custody_events` holds one. An append-only table cannot move such rows and no row may be deleted, so an owner must decide how to preserve them. Whether any exist in any real database is unknown here.
2. Gate [72]: `native_session_custody_unscoped_events` needs an independent review recorded in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`, citing `docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md`. Not done: this change is not that review.
3. Gate [62]: the table needs an allow-list entry in `scripts/migration-rls-control-plane-allowlist.json`. Not added: the job rules forbid a new allow-list entry.
4. Class choice: CONTROL_PLANE was used, the same as the release-authority precedent. FR-014 also defines IDENTITY_CONTROL_PLANE for "authentication-ceremony and credential-binding state". The TypeScript classifier (`scope-class.helper.ts` / `graph-domain-persistence-policy-helper.ts`) does not know that class, so using it would fail gate [72] as UNKNOWN_SCOPE_CLASS. Whether the class should change is an owner decision.
5. The full canonical backend verification (`scripts/canonical-backend-verification.mjs`) and the full migration regression gate (`scripts/run-migration-regression-gate.sh`) were not run; the job limits load to focused suites. The replay test and F18 suites were run directly.
6. Other gate sections not in this job's list (for example the portal and Flutter gates) were not run.
7. `INV-TENANCY-032` is written in the spec with no test or traceability link. `scripts/check-spec-traceability.mjs` was not run.
8. Playwright, portal and Flutter suites: not run (out of scope; the job forbids them).
