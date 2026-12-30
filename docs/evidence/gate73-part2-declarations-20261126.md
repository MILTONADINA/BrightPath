# Gate [73] part 2: review declarations for unreleased migrations (2026-11-26)

Scope: the declaration-only findings of gate [73] (`scripts/check-migration-review.mjs`,
`INV-TENANCY-030`, feature 14 FR-007 / FR-014) measured in
`docs/evidence/gate73-migration-review-debt-20261126.md` (commit `064f6394f0`):
RESTORE_PATH_MISSING (902 tables in 286 creating files), SCOPE_INVALID (62 tables)
and DYNAMIC_DDL (8 files). Branch `fix/gate-n-decl-20261126`, base `064f6394f0`.

Nothing here changes the checker, its baseline, `scripts/ci-local-gates.sh`, the
control-plane allowlist or any of the 264 pre-existing migrations. Every change to a
`.sql` file is an added SQL comment line. All runs were local: a scratch copy and an
in-process PGlite replay, plus the repository's own disposable PostgreSQL 17 container
inside the migration regression gate. No hosted database, staging container
(`bp-v1-20261120-*`), shared Supabase stack or remote write was used.

## 1. Preconditions

### 1.1 None of the touched files is on `main`

`git fetch origin main` gave `99a57b27bae0593562991a6959736313d8e114d8`. The blob id of
every file this job touches (the 286 restore files, the scope files and the 8 dynamic-DDL
files: 292 files) was compared with every blob of
`git ls-tree -r origin/main supabase/migrations` (168 entries, 165 migrations):

    TARGET_FILES 292 BLOB_ON_ORIGIN_MAIN 0 IN_PRE264 0
    REVIEWED_411_ON_MAIN 0 of 416

(The 416 counts every `.sql` blob outside the 264, including five
`supabase/migrations/tests/fixtures/*.sql` files; none is on `main`.) The 287 files
changed by the commit are a subset of the 292.

### 1.2 What else binds migration bytes or text

| binder | what it binds | effect of a comment-only change | result here |
|---|---|---|---|
| `scripts/check-migration-rls.mjs` | sha256 pins of 8 + 6 + 3 + 2 + 6 legacy files (`DYNAMIC_DDL_LEGACY`, `VARIABLE_FORMAT_LEGACY`, `TENANT_RESOLVER_LEGACY`, `PRIVILEGE_LEGACY`, `AUTHORITY_FN_LEGACY`) | none: every pinned file is one of the 264 pre-existing files, none touched | PASS before and after |
| `scripts/check-grant-before-rls.mjs` | sha256 of each violation's detail text, not of files | none | PASS before and after |
| `scripts/loop-graph/nodes.mjs` | `path_set_sha256` over file paths | none: no path changes | not affected |
| `scripts/check_indices.mjs` | reads `pg_indexes` of the database in `DATABASE_URL` (loads `.env`); reads no migration file | none | not run (live database and `.env`) |
| `scripts/vendor-applied-ddl.mjs` -> `backend/prisma/applied-ddl.sql` | verbatim concatenation of migrations through `APPLIED_THROUGH` `20260726140338` | none: every touched file is named `202611...` | regenerated text identical to the committed file, before and after |
| `deploy/selfhost/migrate.sh` | applies files in name order with psql; no checksum or ledger hash | none | not run (it applies migrations) |
| `deploy/selfhost/staging/gen-staging-release-root.*` and `deploy/selfhost/staging-proofs/`, `deploy/selfhost/tests/` | the release root signs the boot policy bytes; no file there reads `supabase/migrations` content (the two tests that mention migrations check `migrate.sh` text and need a live stack) | none | no signed artifact or release root binds migration bytes |
| `scripts/masterpiece/corpus-contract.json` | inventory over `supabase/migrations/**` | changes; the integrator re-seals it | not edited (by instruction) |
| `scripts/migration-credential-scan.mjs`, `scripts/check-migration-only-ddl.mjs`, `scripts/check-migration-order.mjs`, `scripts/check-applied-schema-deps.mjs`, `scripts/check-prisma-applied-native-types.mjs`, `scripts/scan-unapplied-schema-deps.mjs`, `scripts/check-vendored-baseline-freshness.mjs`, `scripts/check-domain-persistence-contract.mjs`, `scripts/validate-schema.ts` (`.github/workflows/schema-validation.yml`) | text scans of migration content | only if a comment reads like SQL; the generator refuses SQL-like prose (section 3) | identical results before and after (section 6) |
| `scripts/cross-repo-contracts/*.test.mjs`, `supabase/migrations/tests/*.test.mjs`, backend specs that read migration files | text assertions and PGlite application of individual files | same rule | section 6 |

No signed artifact or release root binds migration bytes, so nothing here needed the owner.

## 2. What was added

`scripts/migration-review-declarations.json` is the reviewed source:

- `restore`: one note per creating file (286), with its classification and, for a
  non-additive file, a one-line summary;
- `scope`: 50 tables with a feature-14 class, an owner, the allowlist class it came
  from and the fact that justifies it;
- `undeclared`: 12 tables left without a class on purpose, with the reason.

`scripts/add-migration-review-declarations.mjs` writes them into 287 files (the 286
restore files plus `20261110124525_15_durable_process.sql`, which already had a restore
note and only needed two scope lines). Each restore note is a marked block directly
above the first statement:

    -- Review declarations (gate 73): generated by scripts/add-migration-review-declarations.mjs from scripts/migration-review-declarations.json; comment lines only.
    -- Restore path: ...
    --   ...
    -- End of review declarations.

Each scope line sits directly above that table's top-level `CREATE TABLE`, in the exact
form `parseHeader()` reads (`--   <table>  <CLASS>  owner: <x>`), followed by
`; declared by scripts/migration-review-declarations.json`. The checker's owner capture
stops at the `;`. For `country_profile_versions` and `country_profile_catalogue_events`
the existing header line (class, no owner) is untouched. The added line comes later in the
file and the checker keeps the last match, so only the `owner:` text is new.

## 3. The generator refuses any non-comment byte

`declareFile()`:

- finds insertion points with its own lexer. That lexer handles line and nested block
  comments, `'...'`/`E'...'` strings, quoted identifiers and dollar quotes. A point must be
  the start of a top-level statement that begins its own line, so nothing lands inside a
  function body or a literal;
- adds whole lines only. Each must match `^--( |$)`. Prose must not contain `;`, `$` or a
  verb-object pair that reads as SQL (`drop table`, `revoke ... on`, `create index` and the
  like), so text scanners cannot read a note as a statement;
- verifies the result in three ways before it returns. (1) The original lines appear in
  order and every other line is a comment. (2) `splitStatements(stripComments(...))` from
  `scripts/check-migration-rls.mjs` gives the same statements before and after. (3) The
  checker's own `parseHeader()` reads the restore note and each declared class and owner,
  declares no unintended class and no change to `-- history:` declarations.

`--check` rebuilds every file from the JSON. Earlier generated lines are recognised by
their markers, so a re-run is idempotent. It fails when any file differs.

Tests are in `scripts/fixtures/migration-review/FR-007.migration-review.test.mjs` (gate
[73]'s registered mutation-proof file, `node_test_floor ... 16`). Four tests were added:
the generator clears RESTORE_PATH_MISSING and SCOPE_INVALID on a fixture, is idempotent and
ignores a `CREATE TABLE` inside a dollar-quoted body, refuses a non-comment change,
SQL-like prose, a wrong note form, an unknown class and a multi-part owner, and `--check`
passes on the repository. A separate `scripts/add-migration-review-declarations.test.mjs`
was not created. Its registration needs a line in
`.github/workflows/workflow-guard-tests.yml` or `scripts/ci-local-gates.sh`, and this job
may change neither. `scripts/script-tests-registered.test.mjs` already fails at the base
commit with four orphans, and that count did not grow.

## 4. Restore notes: how each file was classified

The rule is taken from feature 14 FR-007 ("New tables MUST have recoverable migrations")
and from its Data Model and Rollout sections: "a backup/restore or forward-recovery plan",
"Each migration lists preconditions, validation query, restore path". The wording follows
the notes in migrations that already pass, for example
`20261110124419_14_domain_persistence.sql`, `20261117180000_organization_leaf_type_check.sql`
and `20261117200000_30_first_school_role_grants.sql`.

Each of the 286 files was classified from its SQL. Every statement was split with the
checker's splitter and matched against the objects that exist before the file. The
object state before the file comes from the checker's own `replay()` of all earlier files
(columns, triggers, policies) and from a text search of earlier files (constraint and index
names):

- **additive (187 files)**: every statement creates, or acts only on, objects created in
  the same file. The note names the reversal: the tables in foreign-key order (children
  first), then the functions, views and types. It lists the later migrations that mention
  these objects and must be reverted first, and says that rows written since apply are lost
  by the removal.
- **additive in effect (5 files)**: every statement on an earlier object is a no-op on this
  chain, and the note says why. In three files it is `CREATE UNIQUE INDEX IF NOT EXISTS` of an
  index that already exists. `20261110124404` requests the extension `btree_gist`, which
  `20261110124353` already created. `20261110124055` adds a constraint only when it is
  absent, and `20261110124020` always creates it first. See 4.2.
- **non-additive (94 files)**: alters, back-fills, renames, replaces or drops something
  that existed before, or changes grants, policies or triggers on an earlier table. The
  note opens with `Restore path: forward recovery`, says that removing the new objects is
  not a full restore, and names each change to an earlier object with its reversal (remove
  an added column, put back a replaced constraint, index, trigger or function body from the
  named earlier migration, restore an earlier default, and so on), in dependency order.
  Fifteen notes were written by hand after reading the SQL: 13 non-additive files and the
  two in-effect files `20261110124055` and `20261110124404`. They cover data moves,
  back-fills, inserts into earlier tables, role or extension creation, privilege revokes and
  the `20261110124433` rename. For those the note says what the SQL supports:
  - a copy back before removing a table that now holds the moved data (`20261110124115`,
    `20261110124541`);
  - that a back-fill writes only new columns (`20261110124334`, `20261110124338`,
    `20261110124408`, `20261110124513`);
  - that revokes and RLS are protections that stay (`20261110124408`, `20261110124433`,
    `20261110124438`, `20261110124449`);
  - that the cluster-wide role is the owner's to remove (`20261110124440`);
  - that the back-filled relationship rows need a reviewed removal by their deterministic
    ids, or the flag stays off (`20261110124554`).

About the files with nearby wording in an unaccepted form ("Rollback", "Reversal",
"Reverse script", "Down path", "Reversible", "Expand-only", "Forward-only"): every
non-additive file was searched for header claims that contradict its classification ("no
existing table/column/row/data ...", "nothing existing", "untouched", "not modified"), and
each hit was read. Each note restates the file's own rollback meaning in the accepted form,
except where that wording is wrong. One file contradicts its classification: `20261110124433_76_provider_webhook_delivery.sql`: its header says
"Expand-only: no existing table or row is changed", but the file renames the baseline
`webhook_deliveries` to `webhook_deliveries_legacy` and freezes it. Its note states the
rename and the reversal of the set-aside, and says that the header line is out of date.
Other headers that say "no existing column is changed" while adding an index or trigger to
an earlier table are not contradicted, because no column changes. Their notes still list
the index or trigger.

### 4.1 Non-additive files (94)

| creating migration | what it does to objects that existed before it |
|---|---|
| 20261110124007_clinic_visit_versions.sql | column clinic_visits.version_no; index clinic_visits_id_tenant_key on clinic_visits |
| 20261110124012_employment_appeals_restorations.sql | constraint employment_transitions_id_tenant_key on employment_transitions added |
| 20261110124014_boarding_return_reconciliation.sql | column exeat_requests.return_intent_id; column exeat_requests.return_intent_digest; constraint exeat_requests_return_intent_digest_check on exeat_requests |
| 20261110124017_boarding_placement_policy.sql | column bed_allocations.placement_reason; column bed_allocations.placement_policy_version; column bed_allocations.safeguarding_review_note |
| 20261110124019_tertiary_exam_registration_decisions.sql | index university_exam_registrations_id_tenant_key on university_exam_registrations; default 'pending' on university_exam_registrations.status; constraint university_exam_registrations_status_known on university_exam_registrations added |
| 20261110124020_conduct_allegation_intake.sql | constraint behavior_incidents_id_tenant_key on behavior_incidents added |
| 20261110124023_tertiary_exam_venue_safety_evidence.sql | index university_exam_venues_id_tenant_key on university_exam_venues |
| 20261110124026_research_panel_review_decisions.sql | column research_projects.proposal_version; constraint research_projects_proposal_version_check on research_projects added |
| 20261110124032_tertiary_exam_assessment_components.sql | index university_exam_periods_id_tenant_key on university_exam_periods; column university_exam_timetable.component_id; constraint university_exam_timetable_component_fk on university_exam_timetable added; index university_exam_timetable_legacy_period_course_key on university_exam_timetable; index university_exam_timetable_com... |
| 20261110124037_tertiary_exam_mode_activation.sql | column university_exam_timetable.exam_mode; constraint university_exam_timetable_exam_mode_check on university_exam_timetable added |
| 20261110124038_conduct_hearing_receipts.sql | constraint disciplinary_hearings_id_tenant_key on disciplinary_hearings added |
| 20261110124042_tertiary_registration_aggregate.sql | column course_offerings.organization_id; index idx_course_offerings_tenant_organization on course_offerings |
| 20261110124051_tertiary_exam_seat_reservations.sql | index university_exam_timetable_id_tenant_key on university_exam_timetable |
| 20261110124052_tertiary_exam_invigilator_lifecycle.sql | column university_exam_invigilators.lifecycle_status; column university_exam_invigilators.lifecycle_version; column university_exam_invigilators.replaces_invigilator_id; constraint university_exam_invigilators_lifecycle_check on university_exam_invigilators added; constraint university_exam_invigilators_version_check on unive... |
| 20261110124053_tertiary_registration_transitions.sql | nullable tertiary_course_reservations.aggregate_id; column tertiary_course_reservations.transition_id; constraint tertiary_course_reservations_transition_fk on tertiary_course_reservations added; constraint tertiary_course_reservations_origin_check on tertiary_course_reservations added; constraint tertiary_course_reservations... |
| 20261110124054_employment_redundancy_proposals.sql | constraint employment_policy_versions_policy_kind_check on employment_policy_versions replaced |
| 20261110124105_analytics_collection_policy_withdrawal.sql | nullable participation_indicator_values.value |
| 20261110124115_clinic_visit_clinical_items.sql | moves clinic_visits.diagnosis/treatment/prescription into clinic_visit_items, clears the legacy columns and forbids new values (data move) |
| 20261110124127_library_titles.sql | column library_books.title_id; index idx_library_books_title on library_books |
| 20261110124132_conduct_allegation_decisions.sql | column conduct_policy_versions.proof_standard |
| 20261110124133_clinical_consent_policy_versions.sql | column clinic_visit_versions.consent_policy_version_id |
| 20261110124138_library_copies.sql | column library_borrowings.copy_id; index idx_library_borrowings_copy_open on library_borrowings |
| 20261110124152_research_ethics_suspension_and_capability.sql | constraint research_ethics_approvals_state_check on research_ethics_approvals replaced; constraint research_ethics_approvals_transition_check on research_ethics_approvals |
| 20261110124158_placement_approval_decisions.sql | column industry_attachments.proposed_by; column industry_attachments.placement_version |
| 20261110124159_activity_versioned_records.sql | index idx_extra_curricular_activities_tenant_org_id on extra_curricular_activities |
| 20261110124208_placement_evidence_gate.sql | column industry_attachments.site_partner_id; column industry_attachments.requirement_version |
| 20261110124222_placement_plan_obligations_start.sql | column industry_attachments.under_review |
| 20261110124225_library_loss_facts.sql | constraint library_copies_status_check on library_copies replaced; constraint library_copy_custody_event_check on library_copy_custody replaced |
| 20261110124239_maintenance_completion_acceptance.sql | column maintenance_requests.work_order_version; constraint maintenance_requests_work_order_version_check on maintenance_requests; trigger maintenance_requests_completed_requires_acceptance on maintenance_requests |
| 20261110124241_research_results.sql | constraint research_capability_grants_capability_check on research_capability_grants replaced |
| 20261110124246_placement_log_attestations.sql | column attachment_logbooks.entry_version; trigger attachment_logbooks_bump_entry_version on attachment_logbooks |
| 20261110124249_asset_custody_handover.sql | column assets.custody_version; constraint assets_custody_version_check on assets |
| 20261110124251_admission_offer_expiry.sql | column admission_offers.expired_at; constraint admission_offers_offer_state_check on admission_offers replaced; constraint admission_offers_expired_at_check on admission_offers added; new body of function admission_offers_guard() |
| 20261110124252_counseling_policy_publish.sql | column counseling_policy_versions.source_draft_id; column counseling_policy_versions.approved_by_ref; column counseling_policy_versions.publish_intent_id; column counseling_policy_versions.publish_digest; constraint counseling_policy_versions_draft_fkey on counseling_policy_versions; constraint counseling_policy_versions_draf... |
| 20261110124255_asset_ownership_transaction.sql | column assets.legal_owner_organization_id; update-existing assets |
| 20261110124256_research_examiner_appointments.sql | constraint research_capability_grants_capability_check on research_capability_grants replaced |
| 20261110124258_recruitment_decisions.sql | column recruitment_applications.version |
| 20261110124259_library_fine_policy_appeals.sql | column library_fines.policy_version_id; column library_fines.assessed_by; column library_fines.assessed_on; column library_fines.source_kind; column library_fines.source_id; column library_fines.currency; constraint library_fines_assessed_shape_check on library_fines added |
| 20261110124301_placement_log_evidence_corrections.sql | column attachment_logbooks.supersedes_id; column attachment_logbooks.correction_intent_id; index attachment_logbooks_one_successor_key on attachment_logbooks |
| 20261110124302_recruitment_offer_deliveries.sql | constraint recruitment_offer_operation_intents_operation_check on recruitment_offer_operation_intents replaced |
| 20261110124312_sync_conflicts_and_intent_scope.sql | column sync_operation_intents.principal_id; column sync_operation_intents.organization_id; index idx_sync_operation_intents_status_lookup on sync_operation_intents |
| 20261110124313_conduct_retention.sql | constraint conduct_safety_assignments_capability_check on conduct_safety_assignments replaced; column conduct_policy_versions.aggregate_min_cell_size |
| 20261110124318_recruitment_policy_publish.sql | nullable recruitment_policy_versions.approved_at; column recruitment_policy_versions.status; column recruitment_policy_versions.required_application_fields; column recruitment_policy_versions.created_by_user_id; constraint recruitment_policy_versions_status_check on recruitment_policy_versions added; constraint recruitment_po... |
| 20261110124321_admission_capacity_reservations.sql | constraint admission_offers_scope_id_key on admission_offers |
| 20261110124323_recruitment_application_versions.sql | column recruitment_applications.withdrawn_at; constraint recruitment_applications_status_check on recruitment_applications replaced; constraint recruitment_applications_withdrawn_dated on recruitment_applications added; constraint recruitment_application_intents_operation_check on recruitment_application_intents replaced |
| 20261110124324_library_reservation_hold_policy.sql | column library_reservations.policy_version_id |
| 20261110124327_tertiary_browse_and_registration_drafts.sql | column tertiary_offering_publications.slot_starts_at; column tertiary_offering_publications.slot_ends_at; constraint tertiary_offering_publications_slot_ordered on tertiary_offering_publications added |
| 20261110124334_lms_content_publication_capability.sql | column course_materials.source_kind; column course_materials.category; column course_materials.description_locale; column course_materials.uploader_assignment_version; column course_materials.publication_state; column course_materials.publication_version_no; constraint course_materials_publication_state_chk on course_material... |
| 20261110124335_stock_ledger.sql | column store_items.asset_class_code; constraint store_items_asset_class_code_check on store_items added |
| 20261110124338_lms_assignment_model.sql | column lms_assignments.organization_id; column lms_assignments.anchor_kind; column lms_assignments.creator_assignment_version; column lms_assignments.assignment_version; column lms_assignments.policy_version; column lms_assignments.lifecycle_state; column lms_assignments.submission_format; update-existing lms_assignments; con... |
| 20261110124341_admission_leads.sql | constraint admission_applications_state_check on admission_applications replaced |
| 20261110124353_timetable_versions_tables.sql | create-extension *; column facilities.organization_id; index idx_facilities_organization on facilities |
| 20261110124355_lms_assignment_journey.sql | constraint lms_attempts_leaf_scope_key on lms_assignment_attempts added |
| 20261110124357_68_lms_forum_lifecycle.sql | column discussion_forums.organization_id; column discussion_forums.course_offering_id; column discussion_forums.lifecycle_state; column discussion_forums.lifecycle_version; column discussion_forums.create_intent_id; column discussion_forums.create_effect_digest; constraint discussion_forums_lifecycle_state_check on discussion... |
| 20261110124401_54_file_lifecycle_issued_documents.sql | column file_records.organization_id; column file_records.lifecycle_state; column file_records.staging_version; column file_records.verified_digest; column file_records.verified_bytes; column file_records.verified_signature; column file_records.verified_at; column file_records.promoted_object_ref; column file_records.promoted_... |
| 20261110124408_78_security_audit_evidence.sql | column audit_logs.chain_scope; column audit_logs.sequence; column audit_logs.prev_hash; column audit_logs.event_hash; column audit_logs.chain_origin; column audit_logs.sealed_at; column audit_logs.fact_class; column audit_logs.catalogue_operation_id; column audit_logs.intent_id; column audit_logs.outcome_version; column audit... |
| 20261110124411_31_academic_version_intents.sql | column academic_calendar_versions.intent_id; column academic_calendar_versions.intent_digest; column academic_calendar_versions.publish_intent_id; index uq_academic_calendar_versions_intent on academic_calendar_versions; index uq_academic_calendar_versions_publish_intent on academic_calendar_versions; column academic_cohort_v... |
| 20261110124412_95_job_leases_and_schedules.sql | column job_queue.lease_token; column job_queue.lease_expires_at; column job_queue.claimed_by; column job_queue.dedupe_key; column job_queue.effect_id; column job_queue.effect_state; column job_queue.gate_state; column job_queue.organization_id; column job_queue.actor_user_id; column job_queue.schedule_run_id; constraint job_q... |
| 20261110124424_58_asset_stock_journeys.sql | column assets.condition_version; constraint assets_purchase_currency_iso on assets added; index assets_id_tenant_org_key on assets; trigger assets_disposed_is_terminal on assets |
| 20261110124430_69_lms_offline_experience.sql | column offline_packs.authorization_id; index idx_offline_packs_authorization_id on offline_packs |
| 20261110124433_76_provider_webhook_delivery.sql | renames legacy webhook_deliveries to webhook_deliveries_legacy, drops its cascading FKs and tenant policy, freezes it, then creates a new webhook_deliveries |
| 20261110124435_46_alumni_event_model.sql | column alumni_events.organization_id; column alumni_events.model_state; column alumni_events.current_version; column alumni_events.published_version; column alumni_events.archived_at; constraint alumni_events_model_state_check on alumni_events added; index idx_alumni_events_leaf on alumni_events |
| 20261110124436_93_saas_lifecycle_contracts.sql | column tenant_subscription.version; constraint uq_tenant_subscription_tenant_id on tenant_subscription |
| 20261110124437_33_security_operations.sql | column security_incidents.organization_id; column security_incidents.retention_class; column security_incidents.legal_hold; index idx_security_incidents_tenant_org on security_incidents |
| 20261110124438_73_provider_custody.sql | column integration_settings.decision_id; column integration_settings.token_version; column integration_settings.oauth_token_encrypted; column integration_settings.oauth_status; column integration_settings.oauth_account_ref; column integration_settings.oauth_scopes; column file_records.confirmed_hash; column file_records.confi... |
| 20261110124440_40_ux_evidence_records.sql | creates role bp_release_evidence_writer when absent (cluster-wide) and grants it schema usage |
| 20261110124449_34_session_custody_control_plane.sql | revokes client privileges on users.password_hash and users.two_factor_secret and describes both columns as quarantined |
| 20261110124454_tertiary_late_transition_override.sql | column tertiary_registration_transitions.late_policy_version; column tertiary_registration_transitions.late_permission_id; column tertiary_registration_transitions.academic_notation; column tertiary_registration_transitions.notice_decision; column tertiary_registration_transitions.refund_decision |
| 20261110124459_28_offline_recovery_profile_admission.sql | column offline_packs.profile_id; column offline_packs.profile_generation; column offline_packs.organization_id; constraint offline_packs_tenant_organization_fkey on offline_packs added; constraint offline_packs_profile_generation_check on offline_packs added; index idx_offline_packs_tenant_organization on offline_packs; colum... |
| 20261110124500_16_employment_decisions.sql | constraint employment_policy_versions_policy_kind_check on employment_policy_versions replaced; constraint employment_policy_versions_scope_key on employment_policy_versions added; constraint employment_findings_scope_key on employment_findings added; constraint employment_complaints_scope_key on employment_complaints added; ... |
| 20261110124511_16_employment_transfers.sql | constraint employment_policy_versions_policy_kind_check on employment_policy_versions replaced |
| 20261110124512_47_alumni_dispatch_scope_leases.sql | index a_nl_dsp_i2_queued on alumni_newsletter_dispatches |
| 20261110124513_50_alumni_profile_consent.sql | default false on alumni.is_contactable; column alumni.organization_id; column alumni.identity_version; constraint alumni_identity_version_positive on alumni added; constraint alumni_organization_id_fkey on alumni added; constraint alumni_tenant_org_id_key on alumni added; update-existing alumni; index idx_alumni_tenant_organi... |
| 20261110124516_09_comm_moderation_emergency_dispatch.sql | constraint comm_moderation_steps_kind_check on comm_moderation_steps replaced; column comm_outbox.provider; column comm_outbox.provider_account_ref; column comm_outbox.attempt; column comm_outbox.not_before; column comm_outbox.delivery_state; column comm_outbox.status_resolved_at; column comm_outbox.cost_minor; column comm_ou... |
| 20261110124517_36_tenancy_lifecycle_controls.sql | index idx_tenant_restriction_events_timeline on tenant_restriction_events; index idx_staff_tenant_identity on staff |
| 20261110124518_01_admission_offer_responses_withdrawals.sql | constraint admission_offers_offer_state_check on admission_offers replaced |
| 20261110124520_20_ict_support.sql | trigger tenant_settings_ict_legacy_ticket_no_update on tenant_settings; trigger tenant_settings_ict_legacy_ticket_no_insert on tenant_settings |
| 20261110124524_06_boarding_reconciliation_resolutions.sql | constraint boarding_return_discrepancies_kind_check on boarding_return_discrepancies replaced; constraint boarding_placement_assignments_capability_check on boarding_placement_assignments replaced |
| 20261110124526_62_institution_model_records.sql | index programs_tenant_org_id_key on programs; index academic_programs_tenant_id_key on academic_programs; index idx_faculties_tenant_org_identity on faculties; index idx_academic_departments_tenant_identity on academic_departments; index idx_staff_tenant_org_identity on staff |
| 20261110124528_36_school_create_archive.sql | column organizations.archived_at; index idx_schools_tenant_identity on schools |
| 20261110124539_78_audit_integrity_lease_platform_receipts.sql | column audit_disclosure_receipts.disclosure_scope; nullable audit_disclosure_receipts.tenant_id; constraint audit_disclosure_receipts_scope_check on audit_disclosure_receipts added; index idx_audit_disclosure_receipts_scope_kind on audit_disclosure_receipts; row level security on audit_disclosure_receipts |
| 20261110124540_02_assessment_definition_version_actors.sql | constraint assessment_definition_versions_id_org_tenant_key on assessment_definition_versions added |
| 20261110124541_33_visitor_logs_minimisation_quarantine.sql | moves visitor identity fields from visitor_logs into a quarantine table, clears them and forbids new values (data move) |
| 20261110124542_01_tertiary_registration_outcomes_waitlist_response.sql | column tertiary_registration_aggregates.all_or_none; column tertiary_registration_aggregates.fee_decision; constraint tertiary_registration_aggregates_status_check on tertiary_registration_aggregates replaced; constraint tertiary_registration_aggregates_fee_decision_check on tertiary_registration_aggregates added; constraint ... |
| 20261110124547_44_alumni_contribution_transitions.sql | column alumni_contribution_families.engagement_kind; column alumni_contribution_families.scheduled_at; column alumni_contribution_families.completion_evidence_ref; constraint alumni_contribution_families_engagement_shape on alumni_contribution_families added; index alumni_contribution_families_scope_key on alumni_contribution... |
| 20261110124550_16_employment_case_roles_completion_remedies.sql | constraint employment_investigations_id_scope_key on employment_investigations added; trigger employment_evidence_items_closed on employment_evidence_items; constraint employment_restorations_id_scope_key on employment_restorations added; column employment_evidence_items.disclosable_to_subject; index idx_employment_evidence_i... |
| 20261110124551_09_comm_moderation_enforcement_evidence_expiry.sql | index comm_moderation_restrictions_message_idx on comm_moderation_restrictions; index comm_moderation_restrictions_send_idx on comm_moderation_restrictions; index comm_message_reports_tenant_created_idx on comm_message_reports; column comm_outbox.message_id; index comm_evidence_holds_due_idx on comm_evidence_holds |
| 20261110124552_02_admission_decision_score_and_notice_delivery.sql | column admission_decisions.score_evidence; constraint admission_decisions_score_evidence_label_check on admission_decisions added; new body of function admission_decisions_guard() |
| 20261110124554_21_identity_round2_backfill_contact_changes.sql | back-fills learner_relationships, versions and outbox from student_guardians (rows inserted into earlier tables) |
| 20261110124555_02_tertiary_registration_accommodations.sql | column tertiary_registration_policies.accommodation_authority |
| 20261110124556_60_conduct_measure_reviews.sql | index conduct_protective_measures_scope_key on conduct_protective_measures; constraint conduct_conflict_checks_role_check on conduct_conflict_checks replaced |
| 20261110124602_59_accounting_policy_versions.sql | column asset_class_policy_versions.accounting_policy_version_id; constraint asset_class_policy_versions_accounting_version_fkey on asset_class_policy_versions; index idx_asset_class_policy_versions_accounting on asset_class_policy_versions |
| 20261110124603_03_admission_evidence_items.sql | constraint admission_evidence_requests_scope_application_key on admission_evidence_requests |
| 20261119210000_bff_mfa_session_binding.sql | column auth_mfa_elevations.bff_session_id; column auth_mfa_elevations.bff_generation; constraint auth_mfa_bff_binding on auth_mfa_elevations |

### 4.2 Additive in effect (5)

| creating migration | no-op statement on an earlier object |
|---|---|
| 20261110124036_institution_model_outcome_records.sql | index idx_organizations_tenant_org_identity already exists before this file (first created by 20260902090000_boarding_organization_ownership), so its statement here is a no-op. |
| 20261110124055_conduct_case_facts.sql | adds behavior_incidents_id_tenant_key only when absent (a no-op on this chain after 20261110124020); otherwise new objects only |
| 20261110124404_74_provider_data_exchange.sql | requests extension btree_gist (a no-op after 20261110124353); otherwise new objects only |
| 20261110124423_41_support_handoffs.sql | index idx_organizations_tenant_org_identity already exists before this file (first created by 20260902090000_boarding_organization_ownership), so its statement here is a no-op. |
| 20261110124447_25_native_offline_intent_receipts.sql | index idx_organizations_tenant_org_identity already exists before this file (first created by 20260902090000_boarding_organization_ownership), so its statement here is a no-op. |

## 5. Scope classes

Vocabulary: feature 14 FR-014 and the decided STRUCT-CLOSED-CLASS / DC-4 rows in
`features/feature-14-domain-persistence.md`:

- `PLATFORM_CATALOGUE`: global reference data, read-only to tenants;
- `PROVISIONING`: tenant creation and activation control records, operator-only;
- `CONTROL_PLANE`: release, evidence and security-operation records, written only by
  release tooling or an operator role, with no tenant route. DC-4 folds every former
  control-plane-global use into it.

Mapping rule from `scripts/migration-rls-control-plane-allowlist.json`:

- `PLATFORM_CONTROL_PLANE` -> `CONTROL_PLANE`, except where the file header or allowlist
  reason calls the table a global catalogue (`entitlement_operation_maps`,
  `provider_operation_contracts`) -> `PLATFORM_CATALOGUE`;
- `GLOBAL_REFERENCE` -> `PLATFORM_CATALOGUE`;
- `IDENTITY_CONTROL_PLANE` -> no class fits, left undeclared.

Owners use the vocabulary of the declarations that already pass (`release authority`,
`platform operations`, `release tooling`) plus the feature number. Where a file header or
STRUCT-CLOSED-CLASS names an owner (feature 40 "the release owner", feature 69
"release tooling", feature 11 "platform operator"), that owner is used. Every class and
owner in this table needs the CTO's review. It is an authorization classification, and
this job records the mapping without approving it.

### 5.1 Declared (50)

| table | creating migration | allowlist class | feature-14 class | owner | fact that justifies it |
|---|---|---|---|---|---|
| control_plane_audit_facts | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 08) | append-only audit facts of platform control-plane actions; tenant audit stays in audit_logs |
| country_profile_catalogue_events | 20261110124514_11_country_profiles.sql | PLATFORM_CONTROL_PLANE | PLATFORM_CATALOGUE | platform operator (feature 11) | header already declares PLATFORM_CATALOGUE; append-only publication receipts of the operator catalogue |
| country_profile_versions | 20261110124514_11_country_profiles.sql | GLOBAL_REFERENCE | PLATFORM_CATALOGUE | platform operator (feature 11) | header already declares PLATFORM_CATALOGUE; feature 11 says it is written only by the platform operator through a reviewed operation |
| custody_evidence_receipts | 20261110124449_34_session_custody_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 34) | custody verdict and redacted inventory receipts, digests and counts only |
| diagnostics_profiles | 20261110124404_74_provider_data_exchange.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 74) | per-environment diagnostics decision, deployment scope, service_role only |
| encryption_key_versions | 20261110124429_80_security_keys_supply_chain.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations as key custodian (feature 80) | key version metadata, no key material, platform-operator capability only |
| entitlement_operation_maps | 20261110124517_36_tenancy_lifecycle_controls.sql | PLATFORM_CONTROL_PLANE | PLATFORM_CATALOGUE | platform operator (feature 36) | operation vocabulary, operator-written only; its file header names PLATFORM_CATALOGUE |
| exchange_connections | 20261110124404_74_provider_data_exchange.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 74) | operator-reviewed connection catalogue, service_role only, no tenant route (file header and allowlist) |
| exchange_schema_versions | 20261110124404_74_provider_data_exchange.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 74) | schema/version catalogue per connection, no tenant data, service_role only |
| institution_schema_variants | 20261110124451_24_locale_policy.sql | GLOBAL_REFERENCE | PLATFORM_CATALOGUE | platform operations (feature 24) | schema variant catalogue shared by all tenants, written only by migration/ops |
| job_retention_policies | 20261110124412_95_job_leases_and_schedules.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 95) | per-queue retention policy for platform jobs, no tenant data |
| job_schedule_policies | 20261110124412_95_job_leases_and_schedules.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 95) | versioned platform schedule policies, no tenant data, service_role only |
| job_schedule_runs | 20261110124412_95_job_leases_and_schedules.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 95) | scheduler fire ledger; scope_tenant_id is server-derived by the scheduler, never a client input |
| key_rotation_requests | 20261110124429_80_security_keys_supply_chain.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations as key custodian (feature 80) | two-person key rotation requests, platform-operator capability only |
| lms_measurement_evidence | 20261110124430_69_lms_offline_experience.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release tooling (feature 69) | release measurement evidence written by release tooling; STRUCT-CLOSED-CLASS classifies it CONTROL_PLANE |
| locale_admissions | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | append-only locale admission records for the release profile |
| manifest_transitions | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | append-only release manifest transitions |
| operation_evidence_links | 20261110124415_55_api_provider_observability.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 55) | operation-to-evidence trace links of the operation catalogue, no tenant data |
| operational_signal_drops | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 08) | counters of dropped signals, no tenant identifiers |
| operational_signal_events | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 08) | allowlisted operational signal events; a tenant reference is only an inventory-admitted opaque id |
| performance_budgets | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | performance budgets per profile, device and network class |
| privacy_incident_access_grants | 20261110124443_81_privacy_incident_register.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 81) | time-bound access grants on a cross-tenant incident |
| privacy_incident_events | 20261110124443_81_privacy_incident_register.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 81) | append-only incident transitions and decisions |
| privacy_incidents | 20261110124443_81_privacy_incident_register.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 81) | incident register; one incident may span tenants, tenant scope lives in privacy_incident_scopes |
| profile_cells | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | release profile matrix cells, backend only |
| provider_operation_contracts | 20261110124415_55_api_provider_observability.sql | PLATFORM_CONTROL_PLANE | PLATFORM_CATALOGUE | platform operations (feature 55) | reviewed provider callback contracts, global reference data read by the backend, no tenant write |
| redirect_allowlist | 20261110124450_79_security_content_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 79) | operator-managed redirect targets with two-person review; STRUCT-CLOSED-CLASS classifies it CONTROL_PLANE |
| release_activations | 20261110124525_15_durable_process.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 15) | release profile activation state per manifest digest, ADR-007 lane |
| release_admission_receipts | 20261110124432_39_release_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 39) | release-control receipts, platform-operator only |
| release_control_state | 20261110124432_39_release_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 39) | singleton release state, platform-operator only |
| release_evidence | 20261110124429_80_security_keys_supply_chain.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 80) | append-only release evidence owned by the release authority; tenants cannot read it |
| release_manifests | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | signed release manifests per environment and cohort |
| release_operation_catalogue | 20261110124432_39_release_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 39) | closed operation catalogue of the release artifact, platform-wide |
| release_profile_manifests | 20261110124432_39_release_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 39) | admitted release/profile manifests, minimised metadata |
| release_profile_operation_admission | 20261110124459_28_offline_recovery_profile_admission.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 28) | operation admission catalogue provisioned only by the release-authority lane |
| release_receipts | 20261110124525_15_durable_process.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 15) | release receipts referenced by release_activations, service_role only |
| release_tcb_components | 20261110124432_39_release_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 39) | trusted-computing-base components admitted by the boot policy |
| report_projection_versions | 20261110124417_37_tenant_isolation.sql | GLOBAL_REFERENCE | PLATFORM_CATALOGUE | platform operations (feature 37) | versioned projection rule definitions, never tenant data |
| response_policy_evidence | 20261110124450_79_security_content_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release tooling (feature 79) | append-only deployed response-header evidence; STRUCT-CLOSED-CLASS classifies it CONTROL_PLANE |
| sanitizer_policies | 20261110124450_79_security_content_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 79) | versioned sanitiser allowlists with two-person review; STRUCT-CLOSED-CLASS classifies it CONTROL_PLANE |
| secret_inventory | 20261110124429_80_security_keys_supply_chain.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations as key custodian (feature 80) | secret inventory without values, platform-operator only |
| security_exceptions | 20261110124429_80_security_keys_supply_chain.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 80) | time-bound supply-chain exceptions, release-authority control plane |
| security_profile_versions | 20261110124449_34_session_custody_control_plane.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 34) | approved security profile per provider project and environment, backend operator path only |
| session_custody_audit_events | 20261110124536_34_session_custody_audit_events.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 34) | control-plane audit events of the custody operator path |
| signal_inventories | 20261110124414_08_cohort_profiles.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 08) | allowlist inventory of operational signals per journey |
| support_elevations | 20261110124417_37_tenant_isolation.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 37) | operator support elevation with server-derived target scope, append-only, no product route in FIRST_SCHOOL_PORTAL_V1 |
| surface_offline_boundary | 20261110124416_27_surface_offline_boundary.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release authority (feature 27) | offline-boundary projection of the release profile, no tenant or school data |
| ux_evidence_records | 20261110124440_40_ux_evidence_records.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | release owner (feature 40) | release UX evidence written only by the release-evidence tooling role; STRUCT-CLOSED-CLASS classifies it CONTROL_PLANE |
| webhook_event_types | 20261110124433_76_provider_webhook_delivery.sql | GLOBAL_REFERENCE | PLATFORM_CATALOGUE | platform operations (feature 76) | platform-reviewed event type catalogue; tenant subscriptions live in webhook_subscriptions |
| webhook_retention_policies | 20261110124433_76_provider_webhook_delivery.sql | PLATFORM_CONTROL_PLANE | CONTROL_PLANE | platform operations (feature 76) | platform-reviewed delivery retention policies, service_role read only |

### 5.2 Left undeclared (12)

| table | creating migration | allowlist class | why it stays undeclared |
|---|---|---|---|
| audit_integrity_leases | 20261110124539_78_audit_integrity_lease_platform_receipts.sql | PLATFORM_CONTROL_PLANE | its file header proposes a separate class CONTROL_PLANE_JOB_LEASE and says independent review is required before apply; not declared until that review |
| auth_abuse_budgets | 20261110124434_05_auth_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| auth_ceremonies | 20261110124434_05_auth_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| auth_ceremony_effects | 20261110124434_05_auth_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| auth_ceremony_events | 20261110124434_05_auth_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| auth_mfa_code_receipts | 20261119210000_bff_mfa_session_binding.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| auth_mfa_elevations | 20261110124604_05_mfa_session_elevation.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| bff_ceremony_attempts | 20261110124522_42_web_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| bff_ceremony_failures | 20261110124522_42_web_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| bff_ceremony_links | 20261110124522_42_web_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |
| commercial_offers | 20261110124452_36_tenancy_lifecycle.sql | none | checker false positive: 20261118160001_commercial_offers_tenant_id.sql line 15 renames eligible_tenant_id to tenant_id, and the checker does not parse RENAME COLUMN |
| mfa_factor_bindings | 20261110124522_42_web_ceremonies.sql | IDENTITY_CONTROL_PLANE | identity ceremony/credential state written by authentication routes before or outside a tenant; none of PLATFORM_CATALOGUE, PROVISIONING or CONTROL_PLANE fits |

`commercial_offers` is a checker false positive, not a missing declaration.
`20261118160001_commercial_offers_tenant_id.sql` line 15 is
`ALTER TABLE public.commercial_offers RENAME COLUMN eligible_tenant_id TO tenant_id;`, and
`replay()` does not parse `RENAME COLUMN`. It was not declared around.

## 6. Dynamic DDL (8 files): outcome per file

Each file was considered for a static rewrite, as `0f24d914e2` (literal RLS DDL instead of
an `EXECUTE` loop) and `af63203eab` did. A rewrite was accepted only if the whole chain
replayed to an identical schema and its tests passed. **None of the 8 could be made static
without changing behaviour, so none was changed and there is no second commit.** Each is a
decision for the CTO:

| file | what the DO block does | why no static form was accepted | options for the CTO |
|---|---|---|---|
| 20261110124006_clinic_visits_organization_scope.sql | raises `check_violation` if any `clinic_visits.organization_id` is still null after the back-fill | the next statement `ALTER COLUMN organization_id SET NOT NULL` fails on the same rows. Removing the block would keep the schema identical but replace the named error with a generic not-null error (SQLSTATE 23514 -> 23502). That is a behaviour change, not a static rewrite of DDL | accept the generic failure and delete the block, or narrow DYNAMIC_DDL to DO bodies that contain DDL (a checker change) |
| 20261110124009_participation_contest_intent.sql | raises if `participation_contests` has rows | `ADD COLUMN intent_id uuid NOT NULL` fails on the same condition, so this is the same trade-off as above | same |
| 20261110124331_inventory_maintenance_school_scope.sql | raises `ASSET.INVENTORY.SCHOOL_UNKNOWN` with the row count and operator instructions | `supabase/migrations/tests/inventory_maintenance_school_scope.test.mjs` line 118 asserts that message. `SET NOT NULL` alone would lose it | keep the block. It needs a checker change or a named debt entry |
| 20261118180110_lms_accommodation_refs_partition_pointer.sql | raises if a policy-version ref is not a same-tenant partition id | the later foreign key checks the id only, not the tenant, so the guard is not redundant. `lms_version_provenance.test.mjs` line 184 asserts its message | same |
| 20261110124115_clinic_visit_clinical_items.sql | refuses to clear the legacy clinical columns unless every value was copied | a count comparison across tables cannot be written as static DDL. Removing it would allow clinical data loss | same |
| 20261110124010_risk_alerts_to_support_cues.sql | adds `support_cues_legacy_alert_key` only when absent | the file states that re-running it is idempotent, and `fr_007_risk_alerts_to_support_cues.test.mjs` line 115 asserts that. A plain `ADD CONSTRAINT` fails on the second run | same, or drop the re-run property (a design decision) |
| 20261110124055_conduct_case_facts.sql | adds `behavior_incidents_id_tenant_key` only when absent | on the chain `20261110124020` always creates it first, so a plain `ADD CONSTRAINT` would fail. Removing the block breaks `conduct_case_facts.test.mjs`, which applies this file alone to a base without the constraint | same, or change the test base to create the constraint (a test change, owner's call) |
| 20261110124440_40_ux_evidence_records.sql | creates the NOLOGIN role `bp_release_evidence_writer` when absent | a conditional `CREATE ROLE` has no static form. A role is cluster-wide | decide whether the role stays (`0f24d914e2` once removed it; it is back), or narrow the rule |

## 7. Proofs

### 7.1 Comment lines only

    git diff -U0 -- 'supabase/migrations/*.sql' | <count>
    SQL_DIFF added_lines=3666 deleted_lines=0 added_non_comment_lines=0
    git diff --stat -- supabase/migrations
    287 files changed, 3666 insertions(+)

`node scripts/add-migration-review-declarations.mjs --check`:
`PASS: migration review declarations - 287 files, 0 differ from scripts/migration-review-declarations.json`.

### 7.2 Whole-chain replay: identical schema

The PGlite replay used `replayChain()` from `scripts/lib/pglite-whole-chain-replay.mjs`
(the INV-DATA-012 harness, with its Supabase stub). All 675 migrations were applied to a
scratch copy of the base commit's files and to a scratch copy of the changed files. The
dump covers relations with RLS/force flags and ACLs, columns with type, nullability,
default and ACL, constraints, indexes, policies, triggers, function definitions (md5) with
ACLs, views, types, sequences, table and column grants, roles and memberships, schema
ACLs, extensions, comments, default ACLs and publications:

    before: DUMP files=675 failures=0 sha256=99f37bc8045e0b3384cad34337485818e81b0c307ff5bc628abab5487dfe46bd
    after:  DUMP files=675 failures=0 sha256=99f37bc8045e0b3384cad34337485818e81b0c307ff5bc628abab5487dfe46bd
    COUNTS relations=1458 columns=18141 constraints=10389 indexes=5701 policies=1017 triggers=1246 functions=631 ... table_grants=19986 column_grants=143628
    CMP_IDENTICAL dump-before.txt dump-after.txt

### 7.3 Gate [73] finding counts, content-based population

Method from the reproduction section of the debt document: the checker's own exports
(`readMigrationDir`, `replay`, `reviewTable`), real filename order, a file reviewed when
its name is not one of the 264 pinned at `68076acae8` (`pre264.txt`, sha256 of the sorted
names `d47df62c...3081`, the baseline pin).

| rule | before | after |
|---|---|---|
| RLS_DISABLED | 0 | 0 |
| POLICY_MISSING | 0 | 0 |
| USING_POLICY_MISSING | 0 | 0 |
| WITH_CHECK_MISSING | 0 | 0 |
| INDEX_MISSING | 227 | 227 |
| RESTORE_PATH_MISSING | 902 | **0** |
| SCOPE_INVALID | 62 | **12** (the listed leftovers in 5.2) |
| HISTORY_NOT_APPEND_ONLY | 38 | 38 |
| DYNAMIC_DDL | 8 | 8 (section 6) |
| total | 1237 | 285 |

INDEX_MISSING and HISTORY_NOT_APPEND_ONLY are real schema gaps, part 3 of 3.

With its committed baseline, `node scripts/check-migration-review.mjs` fails both before
and after because of its own pre-existing set pin
(`pre-existing migration set changed (count 626 ... pinned 264 ...)`). The two
RESTORE_PATH_MISSING lines it printed before (`auth_mfa_code_receipts`,
`library_fine_obligation_corrections`) are gone after. Its selftest passes.

### 7.4 Gates and tests from precondition 2, base commit vs this change

The base commit (`git archive HEAD` into a scratch directory) and the changed tree were
run with the same commands:

| check | base | change |
|---|---|---|
| `check-migration-rls.mjs --selftest` / gate | PASS / PASS (1451 tables, 675 migrations) | PASS / PASS |
| `check-migration-rls.test.mjs` | 69/69 | 69/69 |
| `check-migration-review.mjs --selftest` | PASS | PASS |
| `FR-007.migration-review.test.mjs` | 14/16, 2 fail | 18/20, the same 2 fail (tests 12 and 15: the pin mismatch above) |
| `FR-015.history-append-only.test.mjs` | 8/8 | 8/8 |
| `check-migration-review.system-email.test.mjs` | 5/5 | 5/5 |
| `check-grant-before-rls.mjs --selftest` / gate / test | PASS / PASS / 16/16 | PASS / PASS / 16/16 |
| `migration-credential-scan.mjs supabase/migrations` | PASS (680 scanned) | PASS (680 scanned) |
| `check-migration-only-ddl.mjs` | PASS (13389 sources) | PASS (13390 sources: the new script) |
| `check-migration-order.mjs` / test | not runnable in an archive (no git) / 20/20 | PASS (0 added vs merge base) / 20/20 |
| `check-domain-persistence-contract.mjs` | fails: baseline not seeded | identical output (md5 `2c541224...`) |
| `check-applied-schema-deps.mjs` | fails (pre-existing) | identical output (md5 `088768f3...`) |
| `check-prisma-applied-native-types.mjs` | PASS | PASS |
| `scan-unapplied-schema-deps.mjs` | PASS | PASS |
| `check-vendored-baseline-freshness.mjs` | PASS | PASS |
| applied-ddl regeneration diff | identical | identical |
| `scripts/cross-repo-contracts/` (all) | 157/157 | 157/157 |
| `script-tests-registered.test.mjs` | 9/10 (4 orphans) | 9/10 (the same 4 orphans) |
| `apps/portal` `db:validate` (`scripts/validate-schema.ts`) | n/a | PASS |
| migration regression gate | see 7.5 | see 7.5 |

### 7.5 Migration regression gate and backend specs

`bash scripts/run-migration-regression-gate.sh` on the changed tree (it runs every
`supabase/migrations/tests/*.test.mjs` on PGlite and the mandatory PostgreSQL 17 proofs in
its own disposable container):

    PASS: migration regressions (163 files, 882/882 portable/PGlite tests; real PostgreSQL separately floored)
    PASS: real PostgreSQL 17 school-authorization-scope proof (9/9 tests, floor 9)
    PASS: real PostgreSQL 17 transport custody proof (17/17 tests, floor 17)
    EXIT 0

The other PostgreSQL proofs in the same run printed PASS as well.

Backend specs that read a touched migration file (found by name), run with
`npx jest --maxWorkers=3 <12 files>` and `npx jest -c jest.repo-contract.config.js --maxWorkers=3 <3 files>`:

    Test Suites: 12 passed, 12 total / Tests: 127 passed, 127 total
    Test Suites: 3 passed, 3 total / Tests: 13 passed, 13 total

`backend/src/assets/asset-stock-history.postgres.integration.spec.ts` needs a database and
was not run.

## 8. Open items for the CTO

1. Review the scope mapping in 5.1, class by class and owner by owner.
2. Decide the classes of the 10 `IDENTITY_CONTROL_PLANE` tables. None of the three
   feature-14 classes fits pre-tenant identity ceremony state. A fourth class or a named
   debt entry is a checker or baseline decision.
3. Decide `audit_integrity_leases`: its file header proposes `CONTROL_PLANE_JOB_LEASE`
   pending independent review.
4. Fix the `commercial_offers` false positive (`RENAME COLUMN` parsing) in the checker.
5. Decide the 8 dynamic-DDL files (section 6).
6. Re-seal `scripts/masterpiece/corpus-contract.json` (integrator).
7. Register a dedicated generator test file in `workflow-guard-tests.yml` if a separate file
   is wanted. The tests currently run in gate [73]'s FR-007 file.
