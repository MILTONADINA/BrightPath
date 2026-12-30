# G3.4 real PostgreSQL non-bypass diagnostic — 2026-12-08

PG-RLS worker / roadmap item 16 / INV-TENANCY-010. Local real-engine evidence
only: this record does not mark a preflight, register or requirement row met.

## Authority and source binding

The assigned PG-RLS row and CTO-PLAN100-RULINGS-001 authorize throwaway
postgres:17-alpine, synthetic fixtures and the repository migration bootstrap.
The diagnostic contract is in
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:2503`.

At commit `744c0648c6eae4f773729a9765290713aed15eec`, the three
`preflight_g3_4_*.test.mjs` suites already exercised non-vacuous fixtures, role
attributes, policy predicates, ACL and independently granted RLS in PGlite. The
original helper's entry at line 294 used only `replayChain`. The older 198-table
/ 705-migration evidence is stale: actual runs here use 200 tables / 708
migrations. Existing assertions and floors are preserved.

Tested input is that commit plus this worker's seven code/test files. The runner
hashes the selected operation import closures, schema/catalogue/class inputs,
whole migration corpus, bootstrap, census, adapter, runner and proof tests.
Documentation is deliberately outside this code-input hash.

Command: `date -u '+PG_RLS_VERIFIED_AT=%Y-%m-%dT%H:%M:%SZ'`. Output:
`PG_RLS_VERIFIED_AT=2026-12-08T06:39:45Z`. Command: `node --version`. Output:
`v26.14.0`.

## Implementation and boundary

- The `pg` adapter executes every migration unchanged, in filename order,
  against actual PostgreSQL 17 and fails on the first error. `SUPABASE_STUB` is
  reused from the existing whole-chain replay helper; provider auth/storage
  scaffolding remains a fixture, not a hosted-provider conformance claim.
- The runner owns a unique `bp-job-g34-<uuid>` container per domain, synthetic
  credentials, tmpfs data and random loopback-only ports. The adapter checks the
  ownership label, image, actual binding, database and server major. Each owned
  container is removed and absence read back, including on failing tests. Domain
  processes are sequential with `--test-concurrency=1`.
- Both authenticated and anon are actual PostgreSQL roles, checked to have
  rolsuper=false and rolbypassrls=false. Existing CRUD refusals require
  SQLSTATE 42501. Under temporary grants, SELECT sees no rows, UPDATE/DELETE
  affect zero, and forbidden-scope INSERT is refused with SQLSTATE 42501.
- Before role switching, fixtures must include both tenants and all four schools
  wherever those scope columns exist. INSERT probes now explicitly cover the
  sibling school and both schools of the other tenant.
- Effective live table privileges are checked by OID, independent of schema
  USAGE. A role savepoint preserves the original error if a SQL probe aborts. No
  existing assertion was deleted or relaxed, and no insecure expectation was
  replaced. This adds proof controls, not application authorization changes.
- The runner accepts only exit-zero, real-PG attribution, exact
  domain/table/test totals and zero failed/cancelled/skipped/todo counts. It has
  no PGlite fallback.

These suites contain no concurrency scenarios; no concurrency or locking proof
is claimed. No shared Supabase stack, hosted service or application credential
is used.

## Test-first and mutation evidence

Initial command:
`node --test --test-concurrency=1 scripts/preflight-g3-4-postgres.test.mjs`.
Exit 1 before implementation: `code: 'ERR_MODULE_NOT_FOUND'` and
`PG_RLS_TEST_FIRST_EXIT=1`. The required adapter did not yet exist. This harness
red is not a claim that a production database exploit was found.

Database mutations were temporary helper edits, one at a time, never changes to
migration files. Command for each:
`node scripts/run-preflight-g3-4-postgres.mjs --domain academic`. Each accepted
negative run exited 1, with `# tests 52`, `# pass 0`, `# fail 52` (including the
failing parent), and removed its own container.

| Guard                          | Temporary database mutation                                                                            | Observed failure                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| RLS read                       | After grants, CREATE POLICY g34_mutation FOR SELECT TO authenticated USING (true) on each tested table | authenticated read rows                                                                         |
| RLS WITH CHECK / sibling scope | After grants, CREATE POLICY g34_mutation FOR INSERT TO authenticated WITH CHECK (true)                 | Missing expected rejection: academic_assignment_versions: authenticated: forbidden-scope insert |
| Table ACL                      | GRANT SELECT on each table to authenticated before ACL probes                                          | academic_assignment_versions: authenticated: live SELECT grant                                  |
| Non-bypass role                | ALTER ROLE authenticated BYPASSRLS after seed                                                          | + rolbypassrls: true, (expected false)                                                          |
| Fixture non-vacuity            | DELETE FROM each tested table after seed with triggers disabled                                        | error: 'academic_assignment_versions: no fixture rows'                                          |
| Live RLS flag                  | ALTER TABLE each tested table DISABLE ROW LEVEL SECURITY before live catalogue assertion               | academic_assignment_versions: live RLS disabled                                                 |

Important failed falsifier: the initial table-only GRANT mutation survived (52
passed, exit 0). Schema USAGE denial still produced 42501, while the grant
census had been captured before the mutation. The added live OID-based privilege
assertion detects that same mutant. An intermediate text-name privilege probe
failed with SQLSTATE 25P02 at RESET ROLE after schema lookup aborted. That run
is not accepted mutation evidence; OID lookup plus role-savepoint recovery
repaired it before the accepted rerun.

Unit mutations used the same unit-test command above. Each ran alone and was
restored afterward:

| Mutation                                                  | Actual result                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Replace loopback hostname equality with nonempty hostname | Exit 1; LOOPBACK_GUARD_MUTANT_EXIT=1; pass 2 / fail 1; missing expected exception     |
| Force adapter affectedRows to zero                        | Exit 1; ROWCOUNT_MUTANT_EXIT=1; 0 !== 4; pass 2 / fail 1                              |
| Replace summary child exit-zero guard with non-null       | Exit 1; SUMMARY_EXIT_GUARD_MUTANT_EXIT=1; pass 2 / fail 1; missing expected exception |

Restored unit command: exit 0, `ℹ tests 3`, `ℹ pass 3`, `ℹ fail 0`,
`PG_RLS_RESTORED_ADAPTER_EXIT=0`. All mutants were removed before the restored
full run below.

An early parallel execute-code wrapper timed out after 300 seconds and lost its
captured results. None is counted. Independent reruns supplied the results here.

## Restored real PostgreSQL execution

Command: `node scripts/run-preflight-g3-4-postgres.mjs`. Exit 0; shell line:
`PG_RLS_RESTORED_FULL_EXIT=0`. Actual output:

```text
PG_RLS_SOURCE commit=744c0648c6eae4f773729a9765290713aed15eec inputs=1684 sha256=fd7409101bce0fe3eaa75150a845f22e93bf6d2e9485d678d21e2d02f82f4146
PG_RLS_IMAGE sha256:f9cf3e1f0066f0eb0c48707d864f0ac5941e9ff454a072077d97a4d278d07d73
# G3.4 PG bootstrap: version=170012 migrations=708 replay_failures=0
# G3.4 census: operations=110 tables=200 public_tables=1458 policy_absent=63
# G3.4 academic: engine=postgresql migrations=708 replay_failures=0 tables=51
PG_RLS_DOMAIN_PASS domain=academic tables=51 tests=52 exit=0
PG_RLS_CLEANUP removed=bp-job-g34-8e0a2985-e123-4b2f-9398-d328a3f762a9 remaining=0
# G3.4 PG bootstrap: version=170012 migrations=708 replay_failures=0
# G3.4 census: operations=110 tables=200 public_tables=1458 policy_absent=63
# G3.4 finance: engine=postgresql migrations=708 replay_failures=0 tables=41
PG_RLS_DOMAIN_PASS domain=finance tables=41 tests=42 exit=0
PG_RLS_CLEANUP removed=bp-job-g34-433c9d20-2298-4ae3-bdb4-80bdeb593854 remaining=0
# G3.4 PG bootstrap: version=170012 migrations=708 replay_failures=0
# G3.4 census: operations=110 tables=200 public_tables=1458 policy_absent=63
# G3.4 identity-platform: engine=postgresql migrations=708 replay_failures=0 tables=108
PG_RLS_DOMAIN_PASS domain=identity-platform tables=108 tests=109 exit=0
PG_RLS_CLEANUP removed=bp-job-g34-691e2a58-b8e8-4991-9c4a-c07ac66a4478 remaining=0
PG_RLS_PASS domains=3 tables=200 tests=203 exit=0
PG_RLS_RESTORED_FULL_EXIT=0
```

The retained output contains 200 distinct passing table cases, plus three parent
tests: 203 tests. Academic is 51 tables / 52 tests, finance 41 / 42,
identity-platform 108 / 109. Each domain replayed 708 migrations with zero
failures. The per-table lines below are parsed from actual PostgreSQL TAP, not
synthesized from the source census.

## Preservation and supporting checks

Every listed command returned exit 0 in this session. Supporting static checks
retain their existing debt; they do not prove zero debt or a full CI pass.

| Command                                                                                                                                                                                                                                        | Actual output and explicit exit line                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| node --test --test-concurrency=1 --test-reporter=spec supabase/migrations/tests/preflight_g3_4_academic.test.mjs supabase/migrations/tests/preflight_g3_4_finance.test.mjs supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs | Restored PGlite: ℹ tests 203; ℹ pass 203; ℹ fail 0; PG_RLS_RESTORED_PORTABLE_EXIT=0                                                                                                                                                     |
| node --test --test-concurrency=1 scripts/r122-verification-wiring.test.mjs                                                                                                                                                                     | ℹ tests 48; ℹ pass 48; ℹ fail 0; MIGRATION_WIRING_EXIT=0                                                                                                                                                                                |
| node scripts/check-migration-rls.mjs --selftest && node scripts/check-migration-rls.mjs                                                                                                                                                        | PASS: migration RLS lint selftest (positive and negative cases); PASS: migration RLS lint — 1458 public tables in 708 migrations, 122 control-plane exemptions, 0 baselined violations; MIGRATION_RLS_STATIC_EXIT=0                     |
| node scripts/check-grant-before-rls.mjs --selftest && node scripts/check-grant-before-rls.mjs                                                                                                                                                  | PASS: grant-before-RLS classifier selftest — 25 shapes classified correctly; GRANT_BEFORE_RLS_EXIT=0                                                                                                                                    |
| node scripts/check-guard-preservation.mjs --selftest && node scripts/check-guard-preservation.mjs                                                                                                                                              | selftest: 19/19; GUARD_PRESERVATION_EXIT=0                                                                                                                                                                                              |
| node scripts/check-spec-traceability.mjs                                                                                                                                                                                                       | spec traceability: 413 clauses, 104 gates, 398 mechanical, 13 PROCESS, 0 UNENFORCED, 411 falsifiable / 0 not, 411 justified; PASS; SPEC_TRACEABILITY_EXIT=0                                                                             |
| node scripts/check-tenancy-invariants.mjs                                                                                                                                                                                                      | tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9237 tenant-scoped calls scanned; TENANCY_INVARIANTS_EXIT=0 |
| node scripts/check-openapi-breaking.mjs                                                                                                                                                                                                        | PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s)); OPENAPI_BREAKING_EXIT=0                                                                                                            |
| node scripts/check-openapi-freshness.mjs                                                                                                                                                                                                       | PASS: backend/openapi.json exactly matches a fresh deterministic export; OPENAPI_FRESHNESS_EXIT=0                                                                                                                                       |
| node scripts/check-openapi-response-schemas.mjs                                                                                                                                                                                                | PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed); OPENAPI_RESPONSE_SCHEMAS_EXIT=0                                                                                                          |
| node --check on each of the seven changed .mjs files (seven explicit commands)                                                                                                                                                                 | PG_RLS_SYNTAX_EXIT=0                                                                                                                                                                                                                    |
| git diff --check                                                                                                                                                                                                                               | DIFF_CHECK_EXIT=0                                                                                                                                                                                                                       |

`npx prettier --write` was run on the seven edited JavaScript files. No root
ESLint config covers these script/migration-test paths; no ESLint pass is
claimed. No TypeScript/Dart application source or API contract changed. Full
backend coverage, full local CI, Semgrep and independent review are not claimed.

## Remaining work; no lifecycle closure

The real catalogue reports 1458 public base tables and 63 policy-absent census
tables. The 1258 public base tables outside this 200-table census have no
behavioral non-bypass proof here. Dynamic-query completeness and independent
scope/class review remain separate obligations.

The adopted CTO ruling requires explicit reviewed deny policies in NEW
migrations, not weakening the policy-existence gate. This diagnostic authors no
migration. Those 63 absent-policy tables remain a policy-existence obligation,
even though real PostgreSQL default-deny behavior was proved. A passing static
RLS checker does not discharge the live-catalogue policy-existence obligation.

The existing fixture mechanism drops domain CHECKs and disables triggers for
seeding and the independent RLS phase, only within rolled-back table
transactions. This is not domain-fixture/trigger/provider conformance and cannot
repair or prove backend service_role tenant predicates.

Integration is reserved to the integrator: add the new real-PG runner and its
harness tests to canonical gate wiring without lowering existing floors. The
portable suites remain collected. Shared ci-local-gates.sh, operation catalogue,
OpenAPI and generated client projections are untouched; this row needs no
contract regeneration. No preflight/register/requirement state was marked met.
No release, independent security review, hosted, browser or device proof is
established by this local diagnostic.

## Actual PostgreSQL per-table passing lines

```text
ok 1 - G3.4 academic_assignment_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 2 - G3.4 academic_calendar_terms: authenticated/anon CRUD denied; independent RLS default-deny
ok 3 - G3.4 academic_calendar_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 4 - G3.4 academic_cohort_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 5 - G3.4 academic_effect_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 6 - G3.4 academic_level_structures: authenticated/anon CRUD denied; independent RLS default-deny
ok 7 - G3.4 academic_levels: authenticated/anon CRUD denied; independent RLS default-deny
ok 8 - G3.4 academic_publication_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 9 - G3.4 academic_publication_policies: authenticated/anon CRUD denied; independent RLS default-deny
ok 10 - G3.4 academic_subject_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 11 - G3.4 academic_years: authenticated/anon CRUD denied; independent RLS default-deny
ok 12 - G3.4 assessment_definition_version_actors: authenticated/anon CRUD denied; independent RLS default-deny
ok 13 - G3.4 assessment_definition_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 14 - G3.4 assessment_definitions: authenticated/anon CRUD denied; independent RLS default-deny
ok 15 - G3.4 assessment_policy_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 16 - G3.4 assessments: authenticated/anon CRUD denied; independent RLS default-deny
ok 17 - G3.4 attendance: authenticated/anon CRUD denied; independent RLS default-deny
ok 18 - G3.4 attendance_commit_marks: authenticated/anon CRUD denied; independent RLS default-deny
ok 19 - G3.4 attendance_commits: authenticated/anon CRUD denied; independent RLS default-deny
ok 20 - G3.4 attendance_corrections: authenticated/anon CRUD denied; independent RLS default-deny
ok 21 - G3.4 attendance_entries: authenticated/anon CRUD denied; independent RLS default-deny
ok 22 - G3.4 attendance_policy_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 23 - G3.4 attendance_records: authenticated/anon CRUD denied; independent RLS default-deny
ok 24 - G3.4 attendance_session_marks: authenticated/anon CRUD denied; independent RLS default-deny
ok 25 - G3.4 attendance_sessions: authenticated/anon CRUD denied; independent RLS default-deny
ok 26 - G3.4 class_sections: authenticated/anon CRUD denied; independent RLS default-deny
ok 27 - G3.4 class_subjects: authenticated/anon CRUD denied; independent RLS default-deny
ok 28 - G3.4 classes: authenticated/anon CRUD denied; independent RLS default-deny
ok 29 - G3.4 enrolment_exits: authenticated/anon CRUD denied; independent RLS default-deny
ok 30 - G3.4 enrolment_memberships: authenticated/anon CRUD denied; independent RLS default-deny
ok 31 - G3.4 enrolment_prerequisite_policy_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 32 - G3.4 enrolment_prerequisite_records: authenticated/anon CRUD denied; independent RLS default-deny
ok 33 - G3.4 grade_conflicts: authenticated/anon CRUD denied; independent RLS default-deny
ok 34 - G3.4 grade_current_projections: authenticated/anon CRUD denied; independent RLS default-deny
ok 35 - G3.4 grade_levels: authenticated/anon CRUD denied; independent RLS default-deny
ok 36 - G3.4 grade_publications: authenticated/anon CRUD denied; independent RLS default-deny
ok 37 - G3.4 grade_reviews: authenticated/anon CRUD denied; independent RLS default-deny
ok 38 - G3.4 grade_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 39 - G3.4 grades: authenticated/anon CRUD denied; independent RLS default-deny
ok 40 - G3.4 learner_batch_item_supersessions: authenticated/anon CRUD denied; independent RLS default-deny
ok 41 - G3.4 learner_batch_items: authenticated/anon CRUD denied; independent RLS default-deny
ok 42 - G3.4 learner_batches: authenticated/anon CRUD denied; independent RLS default-deny
ok 43 - G3.4 learner_relationship_outbox: authenticated/anon CRUD denied; independent RLS default-deny
ok 44 - G3.4 learner_relationship_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 45 - G3.4 learner_relationships: authenticated/anon CRUD denied; independent RLS default-deny
ok 46 - G3.4 student_enrollments: authenticated/anon CRUD denied; independent RLS default-deny
ok 47 - G3.4 student_guardians: authenticated/anon CRUD denied; independent RLS default-deny
ok 48 - G3.4 student_house_assignments: authenticated/anon CRUD denied; independent RLS default-deny
ok 49 - G3.4 students: authenticated/anon CRUD denied; independent RLS default-deny
ok 50 - G3.4 subjects: authenticated/anon CRUD denied; independent RLS default-deny
ok 51 - G3.4 terms: authenticated/anon CRUD denied; independent RLS default-deny
ok 1 - G3.4 aid_appeal_decisions: authenticated/anon CRUD denied; independent RLS default-deny
ok 2 - G3.4 aid_appeals: authenticated/anon CRUD denied; independent RLS default-deny
ok 3 - G3.4 aid_applications: authenticated/anon CRUD denied; independent RLS default-deny
ok 4 - G3.4 aid_award_sponsorship_revocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 5 - G3.4 aid_award_sponsorships: authenticated/anon CRUD denied; independent RLS default-deny
ok 6 - G3.4 aid_credits: authenticated/anon CRUD denied; independent RLS default-deny
ok 7 - G3.4 aid_decisions: authenticated/anon CRUD denied; independent RLS default-deny
ok 8 - G3.4 aid_policies: authenticated/anon CRUD denied; independent RLS default-deny
ok 9 - G3.4 collection_settlements: authenticated/anon CRUD denied; independent RLS default-deny
ok 10 - G3.4 credit_note_applications: authenticated/anon CRUD denied; independent RLS default-deny
ok 11 - G3.4 credit_notes: authenticated/anon CRUD denied; independent RLS default-deny
ok 12 - G3.4 fee_policy_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 13 - G3.4 fee_structures: authenticated/anon CRUD denied; independent RLS default-deny
ok 14 - G3.4 finance_approval_policies: authenticated/anon CRUD denied; independent RLS default-deny
ok 15 - G3.4 finance_approval_policy_approvals: authenticated/anon CRUD denied; independent RLS default-deny
ok 16 - G3.4 finance_collection_policies: authenticated/anon CRUD denied; independent RLS default-deny
ok 17 - G3.4 finance_due_policies: authenticated/anon CRUD denied; independent RLS default-deny
ok 18 - G3.4 finance_exports: authenticated/anon CRUD denied; independent RLS default-deny
ok 19 - G3.4 finance_fee_items: authenticated/anon CRUD denied; independent RLS default-deny
ok 20 - G3.4 finance_obligation_batch_items: authenticated/anon CRUD denied; independent RLS default-deny
ok 21 - G3.4 finance_obligation_batches: authenticated/anon CRUD denied; independent RLS default-deny
ok 22 - G3.4 finance_payment_dispute_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 23 - G3.4 finance_payment_disputes: authenticated/anon CRUD denied; independent RLS default-deny
ok 24 - G3.4 finance_plan_agreements: authenticated/anon CRUD denied; independent RLS default-deny
ok 25 - G3.4 finance_plan_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 26 - G3.4 finance_plan_referral_revocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 27 - G3.4 finance_plan_referrals: authenticated/anon CRUD denied; independent RLS default-deny
ok 28 - G3.4 finance_waivers: authenticated/anon CRUD denied; independent RLS default-deny
ok 29 - G3.4 invoice_items: authenticated/anon CRUD denied; independent RLS default-deny
ok 30 - G3.4 invoices: authenticated/anon CRUD denied; independent RLS default-deny
ok 31 - G3.4 ledger_adjustments: authenticated/anon CRUD denied; independent RLS default-deny
ok 32 - G3.4 ledger_allocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 33 - G3.4 ledger_correction_decisions: authenticated/anon CRUD denied; independent RLS default-deny
ok 34 - G3.4 ledger_corrections: authenticated/anon CRUD denied; independent RLS default-deny
ok 35 - G3.4 ledger_settlements: authenticated/anon CRUD denied; independent RLS default-deny
ok 36 - G3.4 payment_reversals: authenticated/anon CRUD denied; independent RLS default-deny
ok 37 - G3.4 payments: authenticated/anon CRUD denied; independent RLS default-deny
ok 38 - G3.4 provider_evidence: authenticated/anon CRUD denied; independent RLS default-deny
ok 39 - G3.4 provider_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 40 - G3.4 provider_settlements: authenticated/anon CRUD denied; independent RLS default-deny
ok 41 - G3.4 refunds: authenticated/anon CRUD denied; independent RLS default-deny
ok 1 - G3.4 abuse_budget_counters: authenticated/anon CRUD denied; independent RLS default-deny
ok 2 - G3.4 access_grant_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 3 - G3.4 access_grant_revocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 4 - G3.4 access_grants: authenticated/anon CRUD denied; independent RLS default-deny
ok 5 - G3.4 api_replay_effect_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 6 - G3.4 api_replay_external_effects: authenticated/anon CRUD denied; independent RLS default-deny
ok 7 - G3.4 assets: authenticated/anon CRUD denied; independent RLS default-deny
ok 8 - G3.4 audit_disclosure_receipts: authenticated/anon CRUD denied; independent RLS default-deny
ok 9 - G3.4 audit_exceptional_grants: authenticated/anon CRUD denied; independent RLS default-deny
ok 10 - G3.4 audit_facts: authenticated/anon CRUD denied; independent RLS default-deny
ok 11 - G3.4 audit_logs: authenticated/anon CRUD denied; independent RLS default-deny
ok 12 - G3.4 auth_abuse_budgets: authenticated/anon CRUD denied; independent RLS default-deny
ok 13 - G3.4 auth_ceremony_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 14 - G3.4 auth_mfa_code_receipts: authenticated/anon CRUD denied; independent RLS default-deny
ok 15 - G3.4 auth_mfa_elevations: authenticated/anon CRUD denied; independent RLS default-deny
ok 16 - G3.4 authority_generations: authenticated/anon CRUD denied; independent RLS default-deny
ok 17 - G3.4 backup_codes: authenticated/anon CRUD denied; independent RLS default-deny
ok 18 - G3.4 bed_allocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 19 - G3.4 bff_ceremony_attempts: authenticated/anon CRUD denied; independent RLS default-deny
ok 20 - G3.4 bff_ceremony_failures: authenticated/anon CRUD denied; independent RLS default-deny
ok 21 - G3.4 bff_ceremony_links: authenticated/anon CRUD denied; independent RLS default-deny
ok 22 - G3.4 bff_session_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 23 - G3.4 bff_session_principals: authenticated/anon CRUD denied; independent RLS default-deny
ok 24 - G3.4 bff_sessions: authenticated/anon CRUD denied; independent RLS default-deny
ok 25 - G3.4 broadcast_logs: authenticated/anon CRUD denied; independent RLS default-deny
ok 26 - G3.4 clinic_visits: authenticated/anon CRUD denied; independent RLS default-deny
ok 27 - G3.4 club_memberships: authenticated/anon CRUD denied; independent RLS default-deny
ok 28 - G3.4 control_plane_audit_facts: authenticated/anon CRUD denied; independent RLS default-deny
ok 29 - G3.4 department_delegations: authenticated/anon CRUD denied; independent RLS default-deny
ok 30 - G3.4 departments: authenticated/anon CRUD denied; independent RLS default-deny
ok 31 - G3.4 driver_vehicle_assignments: authenticated/anon CRUD denied; independent RLS default-deny
ok 32 - G3.4 entitlement_operation_maps: authenticated/anon CRUD denied; independent RLS default-deny
ok 33 - G3.4 entitlement_suspension_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 34 - G3.4 entitlement_suspensions: authenticated/anon CRUD denied; independent RLS default-deny
ok 35 - G3.4 guardians: authenticated/anon CRUD denied; independent RLS default-deny
ok 36 - G3.4 hod_assignments: authenticated/anon CRUD denied; independent RLS default-deny
ok 37 - G3.4 houses: authenticated/anon CRUD denied; independent RLS default-deny
ok 38 - G3.4 idempotency_keys: authenticated/anon CRUD denied; independent RLS default-deny
ok 39 - G3.4 identity_invitations: authenticated/anon CRUD denied; independent RLS default-deny
ok 40 - G3.4 institution_schema_variants: authenticated/anon CRUD denied; independent RLS default-deny
ok 41 - G3.4 job_queue: authenticated/anon CRUD denied; independent RLS default-deny
ok 42 - G3.4 lifecycle_indeterminate_effects: authenticated/anon CRUD denied; independent RLS default-deny
ok 43 - G3.4 locale_policy_effect_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 44 - G3.4 login_attempts: authenticated/anon CRUD denied; independent RLS default-deny
ok 45 - G3.4 membership_end_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 46 - G3.4 messages: authenticated/anon CRUD denied; independent RLS default-deny
ok 47 - G3.4 mfa_factor_bindings: authenticated/anon CRUD denied; independent RLS default-deny
ok 48 - G3.4 native_session_custody_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 49 - G3.4 native_session_custody_unscoped_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 50 - G3.4 native_session_revocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 51 - G3.4 organizations: authenticated/anon CRUD denied; independent RLS default-deny
ok 52 - G3.4 platform_grant_revocations: authenticated/anon CRUD denied; independent RLS default-deny
ok 53 - G3.4 profiles: authenticated/anon CRUD denied; independent RLS default-deny
ok 54 - G3.4 programs: authenticated/anon CRUD denied; independent RLS default-deny
ok 55 - G3.4 rate_limit: authenticated/anon CRUD denied; independent RLS default-deny
ok 56 - G3.4 release_admission_receipts: authenticated/anon CRUD denied; independent RLS default-deny
ok 57 - G3.4 release_authority_boot_installations: authenticated/anon CRUD denied; independent RLS default-deny
ok 58 - G3.4 release_control_state: authenticated/anon CRUD denied; independent RLS default-deny
ok 59 - G3.4 release_operation_catalogue: authenticated/anon CRUD denied; independent RLS default-deny
ok 60 - G3.4 release_profile_manifests: authenticated/anon CRUD denied; independent RLS default-deny
ok 61 - G3.4 route_stops: authenticated/anon CRUD denied; independent RLS default-deny
ok 62 - G3.4 schools: authenticated/anon CRUD denied; independent RLS default-deny
ok 63 - G3.4 security_audit_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 64 - G3.4 security_incidents: authenticated/anon CRUD denied; independent RLS default-deny
ok 65 - G3.4 security_rounds: authenticated/anon CRUD denied; independent RLS default-deny
ok 66 - G3.4 session_elevations: authenticated/anon CRUD denied; independent RLS default-deny
ok 67 - G3.4 session_reauth_proofs: authenticated/anon CRUD denied; independent RLS default-deny
ok 68 - G3.4 staff: authenticated/anon CRUD denied; independent RLS default-deny
ok 69 - G3.4 stripe_financial_effects: authenticated/anon CRUD denied; independent RLS default-deny
ok 70 - G3.4 surface_offline_boundary: authenticated/anon CRUD denied; independent RLS default-deny
ok 71 - G3.4 sync_conflict_resolutions: authenticated/anon CRUD denied; independent RLS default-deny
ok 72 - G3.4 sync_conflicts: authenticated/anon CRUD denied; independent RLS default-deny
ok 73 - G3.4 system_email_audit: authenticated/anon CRUD denied; independent RLS default-deny
ok 74 - G3.4 system_email_budgets: authenticated/anon CRUD denied; independent RLS default-deny
ok 75 - G3.4 system_email_effects: authenticated/anon CRUD denied; independent RLS default-deny
ok 76 - G3.4 system_email_issuances: authenticated/anon CRUD denied; independent RLS default-deny
ok 77 - G3.4 tenant_cancellations: authenticated/anon CRUD denied; independent RLS default-deny
ok 78 - G3.4 tenant_lifecycle_transitions: authenticated/anon CRUD denied; independent RLS default-deny
ok 79 - G3.4 tenant_restriction_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 80 - G3.4 tenant_restrictions: authenticated/anon CRUD denied; independent RLS default-deny
ok 81 - G3.4 tenant_security_settings: authenticated/anon CRUD denied; independent RLS default-deny
ok 82 - G3.4 tenant_settings: authenticated/anon CRUD denied; independent RLS default-deny
ok 83 - G3.4 tenant_subscription: authenticated/anon CRUD denied; independent RLS default-deny
ok 84 - G3.4 tenants: authenticated/anon CRUD denied; independent RLS default-deny
ok 85 - G3.4 timetable_entries: authenticated/anon CRUD denied; independent RLS default-deny
ok 86 - G3.4 timetables: authenticated/anon CRUD denied; independent RLS default-deny
ok 87 - G3.4 trade_departments: authenticated/anon CRUD denied; independent RLS default-deny
ok 88 - G3.4 transition_records: authenticated/anon CRUD denied; independent RLS default-deny
ok 89 - G3.4 transport_assignments: authenticated/anon CRUD denied; independent RLS default-deny
ok 90 - G3.4 transport_custody_events: authenticated/anon CRUD denied; independent RLS default-deny
ok 91 - G3.4 transport_drivers: authenticated/anon CRUD denied; independent RLS default-deny
ok 92 - G3.4 transport_handover_authorities: authenticated/anon CRUD denied; independent RLS default-deny
ok 93 - G3.4 transport_incident_escalations: authenticated/anon CRUD denied; independent RLS default-deny
ok 94 - G3.4 transport_incidents: authenticated/anon CRUD denied; independent RLS default-deny
ok 95 - G3.4 transport_route_versions: authenticated/anon CRUD denied; independent RLS default-deny
ok 96 - G3.4 transport_routes: authenticated/anon CRUD denied; independent RLS default-deny
ok 97 - G3.4 transport_trip_assignment_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 98 - G3.4 transport_trip_assignments: authenticated/anon CRUD denied; independent RLS default-deny
ok 99 - G3.4 transport_trips: authenticated/anon CRUD denied; independent RLS default-deny
ok 100 - G3.4 transport_vehicle_evidence: authenticated/anon CRUD denied; independent RLS default-deny
ok 101 - G3.4 transport_vehicle_evidence_history: authenticated/anon CRUD denied; independent RLS default-deny
ok 102 - G3.4 transport_vehicle_write_intents: authenticated/anon CRUD denied; independent RLS default-deny
ok 103 - G3.4 transport_vehicles: authenticated/anon CRUD denied; independent RLS default-deny
ok 104 - G3.4 trusted_devices: authenticated/anon CRUD denied; independent RLS default-deny
ok 105 - G3.4 user_mfa: authenticated/anon CRUD denied; independent RLS default-deny
ok 106 - G3.4 user_roles: authenticated/anon CRUD denied; independent RLS default-deny
ok 107 - G3.4 user_sessions: authenticated/anon CRUD denied; independent RLS default-deny
ok 108 - G3.4 users: authenticated/anon CRUD denied; independent RLS default-deny
```
