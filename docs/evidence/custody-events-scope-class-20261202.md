# Custody events scope class (gates [60] and [72]) — 2026-12-02

Branch: fix/custody-events-scope-class-20261202, from dev 3807509eab.
Scope: ADR-012 F18 native custody audit table versus feature 14 FR-014.

## Round 2 (job 20261202-194213-hermes-custody-events-scope-class-r2)

Scope of round 2: close the round-1 refusal (the migration refused to apply while a tenant-less row existed), the gate [62] allow-list gap, and make the contract complete for CTO review. Round 1 text below is kept as history; where round 2 differs, round 2 governs.

### Result (round 2)

- Migration: the refusal is replaced by a move. A tenant-less row is copied to `native_session_custody_unscoped_events` with its id, session, event, outcome, actor class and occurred_at, then deleted from `native_session_custody_events` while that table's append-only trigger is disabled for that one DELETE. A pre-check fails before anything moves for any row that is neither a platform actor event (has a user) nor a refused presenter (no user, REJECTED), naming the count and the ids.
- Gate [73]: `SECTION [73]: PASS` (static DISABLE TRIGGER / ENABLE TRIGGER are not in the reviewed DDL list; the checker tracks trigger state by name).
- Gate [62]: `SECTION [62]: PASS` (after one allow-list entry, `PLATFORM_CONTROL_PLANE`, and the `ALLOWLIST_SIZE` / `ALLOWLIST_SHA256` pins were updated).
- Gate [60]: `SECTION [60]: PASS`.
- Gate [47]: `SECTION [47]: PASS`.
- Gate [72]: `SECTION [72]: FAIL`, and the only new finding is `NEW   FR-014 CLOSED_CLASS_CONTRACT_UNREVIEWED native_session_custody_unscoped_events - CONTROL_PLANE declared in 20261202120000_native_session_custody_tenant_scope.sql without an independently reviewed authorization contract`. This is expected: the CTO records the review. During round 2 an intermediate header layout produced `MISSING_TENANT_WITHOUT_CLOSED_CLASS`; the `-- Scope classes` block was restored and the finding cleared.

### Changes (round 2)

- `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql`: rewritten. The refusal DO block is replaced by a pre-check DO block, the unscoped table is created before the move, then the move (INSERT ... SELECT, static DISABLE/DELETE/ENABLE TRIGGER), an assertion DO block (guard enabled, no NULL-tenant row left), then the NOT NULL and presenter CHECK change. Header and restore note updated.
- `supabase/migrations/tests/native_session_custody_tenant_move.test.mjs` (new, 2 test groups, 8 subtests): replays to the predecessor, seeds tenant-bound, platform-actor and refused-presenter rows with fixed ids and occurred_at, applies the migration, asserts ids, occurred_at and counts, NOT NULL, the guard enabled again (`tgenabled = 'O'`), and UPDATE/DELETE/TRUNCATE refused on both tables. A second group asserts a stranded row fails the migration with its count and id and that nothing is dropped.
- `scripts/run-migration-regression-gate.sh`: `MINIMUM_MIGRATION_FILES` 183 to 184; the new test file added to the required list.
- `scripts/r122-verification-wiring.test.mjs`: file-count pin and `MINIMUM_MIGRATION_FILES` pin 183 to 184.
- `scripts/migration-review-declarations.json`: restore note for `20261202120000` rewritten (moves rows, no longer refuses); scope entry for `native_session_custody_unscoped_events` added. The generator (`scripts/add-migration-review-declarations.mjs`) rewrote the header block.
- `scripts/migration-rls-control-plane-allowlist.json`: one entry, `native_session_custody_unscoped_events`, class `PLATFORM_CONTROL_PLANE`.
- `scripts/check-migration-rls.mjs`: `ALLOWLIST_SIZE` 121 to 122; `ALLOWLIST_SHA256` to `4def800c9689837568d62598599aaf5abe99920c08163b7872c96162e59da1fa`. The method reproduces the HEAD pin exactly (`head size 121 sha d2032763...`) before the change.
- `docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md`: rewritten for review (writers with file:line, readers, grants, RLS, guards, personal data, retention and erasure, must-never-hold). Review status still NOT INDEPENDENTLY REVIEWED.
- `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`: one sentence added to the Normative text of INV-TENANCY-032 (the move). No new id reserved, because the move implements that clause.
- Not changed: `backend/openapi.json`, SDKs, controllers, DTOs, `migration-review-baseline.json`, `domain-persistence-contract-baseline.json`, any existing migration, `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`.

### Verification (round 2, command and result line, this session)

- Section [73] before the move (first run of the job's command, pre-change): `SECTION [73]: PASS (script ...)`.
- Move test, red before the migration change (first run): log line `✖ the migration applies, moving the tenant-less rows instead of refusing (11.652292ms)`; the run was cut by the tool timeout after that subtest, and the second group had not run yet.
- Move test, green (after the change): `ℹ tests 8` / `ℹ pass 8` / `ℹ fail 0`, `exit=0`.
- Mutation (the move's INSERT and DELETE replaced by `WHERE false`, so nothing moves; the file applied to a copy in place, then restored with `cp` from a backup and `cmp`-identical): `ℹ tests 8` / `ℹ pass 1` / `ℹ fail 7`, with `✖ the migration applies, moving the tenant-less rows instead of refusing (9.278958ms)`. Note: `git show HEAD:` cannot restore this file, because the new version is not yet committed; the backup was used.
- Move test after restore: `ℹ pass 8`, `ℹ fail 0`, `exit=0`.
- Existing tenant-scope replay test: `ℹ tests 9` / `ℹ pass 9` / `ℹ fail 0`.
- Gate [62]: `PASS: migration RLS lint — 1458 public tables in 706 migrations, 122 control-plane exemptions, 0 baselined violations`; `SECTION [62]: PASS`.
- Gate [73]: `SECTION [73]: PASS`.
- Gate [47]: `SECTION [47]: PASS`.
- Gate [60]: `SECTION [60]: PASS`.
- Gate [72]: see Result above (one new finding, `SECTION [72]: FAIL`).
- `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit; echo rc=$?`: `rc=0`.
- Jest, focused (`--runInBand --testPathPatterns 'adr012-f18|native-custody|native-session|gdpr-erasure|staff-offboarding'`): `Test Suites: 13 passed, 13 total`, `Tests:       144 passed, 144 total`, `rc=0`.
- `node scripts/check-backend-jest-mount-scope.mjs | tail -1`: `PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node scripts/check-portal-orphan-tests.mjs apps/portal/src | tail -3`: `PASS: 6709 backend suites — 0 orphans`, `PASS: 612 Flutter test files — 0 orphans`, `rc=0`.
- `node --test scripts/r122-verification-wiring.test.mjs`: `ℹ pass 48` / `ℹ fail 0`, `rc=0`.
- `npx prisma generate` (backend): `✔ Generated Prisma Client (v7.10.0)`, `prisma_rc=0`.
- Prettier: the new test file `All matched files use Prettier code style!` after `prettier --write` on that file only. `scripts/check-migration-rls.mjs` and `scripts/r122-verification-wiring.test.mjs` fail `prettier --check` at HEAD as well (checked on the `git show HEAD:` copies), so they were not reformatted.
- ESLint: not runnable for `.mjs` here. `eslint --max-warnings=0` exits 2 with `Oops! Something went wrong!`, and the repo has no `eslint.config.*`. Not verified.

### Open items (round 2)

1. Class for the unscoped table: the header declares `CONTROL_PLANE`, and the allow-list entry uses `PLATFORM_CONTROL_PLANE`, the class the other `CONTROL_PLANE` tables use. `IDENTITY_CONTROL_PLANE` was not used, because the TypeScript classifier does not accept it (`backend/src/common/graph-domain-persistence-policy-helper.ts`, the closed list at lines 29-39). CTO to confirm.
2. The allow-list entry and the pin change: the job's general rule forbids new allow-list entries, while step 3 asks for this one. The step-3 instruction was followed; CTO to confirm.
3. Gate [72] review: the CTO records the independent review and `REVIEWED_CLOSED_CATALOGUE_CONTRACTS` entry. Not done here.
4. Erasure and retention (NATIVE-CUSTODY-UNSCOPED-CONTRACT.md section 6): a retained `user_id` in an append-only table against GDPR erasure is a legal and owner decision (LB-08); the retention period is undecided.
5. Existing NULL-tenant rows in a real database: unknown. The migration now moves them; applying it anywhere is the owner's runbook, not this job.
6. Test-count floors (`MINIMUM_MIGRATION_TESTS=882`, `MINIMUM_PORTABLE_MIGRATION_TESTS=831`) were left as they are: they are minimums and the new file adds 8 tests. The full migration regression gate was not run (load limit), so the portable count was not re-measured.
7. `backend/openapi.json` and the SDKs were not regenerated (no controller or DTO changed).

## Round 1 (superseded where round 2 differs)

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

## Round 3 (two existing migration tests failed in the batch tree)

Both failures reproduced on this branch. The migration `20261202120000` was NOT changed in its SQL; only its comment header and the restore note changed.

### 1. native_session_custody_actor_classes.test.mjs (commit 00da5b2da5)

Cause: the test inserted `tenant_id NULL` rows into `native_session_custody_events`. Since the split that table is tenant-bound, so the inserts failed (`null value in column "tenant_id" ... violates not-null constraint`) and the UPDATE/DELETE/TRUNCATE probes found no row. Reading the migration showed no guarantee weakened: the unscoped table carries its own `actor_check`, `admin_actor_check`, replay/indeterminate/presenter checks, the append-only triggers, RLS, the deny policy and the same grants. So the test was extended, not the migration.

Changed assertions (none deleted or loosened; each now holds on both tables):
- "every actor class admitted before is still admitted": NATIVE_SESSION_HOLDER, SESSION_OWNER and IDENTITY_PROVIDER rows are admitted in the tenant table (with a tenant) and in the unscoped table (with a user). CAPABILITY_PRESENTER REJECTED is admitted in the unscoped table, and the tenant table now refuses it (`native_session_custody_events_presenter_check`). Reason: a refused presenter has no tenant, so it moved.
- "the two new classes record only an accepted device-session revoke": run on both tables; the refusal must name `<table>_admin_actor_check`.
- "the actor set stays closed": run on both tables; the refusal must name `<table>_actor_check`.
- new test "the split itself": the tenant table refuses a NULL tenant_id; the unscoped table has no tenant_id column.
- "append-only, RLS, policy and grants are unchanged": run on both tables (rows asserted present first so the row guard is exercised), including the deny policy, the grants and the two trigger names.
Mutation: `admin_actor_check` removed from the unscoped table in the migration, then restored with `git show HEAD:<path>`: the test failed `native_session_custody_unscoped_events TENANT_ADMINISTRATOR DEVICE_SESSION_REVOKE REJECTED` (`ℹ pass 5` / `ℹ fail 1`). Restored: `ℹ pass 6` / `ℹ fail 0`.

### 2. restore_note_dependencies.test.mjs (commit ce4fbd2da8)

Rule R5 (`scripts/check-restore-note-dependencies.mjs`): a note whose reversal removes a table must contain a sentence with "export" and "rows" or "tables". The note for `20261202120000` removed the unscoped table but said to export only "them". It now gives the reversal in order: export the rows of `native_session_custody_unscoped_events`; make `tenant_id` nullable again, restore the earlier presenter CHECK and the earlier `bp_native_session_custody_on_delete()`; insert the exported rows back into `native_session_custody_events` with a NULL tenant_id and their own id and occurred_at (the append-only guard refuses only UPDATE, DELETE and TRUNCATE); then remove the two triggers, `bp_native_session_custody_unscoped_guard()` and the table. The migration header paragraph was updated the same way and the generated block regenerated with `node scripts/add-migration-review-declarations.mjs`.

### 3. Full migration regression gate
- `bash scripts/run-migration-regression-gate.sh` (twice, load from other jobs): the portable part printed no failure; the mandatory real-PostgreSQL part FAILED: `FAIL: production finance-writer call-graph PostgreSQL proof (exit 1, 0/0 passed, floor 21)` with `Transaction API error: A commit cannot be executed on an expired transaction. The timeout for this transaction was 10000 ms` (2 of 21 tests, in `finance-writer-callgraph.postgres.integration.spec.ts`, a finance spec this change does not touch). Probably load; NOT PROVEN (not re-run).
- Because the script prints its numbers only at the end, the portable part was run from a scratch copy of the script with only the real-PostgreSQL call skipped (`cd` fixed to the repo): `PASS: migration regressions (184 files, 994/994 portable/PGlite tests; real PostgreSQL separately floored)`. MINIMUM_MIGRATION_FILES (184) and MINIMUM_PORTABLE_MIGRATION_TESTS (831) were not changed.

### 4. Other checks
- `INV-TENANCY-032` had no **Falsified by** / **Enforced by** fields, so `node scripts/check-spec-traceability.mjs` failed. Both added; it now ends `392 clauses, 104 gates, 379 mechanical, 13 PROCESS, 0 UNENFORCED, 392 falsifiable / 0 not, 392 justified`.
- `node scripts/check-spec-traceability.mjs | tail -1` after putting the INV-TENANCY-032 fields in canonical order (Applies, Normative, Falsified by, Why, Enforced by) and naming the migration tests under the gate runner: `PASS`.
- `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit; echo rc=$?`: `rc=0`.
- `npx jest --runInBand --testPathPatterns 'adr012-f18|native-custody|native-session|gdpr-erasure|staff-offboarding'`: `Tests:       144 passed, 144 total` (`Test Suites: 13 passed, 13 total`).
- `node --test scripts/r122-verification-wiring.test.mjs`: `ℹ pass 48` / `ℹ fail 0`.
- `node scripts/check-backend-jest-mount-scope.mjs | tail -1`: `PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)`. Orphans: `PASS: 6709 backend suites — 0 orphans`. gitleaks: `no leaks found`.
- No controller, DTO, openapi.json or SDK changed.

### NOT_PROVEN (round 3)
- Real-PostgreSQL part of the gate (failed under load, above).
- Prettier: the changed test file was not prettier-clean before this round either (checked on the a77bf3d69a version); not reformatted.

## Round 4 (review P1: lock the source table before copying)

Finding: a tenant-less custody event could commit after the INSERT ... SELECT snapshot and before the trigger-disabling ALTER TABLE took its lock; at READ COMMITTED the DELETE takes a newer snapshot and removes the uncopied row, and both assertions still pass.

Fix: `20261202120000_native_session_custody_tenant_scope.sql` now runs `LOCK TABLE public.native_session_custody_events IN ACCESS EXCLUSIVE MODE;` as the second top-level statement (right after BEGIN, before the pre-check), held until COMMIT. Mode chosen: ACCESS EXCLUSIVE. It blocks INSERT, UPDATE, DELETE (and SELECT); the later ALTER TABLE statements take ACCESS EXCLUSIVE on the same table anyway, so taking it first avoids a lock upgrade and its deadlock risk. It is a static top-level statement, which INV-TENANCY-030 allows (it forbids only dynamic DDL in DO/EXECUTE). Header text updated; the generated restore note is unchanged (it does not describe locking), so the declarations JSON is unchanged.

Test (native_session_custody_tenant_move.test.mjs, new case): replay to the predecessor, split the migration into top-level statements, run them one at a time; assert statement 2 is the static LOCK, assert via pg_locks an AccessExclusiveLock, granted, held by the current backend, before the first statement that reads the table and immediately before the DELETE, and that COMMIT releases it. PGlite has one connection, so this proves the lock, not a race.

Mutation: LOCK line removed -> `AssertionError [ERR_ASSERTION]: the lock is the second top-level statement, static, before anything reads the table`, `ℹ pass 8` / `ℹ fail 1`. Restored: `ℹ pass 9` / `ℹ fail 0`.

Results: scope test 9/0, move test 9/0, actor_classes 6/0, restore_note_dependencies 7/0 (node --test). Sections 73, 62 PASS; 72 FAIL only on the known NEW FR-014 CLOSED_CLASS_CONTRACT_UNREVIEWED native_session_custody_unscoped_events (NOT_PROVEN item 2 above). `bash scripts/run-migration-regression-gate.sh`: `PASS: migration regressions (184 files, 995/995 portable/PGlite tests; real PostgreSQL separately floored)`, PostgreSQL part ran and passed (finance-writer 21/21, guarded-history 241/241). MINIMUM_MIGRATION_FILES and the 831 floor unchanged: file count is unchanged and 831 is a floor, not an exact pin.

NOT_PROVEN / open: `jest -c jest.repo-contract.config.js`: `Tests: 26 failed, 320 passed, 346 total`. All 26 are in fr-016-recovery-revocation / fr-016-recovery-followups pglite runners, which do not load this migration (they stub native_session_custody_events themselves); with HEAD's migration restored the same two suites gave `Tests: 26 failed, 5 passed, 31 total`, so not caused by this change; cause not investigated. Prettier flags the move test file (it was not clean before this round); not reformatted. No controller, DTO, openapi.json or SDK changed.
