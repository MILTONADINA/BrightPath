# Gate [73] part 6: checker precision, panel findings, guarded-history merge, gate closed (2026-11-27)

Scope: `scripts/check-migration-review.mjs` (gate `[73]`, clause `INV-TENANCY-030`,
feature 14 FR-007 / FR-014 / FR-015), the CTO decisions 1-5 of the part-6 task and the
independent review panel findings 6-10 (`~/Projects/BrightPath-runtime/evidence/gate73/panel-20261127.json`),
the merge of the guarded-history line (`w-gate-n-guard-1127`, four commits) and the final
state of the gate. Branch `fix/gate-n-migration-review-20261126`. All runs were local: the
checker, `node --test`, in-process PGlite whole-chain replays, and the repository's own
disposable PostgreSQL container inside the migration regression gate. No hosted database,
shared Supabase stack, push or deploy was used. Restore notes were not touched (a separate job).

## 1. Commits

| commit | decision |
|---|---|
| `0e1fbc0b09` | 1: `replay()` applies `ALTER TABLE ... RENAME [COLUMN]` and `DROP [COLUMN]` |
| `f5fab8244d` | 2 + 3: `audit_integrity_leases` `CONTROL_PLANE`; checked `IDENTITY_CONTROL_PLANE` class |
| `a631076f96` | 4: `DYNAMIC_DDL` flags only what the clause forbids |
| `19f764cfe4` | 5: reviewed dynamic role block pinned by file name and content |
| `5f939cefe4` | 6: population bound to `68076acae8`; `historyDebtCeiling` required |
| `f379cbab83` | 7: a non-conforming `.sql` name under `supabase/migrations/` is a problem |
| `fde1a3d215` | 8: `CREATE TABLE ... AS`, `... OF` and `... PARTITION OF` are reviewed |
| `5980bf2393` | 9: `RLS_WEAKENED`, judged on the end state after the whole file, on any table |
| `e1a4a5e339` | 10: three tables redeclared `PLATFORM_CATALOGUE` |
| `763e50639b` | merge of the guarded-history line (8 history tables, research delete fix) |
| `bd193110b5` | `INV-TENANCY-030` states the `RLS_WEAKENED` rule |
| `1ee6267629` | merge defect: duplicate version `20261127010000` resolved by renaming the incoming file |
| `0a65eca82c` | FR-015 tests follow the merged guards; gate [73] test floors raised |

Commits `0e1fbc0b09` to `fde1a3d215` were made by the earlier job in this clone (cut off by
a provider rate limit); their commit messages hold the proofs run then. This document
re-checks their end state with the runs in sections 8 and 9.

## 2. Decision 1: column renames

`commercial_offers.eligible_tenant_id` becomes `tenant_id` in `20261118160001`. `replay()`
now renames the column and every index or key holding it, and drops a dropped column with
its indexes. Fixtures `rename-to-scope` (no finding) and `rename-away-from-scope`
(`SCOPE_INVALID` for a rename away from and a drop of `tenant_id`).

## 3. Decisions 2 and 3: `CONTROL_PLANE` and `IDENTITY_CONTROL_PLANE`

`audit_integrity_leases` (`20261110124539_78_audit_integrity_lease_platform_receipts.sql`):
read and written only by `backend/src/audit/audit-integrity-pass.helper.ts` (raw
`INSERT ... ON CONFLICT` / `UPDATE` of the lease, from the cron route); RLS on, `REVOKE ALL`
from `anon, authenticated` (and from `PUBLIC` again in `20261118160000`), one deny-only policy.
Declared `CONTROL_PLANE`, owner `platform operations (feature 78)`.

The ten identity tables are declared `IDENTITY_CONTROL_PLANE` and the checker accepts the
class only when the replayed schema has RLS on, no policy admitting a row to `anon`,
`authenticated`, `public` or a role granted to one of them, no table privilege for them, and
the RLS allowlist lists the table with the same class; otherwise `IDENTITY_CLASS_EXPOSED` or
`SCOPE_INVALID` (fixture `identity-class`).

Facts per table, from one whole-chain PGlite replay of HEAD (`REPLAY files=681 failures=0`):

| table | RLS | policies (all in the chain) | grants to anon / authenticated / PUBLIC |
|---|---|---|---|
| auth_abuse_budgets | on | `auth_abuse_budgets_deny_direct` RESTRICTIVE ALL {anon,authenticated} false/false | none |
| auth_ceremonies | on | `auth_ceremonies_deny_direct` RESTRICTIVE ALL false/false | none |
| auth_ceremony_effects | on | `auth_ceremony_effects_deny_direct` RESTRICTIVE ALL false/false | none |
| auth_ceremony_events | on | `auth_ceremony_events_deny_direct` RESTRICTIVE ALL false/false | none |
| auth_mfa_code_receipts | on | `auth_mfa_code_receipts_deny_direct` RESTRICTIVE ALL false/false | none |
| auth_mfa_elevations | on | `auth_mfa_elevations_deny_direct` RESTRICTIVE ALL false/false | none |
| bff_ceremony_attempts | on | `bff_ceremony_attempts_deny_direct` PERMISSIVE ALL false/false | none |
| bff_ceremony_failures | on | `bff_ceremony_failures_deny_direct` PERMISSIVE ALL false/false | none |
| bff_ceremony_links | on | `bff_ceremony_links_deny_direct` PERMISSIVE ALL false/false | none |
| mfa_factor_bindings | on | `mfa_factor_bindings_deny_direct` PERMISSIVE ALL false/false | none |
| audit_integrity_leases | on | `audit_integrity_leases_deny_direct` PERMISSIVE ALL false/false | none |

## 4. Decision 4: `DYNAMIC_DDL`

A `DO` block or top-level `EXECUTE` is flagged only when its body (comments and string
literals blanked) contains `EXECUTE`, `CREATE TABLE`, an RLS `ENABLE|DISABLE|FORCE|NO FORCE`,
`CREATE|ALTER|DROP POLICY`, `GRANT`, `REVOKE`, `CREATE|ALTER|DROP ROLE`, `DROP TABLE`,
`ALTER TABLE ... RENAME`, `CREATE|DROP TRIGGER`, `CREATE|REPLACE FUNCTION`, `SET ROLE` or
`SECURITY DEFINER`. Clean bodies are replayed: `DROP COLUMN` always, `ADD CONSTRAINT` /
`ADD COLUMN` as unconditional only behind an `IF NOT EXISTS` catalogue guard. This errs
strict: an unguarded conditional ADD gains no index or key fact, so it can only produce an
`INDEX_MISSING`, never hide one. `dynamicDdlSelftest`: 31 flagged shapes (each keyword, DDL
hidden in a string passed to `EXECUTE`, `format()`, single-quoted and unreadable bodies) and
7 allowed shapes. The clause's "(no dynamic DDL)" was replaced by that list.

## 5. Decision 5: the reviewed dynamic role block

`20261110124440_40_ux_evidence_records.sql` creates `bp_release_evidence_writer` in a `DO`
block when absent (`CREATE ROLE` has no `IF NOT EXISTS`; a role outlives a database reset on
the same cluster). Every migration naming the role: that file (create, `GRANT USAGE ON
SCHEMA public`, column `INSERT`, the writer policy) and `20261118160003` (comment only).
The role's end state in the whole-chain replay of HEAD:

    ROLE {"rolname":"bp_release_evidence_writer","rolcanlogin":false,"rolinherit":false,"rolsuper":false,"rolcreatedb":false,"rolcreaterole":false,"rolreplication":false,"rolbypassrls":false}
    ROLE_TABLE_GRANTS (none)
    ROLE_COLUMN_GRANTS {"table_name":"ux_evidence_records","cols":"artifact_digest:INSERT, device:INSERT, journey_id:INSERT, kind:INSERT, locale:INSERT, result:INSERT"}
    ROLE_SCHEMA_USAGE {"nspname":"public","usage":true,"create":false}   (extensions, auth, storage, app_private: no usage)
    ROLE_EXPLICIT_FUNCTION_ACL (none)
    ROLE_SEQUENCE_ACL (none)
    ROLE_MEMBERSHIP (none)
    ROLE_OWNS (none)
    UX_RLS {"relrowsecurity":true,"relforcerowsecurity":true}
    UX_POLICIES ux_evidence_records_writer_insert PERMISSIVE INSERT {bp_release_evidence_writer} with_check=true;
                ux_evidence_records_deny_anon / _deny_authenticated RESTRICTIVE ALL false/false

So the role can only insert release UX evidence rows (six columns); it cannot read, update,
delete, truncate, log in or act through another role. It is recorded as one
`REVIEWED_DYNAMIC_BLOCK` in `scripts/migration-review-registry.json` (renamed from the STATE
classification file), bound to file name and file sha256 and pinned by
`reviewedDynamicBlocks` in `scripts/migration-review-baseline.json`; any edit reopens it.

## 6. Panel findings 6-8

- 6: the checker verifies, when git history is readable, that the 264 pre-existing pairs equal
  the top-level migrations of `68076acae8` minus feature 14's own migration, blob for blob,
  and fails closed otherwise; CI checkouts are depth 1, so count 264, the population digest and
  ceiling 43 are constants in `scripts/shrink-only-ratchet.test.mjs` (a `run_proof` of
  `gate-integrity.yml`). A missing or null `historyDebtCeiling` fails.
- 7: a `.sql` file directly under `supabase/migrations/` with a non-conforming name is a problem.
- 8: `CREATE TABLE ... AS` and `... OF` are reviewed with an unknown column set; `... PARTITION OF`
  with its parent's columns and keys. No table in the chain uses these forms (FR-007 test).

## 7. Panel findings 9 and 10 (this job)

### 7.1 Finding 9: `RLS_WEAKENED`

A per-statement draft reported four `RLS_WEAKENED` findings on
`20261118190000_close_browser_grants_transition_records_users.sql`. Every migration touching
`transition_records`:

- `20261110124530_transition_records.sql`: RLS on; `REVOKE ALL FROM anon, authenticated`;
  `transition_records_tenant_scope` RESTRICTIVE SELECT TO authenticated (tenant predicate);
  `transition_records_school_select` PERMISSIVE SELECT TO authenticated (org membership);
  `..._deny_direct_insert|update|delete` deny-only for anon, authenticated.
- `20261118160000_op_rls_close_classification.sql`: re-creates `transition_records_school_select`
  with the tenant predicate AND the membership.
- `20261118190000_close_browser_grants_transition_records_users.sql`: RLS on;
  `REVOKE ALL ON TABLE public.transition_records FROM PUBLIC, anon, authenticated`; drops all
  five policies; creates `transition_records_deny_direct` FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false).

End state (replay of HEAD): `TABLE transition_records {"rls":true,"policies":"transition_records_deny_direct[PERMISSIVE ALL {anon,authenticated} using=false check=false]","client_grants":null}`.
No client role holds any privilege and no policy admits a row: the table ends MORE restricted.
No later migration touches it.

Rule (now in `INV-TENANCY-030`): a reviewed migration is judged on the end state after the
whole file. A table is `RLS_WEAKENED` when RLS is left off, `NO FORCE ROW LEVEL SECURITY` is
set, or a restrictive or deny-only policy was dropped or altered while a client role (anon,
authenticated, public or a role granted to one) keeps a table privilege and a permissive policy
admitting rows for that role and command with no equally strict restrictive replacement
(restrictive deny-only, or restrictive with the same expressions). Pre-existing tables are
included. `rlsWeakenedSelftest` (14 cases): drop and leave open fails; drop and re-create, or
replace with a restrictive deny-all, passes; replace with a wider restrictive policy fails;
drop with every client grant revoked passes; drop with one client privilege kept fails; drop
with anon re-granted and admitted fails; `ALTER POLICY` widening fails; `DISABLE` left off
fails, `DISABLE` then `ENABLE` passes; `NO FORCE` fails; dropping the table passes. Fixtures
`weakened-sealed` (the `transition_records` shape, no finding), `weakened-open`
(`RLS_WEAKENED`), and `disabled-later` now also expects `RLS_WEAKENED`. FR-007 test: a
reviewed file disabling RLS on a pre-existing table is `RLS_WEAKENED`. Mutation: with the
sealed / replacement check replaced by `return null` the selftest fails (section 9).

### 7.2 Finding 10: scope classes

- `exchange_connections`, `exchange_schema_versions`: read by
  `backend/src/export/provider-data-exchange-submission.helper.ts` (`findUnique`) from
  `POST /exchange/submissions` (`@Roles(ADMIN, PRINCIPAL)`), a tenant route.
- `surface_offline_boundary`: read by `backend/src/offline/offline-boundaries.helper.ts`
  (`findMany`) from `GET /offline/boundaries/:surface`.
- No backend code writes any of the three (no `create|update|upsert|delete` and no raw
  `INSERT|UPDATE|DELETE` naming them). RLS on, deny-only policy, no client grant (table above).

Redeclared `PLATFORM_CATALOGUE` (global reference data, read-only to tenants) with the
corrected fact, through `scripts/migration-review-declarations.json` and the generator (one
generated comment line per table replaced). The RLS allowlist class
(`PLATFORM_CONTROL_PLANE`) is unchanged, as for other `PLATFORM_CATALOGUE` tables.

## 8. Guarded-history merge

`git fetch ~/Projects/BrightPath-runtime/work/w-gate-n-guard-1127` and
`git merge --no-ff FETCH_HEAD` (four commits, base `5f8d8224d5`). One textual conflict, in
`INV-TENANCY-030`: the merged clause keeps every sentence of this line (enumerated dynamic-DDL
list, `IDENTITY_CONTROL_PLANE`, reviewed dynamic blocks, population binding, debt ceiling, file
names, table forms) and adds the guarded side's sentence on declared state transitions and its
falsifier verbatim.

One semantic conflict, found by the migration regression gate: both lines had a migration at
version `20261127010000` (`..._history_append_only_guards.sql` here,
`..._gate73_guarded_history_grade_appeals_publications.sql` incoming), failing
`r93_migrations.test.mjs` "#48 requires unique versions" and unappliable by Supabase. The
incoming file was renamed to `20261127010050_gate73_guarded_history_grade_appeals_publications.sql`
with identical bytes (blob `b5ec8399e4`); it still runs after the other `010000` file and before
`20261127010100`, and the two touch disjoint tables and functions. Neither file is on
`origin/dev`.

## 9. Proofs (this session)

    node scripts/check-migration-review.mjs --selftest
    PASS: migration review selftest (every fixture yields exactly its named reasons; population is name and content)

    mutation (weakerEndState sealed check replaced by `return null`): selftest FAIL, e.g.
      weakened-open: expected [fixture_open:RLS_WEAKENED] got []
    restored: PASS

    scripts/fixtures/migration-review/FR-007.migration-review.test.mjs   39/39 (was 38; gate [73] floor raised 16 -> 39)
    scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs 18/18 (gate [73] floor raised 17 -> 18)

After the merge, three FR-015 tests failed (17 tests, 14 passing): they asserted that the eight
HISTORY-BUT-MUTATED tables were still history findings, which the merged guards end. They now
assert the post-merge state: no history finding remains, each of the eight is reviewed with no
finding, removing the `grade_reviews` guard yields exactly `grade_reviews`, without the registry
exactly the 18 registered tables return; and one test was added: removing the merged
`grade_appeals_history_guard` trigger yields exactly `grade_appeals`.
    node scripts/check-migration-rls.mjs
    PASS: migration RLS lint — 1451 public tables in 681 migrations, 121 control-plane exemptions, 0 baselined violations
    node scripts/check-grant-before-rls.mjs
    PASS: 681 migrations replayed; 1458 public tables, 1917 policies, 0 tables end with an authenticated write privilege, 0 gated by tenant identity alone (0 baselined, ceiling pinned)
    node scripts/add-migration-review-declarations.mjs --check
    PASS: migration review declarations - 287 files, 0 differ from scripts/migration-review-declarations.json
    node --test supabase/migrations/tests/r93_migrations.test.mjs   18/18 (after the rename)

Whole-chain PGlite replay (catalogue dump: relations with RLS/force and ACLs, columns,
constraints, indexes, policies, triggers, function definitions md5 with ACLs, table grants,
roles, memberships), before and after the decision-10 comment lines:

    5980bf2393: DUMP files=677 failures=0 sha256=9c1993bbb1adcf3705b404112dc18b7c5b89f8b76eb306a6ee16e132a77855a0
    e1a4a5e339: DUMP files=677 failures=0 sha256=9c1993bbb1adcf3705b404112dc18b7c5b89f8b76eb306a6ee16e132a77855a0
    HEAD (after the merge): DUMP files=681 failures=0

`run_proof` lines of `gate-integrity.yml` and `workflow-guard-tests.yml`: all pass at or above
their floors except two:

- `scripts/script-tests-registered.test.mjs` 9/10: four orphans
  (`adr007-contract`, `adr007-release-build`, `check-migration-review.system-email`,
  `system-email-budgets.pglite`), all four present on `origin/dev`; this branch adds no
  `scripts/**/*.test.mjs` file. Same failure as dev.
- `scripts/ratchet-bootstrap-proposals.test.mjs` 4/5: "capped-result baseline proposal is
  read-only" hit its 120 s `spawnSync` timeout (`ETIMEDOUT`) with a host load average near 108;
  the same command run alone finished in 117 s, exit 0. Environmental, not a regression.

`node scripts/check-restore-note-dependencies.mjs --check` fails (not a CI gate): 166 problems
before the merge, 173 after. The 7 new ones say older notes must name the merged guard
migrations to revert first (research_results, examiner_appointments, research_review_receipts
x2, academic_publication, api_provider_observability, provider_money_messages_identity,
provider_webhook_delivery). Restore notes are the separate restore-note job's scope.

Migration regression gate (`bash scripts/run-migration-regression-gate.sh`, own disposable
PostgreSQL container), after the rename: exit 1 with

    # tests 848
    # pass 846
    # fail 2
    FAIL: only 897/899 migration tests passed
    FAIL: production finance-writer call-graph PostgreSQL proof (exit 1, 0/0 passed, floor 21)

- The two portable failures are `restore_note_dependencies.test.mjs` 764 ("every restore note
  in the repository passes the dependency check") and 765 ("removing one revert-first entry
  from a real note is caught"): the same restore-note defects as above (166 before the merge),
  left to the restore-note job.
- The finance call-graph proof had 20/21 passing; the failing case hit Prisma's interactive
  transaction timeout ("timeout for this transaction was 10000 ms, however 10238 ms passed") on
  a host with load average 40-108. The first run (before the rename) failed two cases the same
  way (12803 ms, 13893 ms). This branch changes no finance writer code (its only
  `backend/src/finance` change is the new payout guard spec). Not proven either way here; it
  needs a run on an unloaded host or the canonical runner.
- The first run also failed `r93_migrations.test.mjs` "#48 requires unique versions"; that is
  the merge defect fixed in section 8, and the second run no longer reports it.

## 10. Final gate output

    node scripts/check-migration-review.mjs
      population source: 264 pre-existing pairs equal the migrations of 68076acae8
    PASS: migration review - 940 reviewed tables, 0 baselined findings, 43 named FR-015 history debt tables, 18 pinned STATE classifications, 1 pinned reviewed dynamic blocks

`scripts/migration-review-baseline.json`: `entries: []`, `ceiling: 0`, `historyDebtCeiling: 43`.
