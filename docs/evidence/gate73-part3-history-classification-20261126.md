# Gate [73], part 3: classification of the 38 HISTORY_NOT_APPEND_ONLY tables (2026-11-26)

Scope: classification only. No trigger, checker, baseline or existing migration
was changed. Input: the HISTORY_NOT_APPEND_ONLY appendix of
`docs/evidence/gate73-migration-review-debt-20261126.md`, re-derived in this job
with the checker's own exports (`replay`, `reviewTable`, `historyClassOf`) over
the content-based population (every migration not among the 264 files pinned at
`68076acae8`). The re-derived set is the same 38 tables.

## Method

- Owning spec: the creating migration's feature, and `rg -w <table>` over
  `features/`, `docs/architecture/` and `specs/`. "No table row" means that
  search found no line naming the table.
- Update/delete paths, all at this commit:
  - backend non-test source (`backend/src`, excluding `*.spec.ts`/`*.test.ts`):
    Prisma `update`, `updateMany`, `upsert`, `delete`, `deleteMany`; raw
    `UPDATE`, `DELETE FROM`, `TRUNCATE`; `INSERT ... ON CONFLICT ... DO UPDATE`;
    nested relation writes;
  - SQL functions and triggers in `supabase/migrations/*.sql` (same patterns);
  - foreign keys in both directions with their `ON DELETE` action, read from
    the catalog of a whole-chain PGlite replay (`scripts/lib/pglite-whole-chain-replay.mjs`,
    676 files, 0 failures). Actions: CASCADE (c), RESTRICT (r), NO ACTION (a);
  - Edge Functions (`supabase/functions/**`): no file names any of the 38;
  - seeds (`deploy/selfhost/seed/**`, `supabase/seed.sql`): no file names any of the 38;
  - tests: no backend spec or `supabase/migrations/tests` file updates, deletes
    or truncates any of the 38 directly. Indirect teardown: the backend
    integration fixture `backend/src/events/event-feed-two-instance.fixture.ts:183-185`
    deletes the `schools`, `organizations` and `tenants` rows it created. Through
    ON DELETE CASCADE that statement reaches every table below whose
    tenant/organization FK cascades (the fixture inserts no rows into them).
- Parent deletes that reach these tables through CASCADE: backend non-test code
  has no hard delete of `tenants` (`backend/src/platform/platform-tenant-decommission.helper.ts`
  says "Deliberately NOT a hard delete") or of `organizations`. It does
  hard-delete `research_projects`: `DELETE /research-projects/:id`
  (`backend/src/academic/research-projects.controller.ts:87` →
  `research-project-delete.helper.ts:21` `tx.research_projects.deleteMany`).
- A BEFORE DELETE trigger that raises also blocks a cascade from a parent, so a
  tenant or organization hard delete would fail wherever such a trigger exists.

FR-015 (`features/feature-14-domain-persistence.md:100`) says:

> "Mutable business state MUST be versioned and financial, academic, provider, audit and issued-document history MUST be append-only or superseding; soft deletion MUST end only active memberships and visibility where the domain contract says so (student soft-delete cascades only to active memberships)."

INV-TENANCY-030 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`) lists the
kinds as: "A history table (lifecycle transition, exit, membership end event,
release label, or a financial, academic, provider, audit or issued-document
history) MUST reject UPDATE and DELETE through BEFORE triggers whose function
raises an exception, or MUST record change through a superseding-version column."

The checker assigns the kind from the table name (`historyClassOf` in
`scripts/check-migration-review.mjs`), so the "class" column is a name match,
not a domain decision.

Catalog facts that hold for every one of the 38: no BEFORE UPDATE/DELETE trigger
whose function raises; no anon/authenticated grant. `assignment_result_reads` and
`export_disclosure_receipts` grant `service_role` only INSERT and SELECT. Every
other table grants `service_role` DELETE, INSERT, REFERENCES, SELECT, TRIGGER,
TRUNCATE and UPDATE.

## Summary

| verdict | count | tables |
|---|---|---|
| HISTORY | 12 | activity_results, alumni_regulator_correction_receipts, asset_receipts, assignment_result_reads, export_disclosure_receipts, finance_payment_dispute_events, grade_conflicts, grade_reviews, university_exam_mark_entries, university_exam_result_approvals, university_exam_result_decisions, webhook_mutation_intents |
| HISTORY-BUT-MUTATED | 8 | grade_appeals, grade_publications, payouts, provider_callback_receipts, provider_callback_reconciliations, research_results, research_review_receipts, webhook_outbox |
| STATE | 18 | audit_chain_heads, audit_exceptional_grants, audit_integrity_leases, audit_search_snapshots, auth_mfa_code_receipts, finance_payment_disputes, grade_current_projections, lms_topic_view_marks, lms_video_callback_holds, native_offline_intent_receipts, payment_methods_tokens, provider_callback_accounts, webhook_deliveries, webhook_event_types, webhook_retention_policies, webhook_signing_keys, webhook_subscriptions, webhook_verification_challenges |

Count check: 12 + 8 + 18 = 38. `research_results` and `research_review_receipts`
are called immutable or durable by their spec but are HISTORY-BUT-MUTATED
because a parent delete cascades into them.

Corrections to the part-2 static scan (section 7(a)2 of the debt document):

- `lms_topic_view_marks` is not "safe by static scan". It is written by
  `INSERT ... ON CONFLICT (topic_id, viewer_id) DO UPDATE SET last_counted_at = NOW()`
  in `backend/src/lms/lms-forum-topic-read.helper.ts:52`.
- `audit_integrity_leases` is also written by `INSERT ... ON CONFLICT ... DO UPDATE`
  (`backend/src/audit/audit-integrity-pass.helper.ts:109`), as well as the raw
  `UPDATE` at line 120.
- `research_results` and `research_review_receipts` have no direct backend
  update/delete call, but their `project_id` FK is ON DELETE CASCADE to
  `research_projects`, which the backend hard-deletes. `research_review_receipts`
  also cascades from `examiner_appointments`. No backend delete of
  `examiner_appointments` was found.
- `webhook_mutation_intents`, `webhook_event_types` and `webhook_retention_policies`
  have no update/delete path. Only `webhook_mutation_intents` is history-like.

## Per-table classification

Columns: table (creating migration; checker class) | owning spec and requirement;
FR-015 kind | every update/delete path | verdict and reason.

| table | spec and FR-015 kind | update / delete paths | verdict |
|---|---|---|---|
| activity_results (`20261110124159_activity_versioned_records`; academic) | Feature 03, `features/feature-03-activities.md:220`: "`activity_results` / `activity_result_versions` … immutable, append-only". FR-015 kind: academic (a result). | Backend: none. SQL: none. FK out: tenants (c), organizations (c), activity_participation_records (r). FK in: activity_recognitions (r), activity_result_versions (r). | HISTORY. Nothing legitimate mutates it. A trigger would also block tenant/organization cascade deletes. |
| alumni_regulator_correction_receipts (`20261110124444_49_alumni_outcomes_international`; financial) | Feature 49 FR-010: "MUST retain authentic correction receipts". No table row. FR-015 kind: none literally; "receipt" matched financial by name. It is a regulator-submission record that the spec requires to be retained. | Backend: none (create/read only). FK out: tenants (c), organizations (c), alumni_regulator_submissions (a). FK in: none. | HISTORY (retained receipt; the "financial" label is a name artefact). |
| asset_receipts (`20261110124424_58_asset_stock_journeys`; financial) | Feature 58, `feature-58-asset-stock-journeys.md:235`: "accepted/refused/excess quantities, original delivery reference; `unique(commitment_line_id, delivery_ref)` for idempotent duplicate handling". FR-015 kind: not named; a goods-receipt fact, "receipt" matched financial. | Backend: none. FK out: tenants (c), purchase_commitments (r). FK in: asset_receipt_lines (r). | HISTORY (recorded delivery fact; nothing mutates it). |
| assignment_result_reads (`20261110124355_lms_assignment_journey`; academic) | Feature 64, `feature-64-lms-assignment-journey.md:210`: "`result_id`, `student_id`, `read_at`, tenant, leaf … `unique(result_id, student_id)`". FR-015 kind: not an academic history itself ("result" matched); a read receipt. | Backend: none. Grants: service_role INSERT, SELECT only, so UPDATE/DELETE are already refused by privilege. FK out: tenants (c), students (r), assignment_results (r). | HISTORY. Already append-only by grant; the checker reads triggers and superseding columns only, not grants. |
| audit_chain_heads (`20261110124408_78_security_audit_evidence`; audit) | Feature 78 FR-004 (manifest carries a "chain head hash"). No table row. Migration comment: "One row per chain scope; the row lock serializes appends within a scope". FR-015 kind: not audit history; it is the head pointer of the audit chain. | Backend: `tx.audit_chain_heads.updateMany` at `backend/src/audit/audit-chain.helper.ts:74`, `audit-platform-chain.helper.ts:111` and `:282` (last_sequence, last_hash, updated_at on every append). FK out: tenants (c). | STATE. A mutable pointer updated on every audit append by design; the audit facts are the history. |
| audit_exceptional_grants (`20261110124408_78_security_audit_evidence`; audit) | Feature 78, `feature-78-security-audit.md:172`: "`grantee_id`, `approver_id`, `purpose`, `expires_at`, `revoked_at` … Two distinct principals; expiry mandatory". FR-015 kind: not audit history; an access grant with a lifecycle. | Backend: `tx.audit_exceptional_grants.updateMany` at `backend/src/audit/audit-access-grant.service.ts:120` (approve) and `:151` (revoke, followed by `writeAuditDisclosureReceipt`). FK out: tenants (c). FK in: audit_disclosure_receipts (a). | STATE. Approve/revoke are state transitions; the disclosure receipt records them. |
| audit_integrity_leases (`20261110124539_78_audit_integrity_lease_platform_receipts`; audit) | Feature 78. No table row. Columns lease_key, holder, acquired_at, expires_at. FR-015 kind: none; a lease (mutex). | Backend: `INSERT ... ON CONFLICT ... DO UPDATE` at `backend/src/audit/audit-integrity-pass.helper.ts:109`; raw `UPDATE public.audit_integrity_leases SET expires_at = now()` at `:120`. No FKs. | STATE. |
| audit_search_snapshots (`20261110124417_37_tenant_isolation`; audit) | Feature 37, `feature-37-tenant-isolation.md:185`: "Opaque id; bound to principal, tenant and leaf; a null `organization_id` is never a wildcard (ADR-006); expiry enforced". FR-015 kind: not audit history; an expiring search handle over audit data. | Backend: none (create/read only). FK out: tenants (c), organizations (c), schools (c). | STATE. No code mutates it today, but it is an expiring working handle, not a record of what happened. An append-only trigger would forbid any expiry purge. |
| auth_mfa_code_receipts (`20261119210000_bff_mfa_session_binding`; financial) | Feature 05 FR-015: "One-use credential success MUST replay only its exact operation". Migration comment: "Identity assurance replay receipts (closed control-plane class). No codes or factor secrets." FR-015 kind: none; "receipt" matched financial. | Backend: raw `DELETE FROM public.auth_mfa_code_receipts … AND expires_at <= clock_timestamp()` at `backend/src/auth/web-ceremonies/mfa-replay-receipt.helper.ts:18`. FK out: bff_session_principals (c). | STATE. A replay-window cache whose expired rows are deleted by design. |
| export_disclosure_receipts (`20261110124425_52_cohort_export_lifecycle`; financial) | Feature 52, `feature-52-api-cohort-export.md:194`: "append-only (no UPDATE/DELETE grant); … written before or atomically with the grant". FR-015 kind: audit-like disclosure record ("receipt" matched financial). | Backend: none. Grants: service_role INSERT, SELECT only. FK out: export_jobs (r). No tenant cascade. | HISTORY. Already append-only by grant, as the spec requires; the checker cannot see grants. |
| finance_payment_dispute_events (`20261110124407_19_finance_waivers_disputes`; financial) | Feature 19 FR-024: "standing, evidence access, deadlines, provider states, provisional treatment, notice/appeal and resolution remain versioned and exact". No table row. FR-015 kind: financial history (dispute events). | Backend: none (create only). FK out: tenants (c), organizations (r), finance_payment_disputes (r). | HISTORY. |
| finance_payment_disputes (`20261110124407_19_finance_waivers_disputes`; financial) | Feature 19 FR-024 (above). No table row. FR-015: "Mutable business state MUST be versioned"; it has `version`, `status`, `updated_at`. | Backend: compare-and-set `tx.finance_payment_disputes.updateMany` on `(id, status 'open', version)` at `backend/src/finance-collection/finance-dispute.service.ts:140`. FK out: tenants (c), organizations (r), payments (r), students (r). FK in: finance_payment_dispute_events (r). | STATE. Versioned mutable dispute state; its history is `finance_payment_dispute_events`. |
| grade_appeals (`20261110124413_01_academic_publication`; academic) | Feature 01, `feature-01-academic-publication.md:357` (columns incl. `reviewer_id`, `outcome`, `correction_version_id`); BP-CAND-0592: "Handle accessible grade appeals through independent decisions and immutable dependent-projection supersession." FR-015 kind: academic (an appeal decision is part of the grade's history). | Backend: `tx.grade_appeals.updateMany` (status FILED → outcome, reviewer, reason) at `backend/src/academic-publication/grade-appeal.service.ts:150`. Trigger: `grade_target_exists` AFTER INSERT/UPDATE (validates; not a guard). FK out: all RESTRICT/NO ACTION, no cascade. | HISTORY-BUT-MUTATED. The decision is written by updating the filed row. A superseding design would need an insert-only `grade_appeal_decisions` row (unique per appeal) carrying outcome, reviewer, conflict flag and reason, leaving the filing row immutable. |
| grade_conflicts (`20261110124413_01_academic_publication`; academic) | Feature 01 FR-004: concurrent edits and offline replay "MUST retain authored intent without publishing". No table row. FR-015 kind: academic. | Backend: none (create only). Trigger: `grade_target_exists` AFTER INSERT/UPDATE (validates only). FK out: RESTRICT/NO ACTION only. | HISTORY. |
| grade_current_projections (`20261110124413_01_academic_publication`; academic) | Feature 01 FR-010: "stale current projections MUST be fenced through catch-up". No table row. FR-015 kind: none; a projection of grade history. | Backend: `tx.grade_current_projections.upsert` at `backend/src/academic-publication/grade-projection.helper.ts:29`. FK out: RESTRICT/NO ACTION only. | STATE. A current-value projection updated by design; `grade_versions` is the append-only history (it already has a raising guard). |
| grade_publications (`20261110124413_01_academic_publication`; academic) | Feature 01, `feature-01-academic-publication.md:356`: "`grade_version_id`, `audience`, `published_by`, `published_at`, `withdrawn_at`, `withdrawn_reason`". FR-015 kind: academic (publication history). | Backend: `tx.grade_publications.updateMany` at `backend/src/academic-publication/grade-publication.service.ts:97` (marks the earlier publication superseded) and `:171` (withdrawal). Self-FK `superseded_by_publication_id` (r); FK in: grade_current_projections (r). No cascade. | HISTORY-BUT-MUTATED. Supersession and withdrawal rewrite the earlier row. It has a superseding column, `superseded_by_publication_id`, but the checker's `SUPERSEDING_COLUMN` regex accepts only `superseded_by`, `superseded_by_id`, `supersedes`, `supersedes_id`, `superseded_at` or `superseding_*`. A conforming design needs insert-only supersession/withdrawal rows, or a guard trigger that permits only the one-time NULL→value set of those columns. Either way the checker would also need to recognise it. |
| grade_reviews (`20261110124413_01_academic_publication`; academic) | Feature 01, `feature-01-academic-publication.md:355`: "unique one decision per (version, kind, reviewer)". FR-015 kind: academic. | Backend: none. FK out: RESTRICT/NO ACTION only. | HISTORY. |
| lms_topic_view_marks (`20261110124403_68_lms_forum_topics_replies`; academic) | Feature 68 FR-002: "View and reply counters MUST remain bounded telemetry and MUST NOT grant content access". No table row. FR-015 kind: none; "mark" matched academic. | Backend: `INSERT ... ON CONFLICT (topic_id, viewer_id) DO UPDATE SET last_counted_at = NOW()` at `backend/src/lms/lms-forum-topic-read.helper.ts:52`. Trigger: `lms_topic_view_marks_bump_version_no` BEFORE UPDATE (`lms_bump_version_no`, does `NEW.version_no := OLD.version_no + 1`, does not raise). FK out: lms_topics (c). | STATE. A view-dedupe marker updated by design. |
| lms_video_callback_holds (`20261110124515_72_lms_video_provider`; provider) | Feature 72; migration comment: "authenticated callbacks whose provider session is not yet reconciled are HELD here, never applied and never dropped silently". No table row. FR-015 kind: provider, by name. | Backend: `tx.lms_video_callback_holds.updateMany` (state → applied/rejected, settled_at) at `backend/src/lms/video-participation/lms-video-callback-store.helper.ts:193`. Trigger: `lms_video_callback_holds_bump_version_no` BEFORE UPDATE (does not raise). FK out: tenants (c), organizations (c). | STATE. A holding queue whose rows settle; nothing deletes them. |
| native_offline_intent_receipts (`20261110124447_25_native_offline_intent_receipts`; financial) | Feature 25; migration header: "durable offline intent receipt … so a retry after a lost response reads status by intent". FR-015 kind: none; "receipt" matched financial. | Backend: no update/delete call found (create/read only). Schema: `state IN ('received','committed','indeterminate','failed')` plus `updated_at`, i.e. designed to change state. FK out: tenants (c), organizations (c). | STATE. A status record by design. An append-only trigger would forbid the state column's purpose. |
| payment_methods_tokens (`20261110124418_75_provider_money_messages_identity`; financial) | Feature 75, `feature-75-provider-money-messages-identity.md:198`: "No PAN or CVV columns exist; unique token per tenant; `provider_token` encrypted at rest". FR-015 kind: none; a payer's tokenized method reference, not a money movement. | Backend: none. FK out: operation_intents (a). | STATE. A payment-method reference that will need revocation or rotation; not history. |
| payouts (`20261110124418_75_provider_money_messages_identity`; financial) | Feature 75 FR-004: "A valid payout MUST advance only through declared states, preserve identity after response loss". Row at `:199`: "Money as integer minor units with currency CHECK". FR-015 kind: financial. | Backend: `tx.payouts.updateMany({ where, data: { status, updated_at } })` at `backend/src/finance/provider-operation-records.helper.ts:46`. FK out: operation_effects (a), operation_intents (a). No cascade. | HISTORY-BUT-MUTATED. Amount, currency and intent binding are financial facts, but `status` is rewritten. A superseding design keeps the payout row immutable and moves status to insert-only transitions (feature 75 already has `operation_effect_transitions`), or uses a guard trigger that allows only declared forward status changes. |
| provider_callback_accounts (`20261110124415_55_api_provider_observability`; provider) | Feature 55 FR-001 ("tenant and account routing"). No table row. Columns include `key_refs`, `enabled`. FR-015 kind: none; routing configuration. | Backend: none (read only). FK out: tenants (c), organizations (c). | STATE (configuration). |
| provider_callback_receipts (`20261110124415_55_api_provider_observability`; provider) | Feature 55, `feature-55-api-provider-observability.md:185`: "state (`RECEIVED`, `APPLIED`, `DUPLICATE`, `CONFLICT`, `RECONCILED`, `REJECTED_LATE`) … version". FR-004: "The handler MUST durably record (and reconcile where required) the provider event". FR-015 kind: provider history. | Backend: `tx.provider_callback_receipts.updateMany` at `backend/src/integrations/provider-callback-receipt-store.helper.ts:139` (duplicate handling) and `backend/src/integrations/provider-callback-reconciliation.service.ts:102` (state, version + 1). FK out: tenants (c), organizations (c), provider_operation_contracts (a). FK in: provider_callback_reconciliations (c). | HISTORY-BUT-MUTATED. The spec defines a mutable state column on the receipt. A superseding design keeps the receipt (event identity, digest, received_at) immutable and records state changes and duplicates as insert-only rows. |
| provider_callback_reconciliations (`20261110124415_55_api_provider_observability`; provider) | Feature 55 FR-005: "a late or conflicting callback MUST be recorded and routed to reconciliation". No table row. FR-015 kind: provider history. | Backend: `tx.provider_callback_reconciliations.updateMany` (sets `outcome` where `outcome` is null) at `backend/src/integrations/provider-callback-reconciliation.service.ts:117`. FK out: provider_callback_receipts (c), tenants (c), organizations (c). | HISTORY-BUT-MUTATED. The outcome is filled in by update. A superseding design writes the outcome as its own insert-only row. The cascade from receipts would also be blocked by a trigger. |
| research_results (`20261110124241_research_results`; academic) | Feature 77, `feature-77-research-supervision.md:292`: "`research_results` … Immutable". FR-015 kind: academic. | Backend: no direct call. Cascade: `project_id` → research_projects ON DELETE CASCADE, and `DELETE /research-projects/:id` hard-deletes projects (`research-project-delete.helper.ts:21`). FK out also: tenants (c), organizations (a). | HISTORY-BUT-MUTATED (by cascade). The spec says immutable, but deleting a project deletes its results. A conforming design needs the FK changed to RESTRICT, or project deletion replaced by soft deletion. A raising BEFORE DELETE trigger alone would make the project delete fail. |
| research_review_receipts (`20261110124350_research_review_receipts`; financial) | Feature 77 FR-013: "review and receipt states and deadlines MUST be durable and independently recoverable". No table row. FR-015 kind: academic review receipt ("receipt" matched financial). | Backend: no direct call. Cascade: research_projects (c), which the backend hard-deletes (as above), and examiner_appointments (c), with no backend delete found. FK out also: tenants (c), organizations (a). | HISTORY-BUT-MUTATED (by cascade). Same remedy as research_results. |
| university_exam_mark_entries (`20261110124248_tertiary_exam_results`; academic) | Feature 87 FR-017: "Results MUST be published as immutable moderated versions: authorised graders enter versioned marks against pseudonymous scripts". Migration comment: "Versioned marks." FR-015 kind: academic. | Backend: none. FK out: university_exam_registrations (a). FK in: university_exam_result_approvals (a), university_exam_result_versions (a). No cascade. | HISTORY. |
| university_exam_result_approvals (`20261110124248_tertiary_exam_results`; academic) | Feature 87 FR-017 (above). Migration comment: "A mark may carry at most one approval of each kind". FR-015 kind: academic. | Backend: none. FK out: university_exam_mark_entries (a). | HISTORY. |
| university_exam_result_decisions (`20261110124248_tertiary_exam_results`; academic) | Feature 87; migration comment: "Each keeps its own reason, notice reference and open appeal state; a decision is never created by publication". FR-015 kind: academic. | Backend: none. FK out: university_exam_result_versions (a). The `appeal_status` column suggests a future update path; none exists today. | HISTORY. If appeal status is ever changed in place, it becomes HISTORY-BUT-MUTATED and needs an insert-only appeal-state row. |
| webhook_deliveries (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `feature-76-provider-webhook-delivery.md:220`: "`attempt`, `lease_owner`, `lease_expires_at`, `status` … attempts are rows or counters, never new identities". FR-008: "Payload retention, tenant deletion and subscription revocation MUST be explicit". FR-015 kind: provider, by name; it is delivery state. | Backend: `updateMany` at `backend/src/queues/processors/webhook.processor.ts:99`, `:212`, `backend/src/queues/provider-webhook-delivery.service.ts:97`, `backend/src/integrations/integrations-webhooks-mutations.helper.ts:127`; `deleteMany` at `backend/src/queues/webhook-retention.service.ts:27` (tenant purge, no caller yet) and `:60` (age purge). FK out: webhook_outbox (c), webhook_subscriptions (c), tenants (c), organizations (c). | STATE. Lease/attempt state by spec, purged by the retention rule. |
| webhook_event_types (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `:217`: "Control-plane catalogue class (no `tenant_id`, closed class, server-derived scope, independent review)". FR-015 kind: none. | Backend: none. No FKs. | STATE (catalogue configuration). |
| webhook_mutation_intents (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76; no table row. Columns intent_id, operation, request_digest, subscription_id, result; `UNIQUE (tenant_id, intent_id)`. FR-015 kind: none literally; an idempotency ledger. | Backend: none (create/read only). FK out: tenants (c), organizations (c). | HISTORY. An insert-only replay record; replay must return the original result, so nothing should mutate it. It is not an FR-015 kind, so an owner may prefer to treat it as idempotency state. |
| webhook_outbox (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `:219`: "Immutable; retention-bounded; inserted in the same transaction as the originating business change". FR-015 kind: provider history. | Backend: `webhook-retention.service.ts:28` `deleteMany` (tenant purge), `:65` `updateMany` (payload → `{}`, `payload_purged_at`), `:69` `deleteMany` (purged rows with no delivery). FK in: webhook_deliveries (c). FK out: tenants (c), organizations (c). | HISTORY-BUT-MUTATED. The spec says immutable and retention-bounded, and FR-008 requires the purge. A conforming design needs a guard that refuses UPDATE/DELETE except a one-time payload purge (payload → `{}` while `payload_purged_at` goes NULL→value) and a retention-authorized delete. That needs a narrowly scoped trigger function, not a blanket refusal. |
| webhook_retention_policies (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76 FR-008 (retention explicit). No table row. FR-015 kind: none. | Backend: none (read via `currentRetentionPolicy`). No FKs. | STATE (versioned configuration). |
| webhook_signing_keys (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `:218`: "No plaintext column; previous key valid only to `valid_until`". FR-015 kind: none; key material with a lifecycle. | Backend: `updateMany` at `backend/src/integrations/integrations-webhooks-keys.service.ts:137`, `:141`, `backend/src/integrations/integrations-webhooks-mutations.helper.ts:123`, `backend/src/queues/webhook-retention.service.ts:30` (revoke, blank secret). FK out: webhook_subscriptions (c), tenants (c), organizations (c). | STATE. |
| webhook_subscriptions (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `:215`: "`version` for compare-and-set". FR-015 kind: none; versioned configuration. | Backend: `update`/`updateMany` at `backend/src/integrations/integrations-webhooks.service.ts:97`, `integrations-webhooks-mutations.helper.ts:63`, `:119`, `integrations-webhooks-keys.service.ts:95`, `:152`, `backend/src/queues/webhook-retention.service.ts:34`, `backend/src/queues/webhook-secret-migration.service.ts:141`. FK in: webhook_deliveries (c), webhook_signing_keys (c), webhook_verification_challenges (c). FK out: tenants (c), organizations (c). | STATE. |
| webhook_verification_challenges (`20261110124433_76_provider_webhook_delivery`; provider) | Feature 76, `:216`: "Challenge stored as a digest only; single use; expiry required". FR-015 kind: none. | Backend: `updateMany` (consume) at `backend/src/integrations/integrations-webhooks-keys.service.ts:79`; `deleteMany` at `backend/src/queues/webhook-retention.service.ts:29`. FK out: webhook_subscriptions (c), tenants (c), organizations (c). | STATE. A single-use challenge. |

## What the checker's `-- history:` declaration supports

Read from `scripts/check-migration-review.mjs` at this commit; the checker was not changed.

- `parseHeader` reads lines `-- history: table[=class], ...` from any migration.
  `replay` merges them into `declaredHistory` over the whole chain.
- `historyClassOf(table, declared)` returns `declared[table]` whenever the table
  is declared. Any declared value, including `none` or `STATE`, is a truthy
  class string, and `=` with no value becomes `'declared'`. Probe output in this
  job: `-- history: payouts=none` gives `historyClassOf = "none"`;
  `-- history: payouts=` gives `"declared"`. So the declaration can only add or
  rename a history class. **It cannot say that a table is not history.** There
  is no opt-out.
- Without a checker change, a table leaves HISTORY_NOT_APPEND_ONLY only by:
  - a raising BEFORE UPDATE and BEFORE DELETE trigger, created statically in a
    later migration;
  - a later `ADD COLUMN` whose name matches `SUPERSEDING_COLUMN`;
  - a `RENAME TO` whose new name does not match the pattern;
  - a baseline entry `{table, reason: "HISTORY_NOT_APPEND_ONLY", why}` with
    `ceiling` raised. That loosens the ratchet and needs an owner decision.

  Adding a superseding-named column, or renaming a table, only to silence the
  rule would misstate the design. It is not recommended for the 18 STATE tables.
- Grants are not read, so `assignment_result_reads` and
  `export_disclosure_receipts` stay findings even though UPDATE and DELETE are
  already refused by privilege.

## Consequences for the follow-up (not done here)

- A raising BEFORE UPDATE OR DELETE trigger can be added without breaking a
  known code path to the 12 HISTORY tables. Before adding one, note that 6 of
  them cascade from `tenants` (activity_results,
  alumni_regulator_correction_receipts, asset_receipts, assignment_result_reads,
  finance_payment_dispute_events and webhook_mutation_intents), and 3 of those
  also from `organizations` (activity_results,
  alumni_regulator_correction_receipts and webhook_mutation_intents). The trigger would turn a
  tenant or organization hard delete, and the event-feed integration teardown,
  into an error whenever rows exist. Today no backend non-test path hard-deletes
  either parent.
- The 8 HISTORY-BUT-MUTATED tables need the design change named in their row
  before any trigger.
- The 18 STATE tables need a checker mechanism to declare "not history" (a
  checker change for the CTO), or named baseline debt.
