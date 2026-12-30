# PREFLIGHT G3.4 — RLS holds for roles that do not bypass it (evidence, 2026-12-02)

PROPOSED: awaiting CTO review. Verdict I can defend: PARTIAL.

Companion files:
- docs/evidence/preflight-g3-4-rls-nonbypass-20261202-census.md (census table, one row per census table, with the per-table result line)
- The full census (operations, import closures, DDL references, input hashes) is NOT committed: it is 3 MB of generated JSON. Regenerate it with `node scripts/preflight-g3-4-evidence.mjs` (it writes docs/evidence/preflight-g3-4-rls-nonbypass-20261202.json in the working tree).
- docs/evidence/preflight-g3-4-rls-nonbypass-20261202-outside-census.txt (the 1259 public tables outside the census, with RLS state)

## What was done

1. Census. Every release-catalogue operation (110) is bound to its controller; the import closure of each is walked with the TypeScript AST. Any identifier matching a Prisma model, and any FROM/JOIN/INTO/UPDATE/TABLE literal, counts as a reference. Result: 198 tables. Class comes from columns (tenant_id, organization_id/school_id) or from scripts/migration-rls-control-plane-allowlist.json. The live policy, RLS flag and grants for each table are read from the replayed catalogue.

2. Proof. Three node:test files, one per domain (academic 51 tables, finance 41, identity-platform 106). Each replays the whole chain (705 migrations, 0 replay failures) in PGlite and, per table:
   a. Fixture rows: four rows per table, two tenants by two schools each, inserted as superuser with triggers off. Rows whose unique key is already held (by seed() or by another fixture) are skipped.
   b. Non-vacuity, checked before any role switch: the table holds rows; if it has tenant_id, both tenants have rows; if it has organization_id or school_id, all four schools have rows.
   c. ACL: as authenticated and as anon (SET ROLE; rolbypassrls=false, rolsuper=false), SELECT, INSERT, UPDATE and DELETE are each refused with SQLSTATE 42501.
   d. RLS alone: inside the same rolled-back transaction, SELECT/INSERT/UPDATE/DELETE are granted to the browser roles and user triggers are disabled for this phase only. SELECT returns zero rows, UPDATE and DELETE affect zero rows, and an INSERT for tenant B's scope is refused with SQLSTATE 42501 (WITH CHECK).
   e. Every non-service-role policy in the census must be qual=false and with_check=false. The test asserts this.

3. Findings. None. No census table has a policy that lets another tenant's row through, so no failing test, forward migration or replay test was needed.

4. Gate wiring. The three suites are in REQUIRED_MIGRATION_FILES of scripts/run-migration-regression-gate.sh. Pins moved: MINIMUM_MIGRATION_FILES 182 to 185; MINIMUM_PORTABLE_MIGRATION_TESTS 831 to 1032; MINIMUM_MIGRATION_TESTS 882 to 1083 (each +201 = 52 + 42 + 107 new test cases). The matching pins in scripts/r122-verification-wiring.test.mjs were moved with them, including the 831 pin in the payment-reversal test. The portable pin is derived from those counts, not from a full gate run.

5. Controllers and DTOs changed: none. backend/openapi.json and SDKs are untouched.

6. Spec. The G3.4 paragraph added to docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md sits inside INV-TENANCY-010 and describes the diagnostic. It adds no new guarantee, so no invariant ID was reserved.

## Coverage

- Census tables proven: 198 / 198 (one passing result line per table; census md, section "Actual passing result lines").
- Public tables in the replayed schema: 1457. Proven by these tests: 198 (13.6%).
- Covered: the 198 census tables. These are the tables referenced by the 110 release-catalogue operations' import closures.
- Not covered: 1259 public tables (docs/evidence/preflight-g3-4-rls-nonbypass-20261202-outside-census.txt). All 1259 have RLS enabled in the replay (outside_rls_off=0), but no test here exercises them as a non-bypass role.

## Commands and result lines (this session)

Replay and domain suites (each run with node --test --test-concurrency=1):
- node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_academic.test.mjs
  "G3.4 academic: migrations=705 replay_failures=0 tables=51"; "ℹ tests 52" / "ℹ pass 52" / "ℹ fail 0"
- node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_finance.test.mjs
  "G3.4 finance: migrations=705 replay_failures=0 tables=41"; "ℹ tests 42" / "ℹ pass 42" / "ℹ fail 0"
- node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs
  "G3.4 identity-platform: migrations=705 replay_failures=0 tables=106"; "ℹ tests 107" / "ℹ pass 107" / "ℹ fail 0"

Mutation (permissive policy, expected to fail):
- Temporary line in the helper after the grant phase: CREATE POLICY g34_mutation ON <table> FOR SELECT TO authenticated USING (true)
- node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_academic.test.mjs
  "ℹ tests 52" / "ℹ pass 0" / "ℹ fail 52"; failing assertions "authenticated read rows" (for example terms, subjects, students).
- Helper restored with git show HEAD:supabase/migrations/tests/preflight-g3-4.helper.mjs.
- Restored passing run: node --test --test-concurrency=1 supabase/migrations/tests/preflight_g3_4_academic.test.mjs; result line recorded in the job report.

Evidence generation:
- node scripts/preflight-g3-4-evidence.mjs <academic, finance, identity logs>
  "G3.4 evidence: migrations=705 failures=0 operations=110 tables=198 result_lines=198"
  "G3.4 policy-existence review gap: 63 replayed census tables have no policy (default deny, not a cross-tenant leak)"
- Count (scratch script, replay of the chain): "G34 COUNT public_tables=1457 census=198 outside_census=1259 migrations=705 failures=0 outside_rls_off=0"

Wiring and guards:
- node --test scripts/r122-verification-wiring.test.mjs: "ℹ pass 48" / "ℹ fail 0" (after moving the 831 pin)
- node scripts/check-backend-jest-mount-scope.mjs: "PASS: 6633 backend jest specs read only inside backend/ (INV-VERIFY-097)"
- node scripts/check-portal-orphan-tests.mjs apps/portal/src: "PASS: 6709 backend suites — 0 orphans"
- gitleaks git --redact --log-opts "origin/dev..HEAD": "no leaks found"
- prettier --check on the new helper, census, evidence script and three suites: "All matched files use Prettier code style!"

Not run, on purpose:
- Backend and portal typecheck, full backend or portal test suites, Playwright, flutter test: no TypeScript or Dart source changed; the job's load rule.
- scripts/run-migration-regression-gate.sh (full portable run): would execute roughly 1000 tests on a host with load average 74 to 94. The pins are derived, not measured by the gate.
- Gate sections 88, 91, 89 and 8 through tools/merge/run-gate-section-v1.py: the runner is present on this host, but gates are excluded by the job's load rule.

Known pre-existing state:
- scripts/r122-verification-wiring.test.mjs was already not prettier-clean at HEAD (prettier --check fails on git show HEAD:...). I did not reformat it.
- eslint at the repo root exits 2 ("Oops! Something went wrong! :(", ESLint 9.39.5) on the new .mjs files; no root eslint config covers them. Lint was not run.

## NOT_PROVEN

1. Real PostgreSQL. All proof is in-process PGlite. The G3.4 row asks for a real-PostgreSQL non-bypass run; none was produced.
2. Gate [8] and gates 88, 91, 89 (row G3.4 "check" and "to_close"): not re-run.
3. 1259 public tables outside the census (listed in the outside-census file). Their RLS is on, but no non-bypass proof exists for them.
4. Dynamic query discovery. The census is static: identifiers and literal SQL in the import closure of each of the 110 roots. Tables reached only through runtime-built SQL or names passed as data are not in the census.
5. First-school profile. I did not find a profile file in the repo ("first-school" and "first_school" match nothing under docs/architecture/*.md or scripts/*.mjs). The census therefore uses all 110 catalogue operations, a superset of any one profile's operations.
6. Fixture realism. Rows are synthetic. Domain CHECK constraints are dropped, and user triggers are disabled, inside the rolled-back transaction, for seeding and for the granted-privilege phase only. The RLS and ACL assertions do not depend on either, but trigger-level behaviour under a browser role is not tested. Tables whose unique key allows one row per tenant hold one row per tenant; school coverage is asserted for every table that has a school column, and all such tables passed.
7. Policy existence. 63 of 198 census tables have no policy (RLS default deny). Default deny refuses a non-bypass role, but the G3.4 policy-existence requirement is not met for them. The CTO decides whether default deny is acceptable for these tables.
8. Hosted provider. Nothing was run against Supabase hosted, Vercel or any live service.
9. Intermittent hang. Under host load 74 to 94, three runs were cancelled with "Promise resolution is still pending but the event loop has already resolved" (academic at 225 s, identity at 170 s), and one academic run was interrupted by the 420 s tool limit at 418 s. Each re-run of the same file passed (identity 107/107, academic 52/52). Root cause not established.
10. Census class. School-scoped is derived from the presence of organization_id or school_id, not from policy text. A school-scoped table whose policy is not school-scoped would be misclassified; no such table was found because every policy is deny-direct.
