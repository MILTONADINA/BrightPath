# Gate [73], part 4: append-only guards for 12 history tables, a pinned STATE classification for 18, and the last index (2026-11-26)

Clause: `INV-TENANCY-030` (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`),
feature 14 FR-015 (`features/feature-14-domain-persistence.md:100`) and FR-007.
Inputs: `docs/evidence/gate73-part3-history-classification-20261126.md` and
`docs/evidence/gate73-migration-review-debt-20261126.md`. The 8
HISTORY-BUT-MUTATED tables (grade_appeals, grade_publications, payouts,
provider_callback_receipts, provider_callback_reconciliations, research_results,
research_review_receipts, webhook_outbox) belong to another job and were not
touched.

All runs were local: the gate scripts, an in-process PGlite whole-chain replay
and the repository's own PostgreSQL proof runner (its own throwaway container).
No hosted database, no staging container (`bp-v1-20261120-*`) and no shared
Supabase stack was used. Nothing was applied to any project.

## Changes

| file | change |
|---|---|
| `supabase/migrations/20261127010000_history_append_only_guards.sql` | 12 `<table>_append_only` BEFORE UPDATE OR DELETE row triggers on the existing feature-14 guard; one `CREATE INDEX IF NOT EXISTS` on the backup table |
| `supabase/migrations/tests/history_append_only_guards.test.mjs` | whole-chain PGlite proof (7 tests) |
| `scripts/run-migration-regression-gate.sh` | the new test is a required file of gate `[17]` |
| `scripts/migration-history-classification.json` | the STATE registry, 18 entries |
| `scripts/migration-review-baseline.json` | `historyClassification` pin `{count: 18, sha256}`; `entries` stay `[]`, `ceiling` stays 0, `historyDebtCeiling` stays 43 |
| `scripts/check-migration-review.mjs` | the registry, its pin, stale-entry checks and selftest cases |
| `scripts/fixtures/migration-review/**` | 4 new fixture cases; 8 new FR-015 tests; the FR-007 live-chain test evaluates with the registry as `main()` does |
| `scripts/ci-local-gates.sh` | FR-015 suite floor 8 → 17 (raised only) |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` | `INV-TENANCY-030` amended (Normative, Falsified by, Enforced by) |

`backend/prisma/schema.prisma` was not changed: no gate needed it (triggers
and the index are not Prisma columns).

## A. The 12 HISTORY tables

### The existing pattern

| migration | function | error | triggers | parent tenant/organization delete |
|---|---|---|---|---|
| `20261110124419_14_domain_persistence.sql:22-29` (feature 14) | `bp_domain_persistence_append_only_guard()` raises `'domain_persistence.append_only'` unconditionally | `check_violation` (23514) | `<table>_append_only` BEFORE UPDATE OR DELETE FOR EACH ROW on 5 tables; `tenant_lifecycle_transitions_no_truncate` BEFORE TRUNCATE on 1 | No exemption. `tenant_config_versions`, `enrolment_exits` and `membership_end_events` cascade from `tenants`; a tenant hard delete that reaches one of their rows raises and deletes nothing. |
| `20261110124413_01_academic_publication.sql:203-226` (grade_versions) | `bpa_grade_versions_append_only()` raises unconditionally | `insufficient_privilege` | `grade_versions_append_only_guard` BEFORE UPDATE OR DELETE; `grade_versions_no_truncate` | No exemption. |
| `20261110124402_library_custody_append_only.sql:14-24` | `library_custody_facts_append_only()` returns OLD for DELETE when `pg_trigger_depth() > 1` | none (P0001) | `<table>_no_update_delete` | Cascade deletes are let through. |
| `20261110124408_78_security_audit_evidence.sql:288-302` | `audit_evidence_append_only_guard()` returns OLD for DELETE when the tenant row is gone | `check_violation` | | Tenant cascade is let through. |

The new migration reuses feature 14's own function unchanged (no function is
created or replaced) and its trigger shape and names, with no bypass. When a
tenant or organization is hard-deleted, the pattern raises
`domain_persistence.append_only` (23514) as soon as the cascade reaches a
guarded row, and the whole statement is rolled back. The PGlite proof shows
this for `webhook_mutation_intents` (organization and tenant delete) and for
feature 14's own `tenant_config_versions`. TRUNCATE is not guarded, as for
feature 14's tables other than `tenant_lifecycle_transitions`.

### Paths that could update or delete these rows or their cascading parents

Searched at this commit with patterns for Prisma `update/updateMany/upsert/delete/deleteMany`,
raw `UPDATE`, `DELETE FROM`, `TRUNCATE`, `INSERT ... ON CONFLICT ... DO UPDATE`,
Supabase `.from(..).delete()` and `deleteFrom`, over `backend/src`,
`backend/test`, `backend/prisma`, `supabase/**` (migrations, SQL functions,
Edge Functions, migration tests), `deploy/**`, `scripts/**`, `apps/**` and
`packages/**`.

- Direct writes to the 12 tables: none in non-test code. The only test hit is
  `backend/src/activities/activities-publication.behaviour.spec.ts:173`
  `expect(prisma.activity_results.update).not.toHaveBeenCalled()`, which asserts the absence of a mutation.
- Parent deletes:
  - `backend/src/platform/platform-tenant-decommission.helper.ts:9` and
    `backend/src/auth/tenant-active.guard.ts:56`: comments; decommission is
    "Deliberately NOT a hard delete".
  - Feature 36 deletion plan (`backend/src/platform/tenant-lifecycle/deletion-plan*.ts`):
    the executor port has no store adapter bound
    (`deletion-plan.ports.ts:101`: "No store adapter is bound: every effect stays indeterminate (nothing purged)").
    No sanctioned erasure path exists today. A future one needs its own design.
  - `supabase/functions/onboarding-standalone/rollback.ts:31`: deletes the
    tenant of a standalone onboarding whose entitlement setup failed
    (`entitlement-setup.ts:63`). The edge entrypoint itself no longer owns
    rollback (`canonical-proxy_test.ts:263`). No onboarding file and none of the
    backend modules that reference the 12 tables (activities, alumni outcomes,
    assets, assignments, export, finance disputes, academic publication,
    university exams, webhooks) belong to onboarding, so a tenant being onboarded
    has no guarded row. Not broken.
  - `backend/src/events/event-feed-two-instance.fixture.ts:183-185` (integration
    teardown): deletes `schools`, `organizations`, then `tenants` that it
    created. It inserts no rows into the 12 tables. Not broken. The PGlite
    proof runs the same order on a tenant without guarded rows and the delete
    succeeds.
  - `supabase/migrations/tests/library_custody_append_only.test.mjs:128`,
    `library_fine_obligations.test.mjs:146`, `r93_migrations.test.mjs:429-431`:
    partial-chain migration tests on their own tables. They pass under gate `[17]` (below).
  - `TRUNCATE ... tenants CASCADE` in
    `backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts:80`,
    `backend/src/finance/captured-cash-quarantine.postgres.integration.spec.ts:52`,
    `backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts:103`:
    TRUNCATE fires no row trigger, and no TRUNCATE guard was added.
- Seeds: `deploy/selfhost/seed/**` and `supabase/seed.sql` name none of the 12
  tables and delete no tenant or organization.

No legitimate path breaks, so all 12 triggers were added. No table needs a
separate decision.

Finding, independent of this change: on the replayed chain, a tenant hard
delete that cascades into `organizations` fails. The organizations
`finance_materialization_generation` AFTER DELETE trigger
(`20260826090000_finance_relation_coherence_materializations.sql`) re-inserts a
`finance_materialization_generations` row for the tenant being deleted, which
violates `finance_materialization_generations_tenant_id_fkey`. Deleting the
organization first, then the tenant (the event-feed teardown order), works.

## B. The last index

`organizations_type_backup_20261117_tenant_org_idx ON public.organizations_type_backup_20261117 (tenant_id, organization_id)`
is created in the same migration. It is additive and reversible, and
`INDEX_MISSING` is now 0. **Launch decision, not taken here:** whether to drop
`organizations_type_backup_20261117`. It holds the pre-normalization
`organizations.type` values that `20261117180000_organization_leaf_type_check.sql`
names as its restore path, so dropping it is destructive and needs owner approval.

## C. The 18 STATE tables

### Design

- Registry `scripts/migration-history-classification.json`: entries
  `{table, class: "STATE", spec, why}`. `spec` must start with
  `features/feature-NN-*.md` followed by `:line` or ` FR-NNN`, and the cited
  file must exist. `why` must be at least 40 characters. No other key is
  accepted.
- Pin: `baseline.historyClassification = {count, sha256}`, where sha256 is taken
  over the table-sorted lines `JSON.stringify([table, class, spec, why]) + "\n"`.
  `node scripts/check-migration-review.mjs --print-history-classification-pin`
  prints it.
- A pattern-matching table leaves `HISTORY_NOT_APPEND_ONLY` only while it is
  registered and the pin matches. A malformed, unpinned or edited-but-not-re-pinned
  registry, or a pin with the registry file missing, classifies nothing and is
  reported.
- Stale entries fail: the table is absent from the replay, matches no history
  pattern, is history by declaration (feature 14 or `-- history:`), is created
  by a pre-existing migration, or is already append-only or superseding.
- `-- history: x=none` still makes `x` history (class "none"), and it outranks a
  registry entry, which is then reported as stale.

### Re-check against the specifications

Each row of the part-3 classification was re-read against the cited specification.
No specification calls any of the 18 tables immutable, durable history or a
receipt of record, so all 18 are registered.

| table | cited | what the specification says | backend mutation (verified at this commit) |
|---|---|---|---|
| audit_chain_heads | feature-78 :44 FR-004 | the manifest carries a "chain head hash"; the head is a pointer | `audit-chain.helper.ts:74` updateMany |
| audit_exceptional_grants | feature-78 :172 | `expires_at`, `revoked_at`; expiry mandatory | `audit-access-grant.service.ts:120`, `:151` |
| audit_integrity_leases | feature-78 :221 | "Lease expires … Lease-based" | `audit-integrity-pass.helper.ts:109` upsert, `:120` UPDATE |
| audit_search_snapshots | feature-37 :185 | "Opaque id … expiry enforced" | none today; must be purgeable |
| auth_mfa_code_receipts | feature-05 :157 FR-015 | one-use replay of the exact operation | `mfa-replay-receipt.helper.ts:18` DELETE expired |
| finance_payment_disputes | feature-19 :146 FR-024 | "remain versioned and exact" (versioned state) | `finance-dispute.service.ts:140` CAS updateMany |
| grade_current_projections | feature-01 :187 FR-010 | "stale current projections MUST be fenced"; history is `grade_versions` | `grade-projection.helper.ts:29` upsert |
| lms_topic_view_marks | feature-68 :51 FR-002 | "View and reply counters MUST remain bounded telemetry" | `lms-forum-topic-read.helper.ts:52` upsert |
| lms_video_callback_holds | feature-72 :70 FR-003 | signals "reconciled … participation evidence" (the evidence lives elsewhere; this is the hold queue) | `lms-video-callback-store.helper.ts:193` updateMany |
| native_offline_intent_receipts | feature-25 :67 FR-009 | retain intent identity; "stay indeterminate until … reconciliation is conclusive" | none today; `state` column changes by design |
| payment_methods_tokens | feature-75 :198 | encrypted token reference; no money movement | none today |
| provider_callback_accounts | feature-55 :59 FR-001 | "tenant and account routing … key rotation … disable/recovery" | none today |
| webhook_deliveries | feature-76 :220 | `attempt`, `lease_owner`, `status` | `webhook.processor.ts`, `webhook-retention.service.ts:60` |
| webhook_event_types | feature-76 :217 | control-plane catalogue | none today |
| webhook_retention_policies | feature-76 :66 FR-008 | "Payload retention … MUST be explicit" | none today |
| webhook_signing_keys | feature-76 :218 | "previous key valid only to `valid_until`" | `integrations-webhooks-keys.service.ts:137`, `:141` |
| webhook_subscriptions | feature-76 :215 | "`version` for compare-and-set edits" | `integrations-webhooks.service.ts:97`, `integrations-webhooks-mutations.helper.ts:63`, `:119` |
| webhook_verification_challenges | feature-76 :216 | "single use; expiry required" | `integrations-webhooks-keys.service.ts:79`, `webhook-retention.service.ts:29` |

Borderline cases for the owner. They are registered because their specifications
do not make them history:

- `native_offline_intent_receipts`: the migration header says "durable offline
  intent receipt", but feature 25 FR-009 requires only that the identity be
  retained. The `state` column is designed to move from indeterminate to a
  conclusive state. Today no backend path updates it.
- `webhook_retention_policies`: versioned policy rows. `approved_at` is set when
  a version is approved.

## Results (this job)

- `node scripts/check-migration-review.mjs`: 980 findings, against 1011 at the
  start of this job (it still fails, as expected):

  | rule | before | after |
  |---|---|---|
  | INDEX_MISSING | 1 | 0 |
  | HISTORY_NOT_APPEND_ONLY | 38 | 8 (exactly the HISTORY-BUT-MUTATED tables) |
  | RESTORE_PATH_MISSING | 902 | 902 |
  | SCOPE_INVALID | 62 | 62 |
  | DYNAMIC_DDL | 8 | 8 |

  There is no STATE-registry or stale-entry problem. The FR-015 debt is 43 named
  tables, at the ceiling of 43.
- `node scripts/check-migration-review.mjs --selftest`: PASS (fixtures and
  population cases, plus the STATE registry cases).
- `FR-007.migration-review.test.mjs`: 21/21 (floor 16).
  `FR-015.history-append-only.test.mjs`: 17/17 (floor raised from 8 to 17).
- `supabase/migrations/tests/history_append_only_guards.test.mjs`: 7/7. On a
  PGlite replay of all 677 migrations with 0 failures, a second application is a
  no-op. INSERT works in all 12 tables with triggers and FKs active; UPDATE and
  DELETE raise `23514 domain_persistence.append_only` and leave the row. The
  tenant and organization cascades behave as described in A. The backup index
  exists. `supabase/seed.sql` applies twice with unchanged counts.
- `node scripts/check-migration-rls.mjs` and `node scripts/check-grant-before-rls.mjs`: PASS.
- Mutation proofs, run on scratch copies outside the repository:
  - removing `grade_reviews_append_only` from the migration makes the gate report
    `grade_reviews: HISTORY_NOT_APPEND_ONLY`;
  - disabling the pin comparison fails the selftest (`history-state-unpinned` and
    "a registry edit without a pin update classifies nothing");
  - letting the registry override declared history fails the selftest.

- Gate `[17]` (`bash scripts/run-migration-regression-gate.sh`, run once
  before the new test was added to its required-file list) exited 1. The only
  failure was `FAIL: production finance-writer call-graph PostgreSQL proof (exit 1, 0/0 passed, floor 21)`:
  2 of 21 tests hit the Prisma interactive-transaction timeout (12520 ms and
  11122 ms against 10000 ms). The gate printed no failure for its portable or
  PGlite suites, which include the new test through the glob. A rerun of
  `bash scripts/run-r124-finance-postgres-regression.sh` failed the same proof
  with 1 of 21 (10123 ms against 10000 ms). That runner applies every migration,
  this one included, to its own PostgreSQL 17 container before jest starts. The
  failing settle path (`backend/src/finance/payment-installment-settlement.helper.ts`)
  touches none of the 12 guarded tables, and `backend/src/finance` names none of
  them. The host load average was 44 to 116 during these runs. This is recorded
  as an environment timeout, not as a pass.
- Full backend jest suite (`cd backend && NODE_PATH=… npx jest --maxWorkers=3`):
  `Test Suites: 1 failed, 6115 passed, 6116 total`;
  `Tests: 3 failed, 3 todo, 65290 passed, 65296 total`. The failing suite,
  `src/auth/role-grants/role-grants-candidates.spec.ts`, hit a 60 s test
  timeout (suite time 567 s); its other two failures follow from that leaked
  call. Run alone, it passes 20/20. No test relied on mutating one of the 12
  tables.

## Not done / open

- `deploy/selfhost/seed/synthetic-seed.sql` was not applied. It writes GoTrue's
  `auth.users` columns and `auth.identities`, which the PGlite Supabase stub
  lacks, and the only full-auth databases on this host are the shared stack and
  the forbidden staging containers. It names none of the 12 tables.
- TRUNCATE of the 12 tables is not refused, matching feature 14's pattern
  for its own non-lifecycle history tables. Adding `*_no_truncate` would also
  break the `TRUNCATE ... tenants CASCADE` resets in the three backend
  PostgreSQL integration specs named above. This is an owner decision.
- The organizations finance-trigger finding in A is independent of this change.
- Dropping `organizations_type_backup_20261117` is a launch decision (B).
