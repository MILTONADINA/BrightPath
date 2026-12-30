# Gate [73], part 5: guarded history for the 8 mutated history tables (2026-11-26)

Scope: the 8 HISTORY-BUT-MUTATED tables of
`docs/evidence/gate73-part3-history-classification-20261126.md`:
grade_appeals, grade_publications, payouts, provider_callback_receipts,
provider_callback_reconciliations, research_results, research_review_receipts,
webhook_outbox. The checker, its baseline and the other 30 tables of that
classification were not changed.

Decision applied (CTO): protect the facts of each row at the database and admit
only the transitions its specification declares.

## Guard shape (all 8)

- Static top-level `CREATE OR REPLACE FUNCTION` and `CREATE TRIGGER` only (no
  `DO`, no `EXECUTE`), `SET search_path = ''`, execute revoked from `PUBLIC`,
  `anon` and `authenticated` (the `bpa_grade_versions_append_only` pattern).
- One `BEFORE UPDATE OR DELETE ... FOR EACH ROW` trigger `<table>_history_guard`
  (research: `<table>_append_only`) and one `BEFORE TRUNCATE ... FOR EACH
  STATEMENT` trigger `<table>_no_truncate` per table, on the same function.
- Every refusal is `RAISE EXCEPTION '<table>.history_guard' USING ERRCODE =
  'check_violation'` (research: `research_history.append_only`), with a stable
  `DETAIL` token naming the rule. This follows feature 14's
  `domain_persistence.append_only` / `check_violation` style.
- New columns are immutable by default: the function compares
  `to_jsonb(NEW) - <changeable columns>` with `to_jsonb(OLD) - <changeable
  columns>` (`IS DISTINCT FROM`), so only the enumerated changeable columns may
  differ; each changeable column is then checked with `IS DISTINCT FROM`. A
  row-identical UPDATE changes nothing and is let through.

## Parent deletes (tenants, organizations)

Two already-accepted history tables were read:
`tenant_config_versions` and `membership_end_events`
(`supabase/migrations/20261110124419_14_domain_persistence.sql`). Both reference
`tenants(id) ON DELETE CASCADE` (and their organization ON DELETE CASCADE) and
carry `BEFORE UPDATE OR DELETE ... EXECUTE FUNCTION
bp_domain_persistence_append_only_guard()`, which raises unconditionally. A
cascaded delete fires the child's row trigger, so a tenant hard delete with such
rows is refused; there is no bypass. The new guards do exactly the same: no
session flag, role check or `pg_trigger_depth` exception. Proven per table by a
"tenant hard delete ... refused" case (receipts, outbox, research). Backend
non-test code hard-deletes neither parent
(`backend/src/platform/platform-tenant-decommission.helper.ts` is a status flip).
The only delete rules admitted are the ones the specification itself declares
(webhook_outbox retention and tenant purge, below).

## Per table

### grade_appeals

- Spec: feature 01 FR-012 "the reviewer MAY confirm, remand or correct with
  reason and notice of the next review path"; "an appeal MUST NOT rewrite a
  grade". Data model row `grade_appeals` (`reviewer_id`, `outcome`,
  `correction_version_id`).
- Backend: `backend/src/academic-publication/grade-appeal.service.ts:150`
  `updateMany WHERE status = 'FILED'` setting status, reviewer_id,
  reviewer_conflict_declared, decision_reason, next_review_notice,
  correction_version_id, decided_at.
- Allowed: one decision. OLD.status = 'FILED' with every decision column NULL
  -> NEW.status in CONFIRMED/REMANDED/CORRECTED with reviewer_id,
  decision_reason, next_review_notice and decided_at set. Filing columns never
  change. No delete, no truncate.
- Trigger: `grade_appeals_history_guard`, `grade_appeals_no_truncate` ->
  `public.bp_grade_appeals_history_guard()`
  (`supabase/migrations/20261127010050_gate73_guarded_history_grade_appeals_publications.sql`;
  written as `20261127010000_...` and renamed, bytes unchanged, when it was merged into the gate 73
  line, whose `20261127010000_history_append_only_guards.sql` already held that version: see
  `docs/evidence/gate73-part6-precision-20261127.md`).
- Tests (`backend/src/academic-publication/grade-history-guard.postgres.integration.spec.ts`):
  `allows the one decision FILED -> CONFIRMED|REMANDED`, `allows the one decision
  FILED -> CORRECTED with its correction version`, `allows a row-identical update
  (no change)`, `refuses a second decision on a decided appeal`, `refuses a
  change to the filing (grounds|appellant|evidence|published version|deadline|filed
  time)`, `refuses a decision without a notice of the next review path`,
  `refuses DELETE and TRUNCATE`.

### grade_publications

- Spec: feature 01 FR-010 "The prior published value MUST remain immutable";
  FR-011 "withdraw one published grade from the current projection without
  erasing history"; data model row (`withdrawn_at`, `withdrawn_reason`).
- Backend: `grade-publication.service.ts:97` (publish: earlier current
  publications get `superseded_by_publication_id`), `:171` (withdraw: the four
  withdrawal columns on the current publication).
- Allowed: one-time NULL -> value of `superseded_by_publication_id` (never the
  row itself) on a publication not withdrawn; or one-time NULL -> value of
  `withdrawn_at`, `withdrawn_by`, `withdrawn_reason`, `withdrawal_notice` (all
  four) on a publication not superseded; never both in one statement. No delete,
  no truncate.
- Trigger: `grade_publications_history_guard`, `grade_publications_no_truncate`
  -> `public.bp_grade_publications_history_guard()` (same migration).
- Tests (same file): `allows the one-time supersession of the earlier
  publication by a correction`, `allows publish() to supersede every earlier
  current publication in one statement`, `allows the one-time withdrawal of the
  current publication`, `refuses a second supersession and a self-supersession`,
  `refuses a second withdrawal, a rewritten reason and an incomplete
  withdrawal`, `refuses withdrawing a superseded publication`, `NOT_PROVEN:
  FR-011 whether a withdrawn publication is later marked superseded by a reissue
  (refused: strictest reading the code meets)`, `refuses supersession and
  withdrawal in one statement`, `refuses a change to the publication fact (grade
  version|publisher|published time|learner)`, `refuses DELETE and TRUNCATE`.

### payouts

- Spec: feature 75 FR-004 "A valid payout MUST advance only through declared
  states, preserve identity after response loss"; FR-013 exact minor units with
  explicit ISO currency.
- Backend: `backend/src/finance/provider-operation-records.helper.ts:46`
  `recordOperationRecordStatus()` (`status`, `updated_at` mirror the intent).
  Declared machine: `OPERATION_STATE_MACHINES.PAYOUT` in
  `backend/src/common/graph-provider-money-messages-identity-policy-helper.ts`
  (REQUESTED -> AWAITING_PROVIDER | FAILED; AWAITING_PROVIDER -> SUCCEEDED |
  FAILED | INDETERMINATE; INDETERMINATE -> SUCCEEDED | FAILED; no REVOKED).
- Allowed: `status` forward to any state reachable in that machine; `updated_at`
  with or without a status change. Every other column (amount, currency,
  recipient, intent and effect bindings, scope, created_at) immutable. No delete,
  no truncate. The record is not written on the REQUESTED -> AWAITING_PROVIDER
  claim (`provider-operation-dispatch.helper.ts` `reserveAndClaim`), so the
  record legitimately moves REQUESTED -> INDETERMINATE or SUCCEEDED; these skips
  are admitted and titled NOT_PROVEN.
- Trigger: `payouts_history_guard`, `payouts_no_truncate` ->
  `public.bp_payouts_history_guard()`
  (`supabase/migrations/20261127010100_gate73_guarded_history_payouts_provider_callbacks.sql`).
- Tests (`backend/src/finance/payout-history-guard.postgres.integration.spec.ts`):
  `allows the declared edge %s -> %s` (7 edges), `NOT_PROVEN: FR-004 whether the
  payout record may skip a state its intent passed through: %s -> %s` (2),
  `refuses the undeclared or backward move %s -> %s` (21 pairs, every other
  ordered pair of the six states), `allows an updated_at-only touch with the
  status unchanged`, `refuses a change to the payout fact (amount|currency|
  recipient|intent binding|effect binding|tenant|school|created time|amount with
  a declared status move)`, `refuses DELETE and TRUNCATE`, and through the real
  PrismaService: `production writer recordOperationRecordStatus() moves the
  record forward (REQUESTED -> INDETERMINATE)`, `... rewrites updated_at when the
  state is unchanged`, `... cannot move a record backward (INDETERMINATE ->
  REQUESTED)`.

### provider_callback_receipts

- Spec: feature 55 data model row: "state (`RECEIVED`, `APPLIED`, `DUPLICATE`,
  `CONFLICT`, `RECONCILED`, `REJECTED_LATE`) ... version"; FR-004 "durably record
  (and reconcile where required) the provider event"; FR-005 duplicate events
  acknowledged with the retained result.
- Backend: `backend/src/integrations/provider-callback-receipt-store.helper.ts:139`
  (duplicate: `delivery_nonces` = last 16 of old + new, `duplicate_count + 1`);
  `provider-callback-reconciliation.service.ts:102` (state from
  RECONCILABLE_STATES RECEIVED/CONFLICT/DUPLICATE -> RECONCILED/REJECTED_LATE,
  `version + 1`, compare-and-set on version).
- Allowed: duplicate delivery (state and version unchanged, count + 1, nonces =
  last 16 of old || one nonce) or reconciliation (RECEIVED|CONFLICT|DUPLICATE ->
  RECONCILED|REJECTED_LATE, version + 1, nonces and count unchanged);
  `updated_at` with either. Event identity, digest, provider, account,
  environment, key, received/verified times, retained result, intent/effect
  immutable. No delete (also by tenant/organization cascade), no truncate.
  RECEIVED -> APPLIED is listed by the spec but no code path writes it and no
  effect port is bound in V1: refused, titled NOT_PROVEN.
- Trigger: `provider_callback_receipts_history_guard`,
  `provider_callback_receipts_no_truncate` ->
  `public.bp_provider_callback_receipts_history_guard()` (same migration).
- Tests (`backend/src/integrations/provider-callback-history-guard.postgres.integration.spec.ts`,
  describe `provider_callback_receipts`): `allows a duplicate delivery to append
  its nonce and count once`, `allows the retained-nonce window to drop the oldest
  of 16`, `allows the reconciliation %#: %s -> %s with version + 1` (4), `allows
  an updated_at-only touch`, `refuses a change to the receipt fact (digest|...|
  tenant)` (12), `refuses a second outcome and a backward state`, `refuses an
  undeclared state move (...)` (6), `NOT_PROVEN: feature 55 RECEIVED -> APPLIED
  is undecided (no effect port is bound in V1); refused`, `refuses a malformed
  duplicate delivery (...)` (5), `refuses DELETE and TRUNCATE`, `refuses a tenant
  hard delete that would cascade into a receipt (accepted feature 14 behaviour)`.

### provider_callback_reconciliations

- Spec: feature 55 FR-005 "a late or conflicting callback MUST be recorded and
  routed to reconciliation, never applied blindly".
- Backend: `provider-callback-reconciliation.service.ts:117` `updateMany WHERE
  outcome IS NULL SET outcome, actor_id`.
- Allowed: `outcome` once from NULL, in the same update that names the actor
  (`actor_id` from NULL, or kept when already that actor). Nothing else changes.
  No delete, no truncate.
- Trigger: `provider_callback_reconciliations_history_guard`,
  `provider_callback_reconciliations_no_truncate` ->
  `public.bp_provider_callback_reconciliations_history_guard()` (same migration).
- Tests (same file, describe `provider_callback_reconciliations`): `allows the
  one outcome on an open reconciliation, naming the actor`, `refuses a second
  outcome|the outcome cleared|a different actor on a decided row|an outcome
  without an actor|an actor without an outcome`, `refuses a change to the
  reconciliation fact (digest|kind|receipt|reason|intent|created time|digest
  with an otherwise allowed outcome)`, `refuses DELETE and TRUNCATE`.

### webhook_outbox

- Spec: feature 76 data model row "Immutable; retention-bounded; inserted in the
  same transaction as the originating business change"; FR-008 "Payload
  retention, tenant deletion and subscription revocation MUST be explicit";
  Security section "tenant deletion purges immediately".
- Backend: `backend/src/queues/webhook-retention.service.ts`
  `purgeExpired()` (update `payload = {}`, `payload_purged_at = now` WHERE
  `expires_at < now AND payload_purged_at IS NULL`; delete WHERE
  `payload_purged_at IS NOT NULL` and no `webhook_deliveries` row) and
  `purgeTenant()` (delete WHERE `tenant_id`, after deleting that tenant's
  deliveries; no caller yet, its own OPEN QUESTION).
- Allowed UPDATE: only the one-time purge (`payload_purged_at` NULL -> value,
  `payload` -> `{}`, `expires_at` set and earlier than the purge time).
- Allowed DELETE, exactly the rows `webhook-retention.service.ts` may delete:
  (a) retention: `payload_purged_at` set, `payload = {}` and no
  `webhook_deliveries.outbox_id` references the event; (b) tenant purge: the
  event's tenant has `status = 'decommissioned' AND is_active = false` (the
  state `platform-tenant-decommission.helper.ts` writes). (b) is the strictest
  database-visible precondition the current `purgeTenant()` can meet; which
  control-plane operation may purge a tenant is still open in FR-008, so its
  test is titled NOT_PROVEN. A cascade from a tenant/organization hard delete
  is refused unless (a) holds (the parent row is gone, so (b) cannot hold).
- Trigger: `webhook_outbox_history_guard`, `webhook_outbox_no_truncate` ->
  `public.bp_webhook_outbox_history_guard()`
  (`supabase/migrations/20261127010200_gate73_guarded_history_webhook_outbox.sql`).
- Tests (`backend/src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts`):
  `allows the one-time payload purge of an expired event`, `allows the retention
  delete of a purged event no delivery references`, `NOT_PROVEN: FR-008 tenant
  purge precondition (...); allowed only for a decommissioned tenant's events`,
  `refuses the payload purge of an unexpired event|an event with no expiry|an
  event purged already`, `refuses a payload change outside the purge (...)` (3),
  `refuses a change to the event fact (...)` (7), `refuses the delete of an
  unpurged event of an active tenant|a purged event a delivery still
  references`, `refuses a tenant hard delete that would cascade into an unpurged
  event (accepted feature 14 behaviour)`, `refuses TRUNCATE`, and through the
  real PrismaService: `production purgeTenant() refuses an active tenant (...)`,
  `production purgeTenant() purges a decommissioned tenant's events`,
  `production purgeExpired() purges expired payloads once and deletes only
  unreferenced purged events`.

### research_results and research_review_receipts

- Spec: feature 77 data model row `research_results` "Immutable"; FR-016 "issue
  an immutable research result"; FR-013 "review and receipt states and deadlines
  MUST be durable and independently recoverable"; Retention and deletion
  "deletion requests respect statutory retention of results". The spec does not
  say a project with results may be deleted; it says retention is respected, so
  the delete is refused.
- Backend: no direct update/delete. `DELETE /research-projects/:id`
  (`backend/src/academic/research-projects.controller.ts`) ->
  `research-project-delete.helper.ts` `tx.research_projects.deleteMany`, which
  cascaded into both tables (and into receipts through `examiner_appointments`).
- Change: `research_results_project_id_fkey`,
  `research_review_receipts_project_id_fkey` and
  `research_review_receipts_appointment_id_fkey` re-created `ON DELETE RESTRICT`;
  the delete helper maps PostgreSQL's refusal (Prisma `P2003`) to `409 Conflict`
  "Cannot delete research project: it has recorded research results or examiner
  review receipts, which are retained." The controller documents the 409. Both
  tables get the plain raising trigger: no UPDATE, DELETE or TRUNCATE.
- Trigger: `research_results_append_only`, `research_results_no_truncate`,
  `research_review_receipts_append_only`, `research_review_receipts_no_truncate`
  -> `public.bp_research_history_append_only()`
  (`supabase/migrations/20261127010300_gate73_research_results_survive_project_delete.sql`).
- Tests (`backend/src/academic/research-history-guard.postgres.integration.spec.ts`):
  `refuses UPDATE of research_results|research_review_receipts (%#)` (4),
  `refuses DELETE and TRUNCATE of research_results|research_review_receipts`,
  `the database refuses deleting a project with a result|a project with a review
  receipt|an examiner appointment with a review receipt (ON DELETE RESTRICT)`,
  `refuses a tenant hard delete that would cascade into retained research
  history (accepted feature 14 behaviour)`, and through the real PrismaService:
  `DELETE /research-projects/:id (deleteResearchProject) answers 409 for a
  project with a result and keeps it`, `... answers 409 for a project with a
  review receipt and keeps it`, `... still deletes a project with no result or
  receipt, with its audit row`. Unit (mocked):
  `backend/src/academic/research-projects-record-integrity.spec.ts` `feature 77:
  a project with retained results or review receipts is a 409 and writes no
  audit row`, `positive control: any other delete failure is surfaced
  unchanged`.

## Checker (`node scripts/check-migration-review.mjs`, unchanged)

- Before (at `5f8d8224d5`): 38 `HISTORY_NOT_APPEND_ONLY` lines, including one
  for each of the 8 tables.
- After: 30 lines; the only difference is that the 8 lines for these tables are
  gone. The checker accepts the guards because each table now has a BEFORE
  UPDATE and a BEFORE DELETE trigger whose function contains `RAISE EXCEPTION`.
- The gate still exits 1 before and after (`FAIL: migration review (FR-007 /
  FR-015)`), because of findings outside this scope (the other 30 history
  tables, RESTORE_PATH_MISSING, SCOPE_INVALID, INDEX_MISSING), which belong to
  the other gate 73 job.

## How the PostgreSQL proofs run

The five specs read `BP_GUARDED_HISTORY_POSTGRES_URL`, which must name a local
`brightpath_guarded_history_*` database already carrying the whole migration
chain (bootstrap `supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql`,
then every `supabase/migrations/*.sql` in sorted order, as gate [17]'s writer
database is built). Without the variable each file registers only its admission
case. Fixture rows are committed with `session_replication_role = 'replica'`;
every assertion runs at `origin` in a transaction that rolls back, except the
production-writer cases, which commit and are cleaned up by the suite.

Gate [17] (`scripts/run-r124-finance-postgres-regression.sh`) runs a fixed file
list and `scripts/**` is outside this change's write scope, so these five specs
are not yet wired into gate [17]; that is an open item for the owner of the
runner.

## Open questions

1. FR-011: is a withdrawn grade publication later marked superseded by a
   reissue? The guard refuses it (the code never does it).
2. FR-004: may a payout record skip a state its intent passed through
   (REQUESTED -> INDETERMINATE or SUCCEEDED)? Admitted because the code does it.
3. Feature 55: RECEIVED -> APPLIED (and setting intent/effect) is refused until an
   effect port is bound and the transition is specified.
4. FR-008: which control-plane operation may purge a tenant's outbox, and is
   `decommissioned` the right precondition? The guard admits the purge only for a
   decommissioned tenant.
5. Wiring the five specs into gate [17] needs a `scripts/**` change.
