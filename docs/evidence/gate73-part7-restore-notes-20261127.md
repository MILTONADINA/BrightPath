# Gate [73] part 7: restore notes corrected against the chain (2026-11-27)

Scope: the restore and forward-recovery notes that
`scripts/add-migration-review-declarations.mjs` writes from
`scripts/migration-review-declarations.json` into 286 unreleased creating migrations
(part 2, `docs/evidence/gate73-part2-declarations-20261126.md`). An independent panel
(`~/Projects/BrightPath-runtime/evidence/gate73/panel-20261127.json`, areas
`restore-1`..`restore-3`) confirmed 32 notes as false or incomplete, left 3 uncertain and
refuted 14. Branch `fix/gate-n-decl-20261126`, base `df8147bc03`.

Only comment lines in `.sql` files changed, and only through the declarations file and the
generator. No checker, baseline, `scripts/ci-local-gates.sh`, allowlist or pre-existing
migration was touched. All runs were local (scratch copies, in-process PGlite, the
regression gate's own disposable PostgreSQL 17 container).

## 1. The four defect patterns and how they are now derived

`scripts/check-restore-note-dependencies.mjs` reads the chain, never the note, to decide
what a note must say. The objects a note acts on are the identifiers in its prose that the
creating file itself creates or changes. For each one it finds the later migrations that
depend on it (the file names it; a statement on the same table uses an added column; or a
later foreign key references the exact column set of a unique key or index the note
removes, even when the key is never named). Rules:

- R1 every derived later migration is in the note's "Revert first" list, and "No later
  migration mentions/depends on these objects" appears only when there is none;
- R2 no truncated list ("and N more"), no name that is not a later migration;
- R3 order: a column or foreign key on an earlier table that references a new table, and a
  trigger on an earlier table that runs a new function, come before that table or function;
  a new table that references a key on an earlier table comes before the key; a new table
  comes before the new table it references (a named cycle-breaking constraint first);
- R4 a narrower CHECK / UNIQUE / NOT NULL that is put back names the rows that block it;
- R5 removed columns and removed tables come with an export step.

`--check` exits 1 on any failure. The regression test
`supabase/migrations/tests/restore_note_dependencies.test.mjs` runs it on the repository and
on fixtures for each rule (section 5).

The generated non-additive reversal is now an explicit order instead of a list under a
"dependency order" rule: first the changes to earlier objects (triggers, constraints, the
narrower constraints put back, indexes, columns), then the new tables and functions, and
last the keys on earlier tables that the new tables reference. Each specific data step
(rows that block a narrower restore, append-only tables, null rows, lost history) is a
"Before the reversal" sentence ahead of the steps.

## 2. The 32 confirmed findings and the 3 uncertain ones

One line each: file, defect (as confirmed, re-checked in the SQL), corrected sentence.

| id | file | defect | corrected sentence (abridged only where marked ...) |
|---|---|---|---|
| r1 F01 | 20261110124138_library_copies | 124240 (book_id nullable, CHECK on copy_id) missing from revert-first; null book_id rows not handled | "Revert first, newest first, ... (20261110124402_library_custody_append_only, 20261110124240_library_loan_copy_dual_read, 20261110124225_library_loss_facts, 20261110124214_library_copy_reservations, 20261110124156_library_copy_loans)." + "Before the reversal: borrowings written since apply that carry only a copy have a null library_borrowings.book_id (allowed by 20261110124240_library_loan_copy_dual_read), and book_id cannot be made required again while those rows exist. Map each one to a book through the title of its copy (library_copies.title_id to library_books.title_id), or export and remove it, before removing library_borrowings.copy_id leaves it with no target." |
| r1 F02 | 20261110124019_tertiary_exam_registration_decisions | 9 later FKs onto university_exam_registrations_id_tenant_key not listed; earlier default not named | revert-first now lists 124028, 124051, 124128, 124134, 124140, 124216, 124227, 124248, 124311, 124316; "put back the earlier default 'registered' of university_exam_registrations.status (from 20260610190200_wave_d_university)"; the index goes "Last, once those tables are gone" |
| r1 F03 | 20261110124051_tertiary_exam_seat_reservations | FKs onto university_exam_timetable_id_tenant_key (124140, 124227, 124316) not listed | "Revert first, newest first, the later migrations that depend on these objects (20261110124316_tertiary_exam_sitting_attendance, 20261110124227_tertiary_exam_seat_plans, 20261110124216_tertiary_exam_explicit_deny_policies, 20261110124140_tertiary_exam_integrity_custody)." |
| r1 F04 | 20261110124020_conduct_allegation_intake | said "No later migration mentions these objects"; 5 later FKs onto behavior_incidents_id_tenant_key | "Revert first, newest first, the later migrations that depend on these objects (20261110124549_60_conduct_outcome_obligations, 20261110124233_conduct_evidence_custody, 20261110124125_conduct_appeals, 20261110124114_conduct_protective_measures, 20261110124055_conduct_case_facts)." |
| r1 F05 | 20261110124038_conduct_hearing_receipts | said no later migration; 124125 and 124132 FK onto disciplinary_hearings_id_tenant_key | "Revert first, newest first, the later migrations that depend on these objects (20261110124132_conduct_allegation_decisions, 20261110124125_conduct_appeals)." |
| r1 F06 | 20261110124012_employment_appeals_restorations | 124018 FK onto employment_transitions_id_tenant_key not listed | "Revert first, newest first, ... (20261118200000_align_bounded_text_columns_to_prisma, 20261110124550_16_employment_case_roles_completion_remedies, 20261110124024_employment_appeal_history, 20261110124018_employment_exit_custody_items)." |
| r1 F07 | 20261110124159_activity_versioned_records | 124548 (two FKs onto idx_extra_curricular_activities_tenant_org_id) not listed | "Revert first, newest first, ... (20261118200100_close_browser_tenant_policies, 20261118200000_align_bounded_text_columns_to_prisma, 20261110124548_03_activity_legacy_leaf_scope)." |
| r1 F08 | 20261110124241_research_results | 124256 rewrites the same constraint later; narrower check fails on new capabilities | revert-first adds 20261110124256_research_examiner_appointments; "Before the reversal (after 20261110124256_research_examiner_appointments is reverted): the earlier research_capability_grants_capability_check allows only research.ethics.approve, so grant rows written since apply with capability research.supervisor.assign or research.result.issue make it fail. Export and remove those grants first, or keep the widened check." |
| r1 F09 | 20261110124054_employment_redundancy_proposals | 124511 rewrites the same constraint; narrower policy_kind check fails; table is append-only | revert-first adds 20261110124511_16_employment_transfers; "Before the reversal: employment_policy_versions is append-only (trigger employment_policy_versions_append_only from 20261110124003), and rows written since apply with policy_kind redundancy_selection make the restore of employment_policy_versions_policy_kind_check (resignation, contract_end, retirement, death_closure) fail and may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r1 F10 | 20261110124152_research_ethics_suspension_and_capability | old state checks fail on suspended and reinstated rows | "Before the reversal: rows written since apply with state suspended make the earlier research_ethics_approvals_state_check (active, revoked) fail, and those rows and active rows reinstated after a suspension (state_changed_at set) make the re-added research_ethics_approvals_state_change_check and research_ethics_approvals_state_intent_check fail. Export those rows and resolve each one with the research ethics owner (revoked, or active with its change fields cleared) before the restore, or keep the widened checks." |
| r1 F11 | 20261110124225_library_loss_facts | old status/event checks fail on lost, damaged, restored rows | "Before the reversal: copies written since apply with status lost or damaged make the earlier library_copies_status_check (available, retired) fail on those rows, so export them and set each to retired, or keep the widened check." + "Custody rows with event lost, damaged or restored make the earlier library_copy_custody_event_check fail, and library_copy_custody is append-only (trigger library_copy_custody_no_update_delete from 20261110124402), so those rows may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r1 F12 | 20261110124053_tertiary_registration_transitions | old outcome check and full unique index fail on released rows (order part refuted) | "Before the reversal: the earlier tertiary_course_reservations_outcome_check allows only reserved, so rows with outcome dropped or withdrawn make it fail, and the earlier full unique index uq_tertiary_reservation_student_offering fails when a student has a released row and a reserved row for the same offering. Export the dropped and withdrawn rows (the released-seat history) and remove them, or keep the widened check and the partial index." |
| r1 F13 | 20261110124032_tertiary_exam_assessment_components | rebuilt period/course unique index fails on component rows (order part refuted) | "Before the reversal: rebuilding the earlier unique index university_exam_timetable_period_course_key fails while several timetable rows share one tenant, exam period and course offering, which is the intended state once components exist. Merge those component rows into one row per period and course, or export and remove the extra rows, before the rebuild step." |
| r2 F01 | 20261110124251_admission_offer_expiry | 124518 rewrites the same constraint; EXPIRED rows block the restore | revert-first adds 20261110124518_01_admission_offer_responses_withdrawals; "Before the reversal (after 20261110124518_01_admission_offer_responses_withdrawals is reverted): the earlier admission_offers_offer_state_check allows only ISSUED and SUPERSEDED, so offer rows written since apply in state EXPIRED make it fail. Export those offers with their expired_at while the column still exists. Offers are retained (admission_offers_guard refuses delete) and rewriting an expired offer as issued or superseded would misstate it, so while any exists keep the widened check or re-add the earlier one NOT VALID." The constraint is now put back before expired_at is removed. |
| r2 F05 | 20261110124302_recruitment_offer_deliveries | offer.deliver intents block the restore | "Before the reversal: intent rows written since apply with operation offer.deliver make the restore of recruitment_offer_operation_intents_operation_check fail, so export and remove them (their deliveries go with recruitment_offer_deliveries), or keep the widened check." |
| r2 F08 | 20261110124323_recruitment_application_versions | corrected/withdrawn rows block the restore; pre-correction values and withdrawal dates lost | "Before the reversal: applications written since apply with status corrected or withdrawn make the restore of recruitment_applications_status_check fail, and intent rows with operation application.correct or application.withdraw make the restore of recruitment_application_intents_operation_check fail. Export those rows and resolve them with the recruitment owner first (relabelling a withdrawn application as submitted would lose the withdrawal), or keep the widened checks." + "Removing recruitment_application_versions and recruitment_applications.withdrawn_at permanently loses the pre-correction field values and the withdrawal dates, so export both first." |
| r2 F11 | 20261110124338_lms_assignment_model | revert-first truncated ("and 2 more") (order part refuted) | "Revert first, newest first, the later migrations that depend on these objects (20261118180110_lms_accommodation_refs_partition_pointer, 20261118180100_lms_provenance_assignment_backfill_operation, 20261118180020_lms_provenance_lms_assignment_model, 20261110124534_01_lms_assignment_journey_backfill, 20261110124355_lms_assignment_journey)." |
| r2 F12 | 20261110124341_admission_leads | DRAFT applications block the restore; lead lineage lost | "Before the reversal: applications written since apply in state DRAFT (a converted lead becomes a DRAFT application) make the restore of admission_applications_state_check fail, so export and remove those rows, or keep the widened check. Their lineage to the removed lead tables goes with admission_lead_conversions, so export that table first." |
| r2 F13 | 20261110124401_54_file_lifecycle_issued_documents | said no later migration; 124531 re-declares the columns and builds an FK and index on them | "Revert first, newest first, the later migrations that depend on these objects (20261110124531_02_file_custody_scope)." |
| r2 F16 | 20261110124412_95_job_leases_and_schedules | new statuses block the restore; dispatched/indeterminate effect marker silently lost | "Before the reversal: job_queue rows in status dispatching, blocked or cancelled make the restore of job_queue_status_check (pending, processing, completed, failed) fail, so drain or resolve them first." + "Reconcile first every job whose effect_state is dispatched or indeterminate: removing job_queue.effect_id and job_queue.effect_state destroys the only record that its external effect may already have happened, and a re-run without it can repeat the effect." (revert-first also gains 20261110124525_15_durable_process, found by the sweep) |
| r3 R3-68 | 20261110124454_tertiary_late_transition_override | table removed before the column whose FK references it | "First it undoes the changes to earlier objects: remove column tertiary_registration_transitions.late_policy_version (its values are lost), remove column tertiary_registration_transitions.late_permission_id (its values are lost), ..." then "Then it removes the tables tertiary_late_transition_permissions, tertiary_late_transition_policies." + "Removing a column destroys every value written to it since apply, so export the values of the removed columns first if they must be kept." |
| r3 R3-70 | 20261110124500_16_employment_decisions | 124511 and 124550 FK onto the new scope keys; narrower policy_kind check on an append-only table | revert-first adds 20261110124550_16_employment_case_roles_completion_remedies and 20261110124511_16_employment_transfers; "Before the reversal (after 20261110124511_16_employment_transfers is reverted): employment_policy_versions is append-only (...), and rows written since apply with policy_kind employment_decision make the restore of employment_policy_versions_policy_kind_check fail and may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r3 R3-71 | 20261110124511_16_employment_transfers | narrower check fails on transfer rows; order vs 124500 not stated | "Revert this file before 20261110124500_16_employment_decisions, whose reversal puts back the same constraint." + "Before the reversal: employment_policy_versions is append-only (...), and rows written since apply with policy_kind transfer make the restore of employment_policy_versions_policy_kind_check fail and may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r3 R3-74 | 20261110124516_09_comm_moderation_emergency_dispatch | narrower kind check on an append-only table | "Before the reversal: comm_moderation_steps is append-only (trigger comm_moderation_steps_no_update from 20261110124349), and rows written since apply with kind RESTRICTION or RESTORATION make the restore of comm_moderation_steps_kind_check (TRIAGE, DECISION, APPEAL, OUTCOME) fail and may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r3 R3-76 | 20261110124518_01_admission_offer_responses_withdrawals | narrower offer_state check; history of state changes lost | "Before the reversal: offer rows written since apply in state ACCEPTED, DECLINED or WITHDRAWN make the restore of admission_offers_offer_state_check (ISSUED, SUPERSEDED, EXPIRED) fail. Offers are retained (admission_offers_guard refuses delete) and rewriting their state would misstate what happened, so while any exists keep the widened check or re-add the earlier one NOT VALID." + "Export admission_offer_responses and admission_withdrawals first: they are the only record of why those offers changed state." |
| r3 R3-77 | 20261110124520_20_ict_support | function removed before the two tenant_settings triggers that run it; back-fill not described | "First it undoes the changes to earlier objects: remove trigger tenant_settings_ict_legacy_ticket_no_update from tenant_settings, remove trigger tenant_settings_ict_legacy_ticket_no_insert from tenant_settings." then the tables and functions + "Data: the back-fill only copies. The legacy it_ticket_ and it_device_ rows stay in tenant_settings, so nothing earlier is lost, but tickets and devices created or changed since apply exist only in the removed tables, so export them first." |
| r3 R3-78 | 20261110124524_06_boarding_reconciliation_resolutions | two narrower checks | "Before the reversal: rows written since apply with kind DEPARTURE_AFTER_RETURN make the restore of boarding_return_discrepancies_kind_check fail, and assignment rows with capability BOARDING_OCCUPANCY make the restore of boarding_placement_assignments_capability_check fail. Export them first, then resolve the discrepancies and remove the occupancy grants (which withdraws the dormitory occupancy capability from their holders), or keep the widened checks." |
| r3 R3-81 | 20261110124539_78_audit_integrity_lease_platform_receipts | NOT NULL restore impossible: PLATFORM receipts have no tenant and are append-only | clause is now "keep audit_disclosure_receipts.tenant_id nullable while any PLATFORM receipt exists" + "Before the reversal: export every audit_disclosure_receipts row with disclosure_scope PLATFORM while that column still exists. Those rows have a null tenant_id and no tenant to fill it from, and the append-only trigger audit_disclosure_receipts_append_only (from 20261110124408) refuses to update or delete them, so tenant_id cannot be required again while any exists. The down path in this file applies only before the first PLATFORM receipt." |
| r3 R3-84 | 20261110124542_01_tertiary_registration_outcomes_waitlist_response | said no later migration; 124555 FK onto the new scope key; narrower checks and UNIQUE | revert-first lists 20261110124555_02_tertiary_registration_accommodations; "Before the reversal: rows written since apply make the earlier checks fail. Aggregate rows with status partial fail tertiary_registration_aggregates_status_check, waitlist offer rows with status accepted, declined or expired fail tertiary_waitlist_offers_status_check, and waitlist position rows with status accepted or declined fail tertiary_waitlist_positions_status_check." + "Re-adding tertiary_waitlist_offers_release_key also fails while a release has more than one offer row, which the partial index allows once earlier offers are declined or expired. ..." |
| r3 R3-86 | 20261110124550_16_employment_case_roles_completion_remedies | function removed before the trigger on employment_evidence_items | "First it undoes the changes to earlier objects: remove trigger employment_evidence_items_closed from employment_evidence_items, remove index idx_employment_evidence_items_keyset, remove column employment_evidence_items.disclosable_to_subject (its values are lost)." then the tables, then the functions |
| r3 R3-91 | 20261110124556_60_conduct_measure_reviews | narrower role check on an append-only table | "Before the reversal: conduct_conflict_checks is append-only (trigger conduct_conflict_checks_append_only from 20261110124147), and rows written since apply with role protective_reviewer make the restore of conduct_conflict_checks_role_check fail and may not be deleted or rewritten: while any exists, keep the widened check or re-add the earlier one NOT VALID so those rows stay." |
| r3 R3-92 | 20261110124602_59_accounting_policy_versions | table removed before the column and FK on asset_class_policy_versions | "First it undoes the changes to earlier objects: remove constraint asset_class_policy_versions_accounting_version_fkey from asset_class_policy_versions, remove index idx_asset_class_policy_versions_accounting, remove column asset_class_policy_versions.accounting_policy_version_id (its values are lost)." then "Then it removes the table accounting_policy_versions, then the function accounting_policy_versions_guard()." |
| r2 F03 (uncertain) | 20261110124256_research_examiner_appointments | claim holds in the SQL (124241 check lacks research.examiner.appoint); whether such rows exist is not established, so stated conditionally | "Before the reversal: this file creates no grant, but any research_capability_grants row with capability research.examiner.appoint written since apply makes the restore of research_capability_grants_capability_check fail, so export and remove those rows first, or keep the widened check." |
| r2 F06 (uncertain) | 20261110124313_conduct_retention | claim holds in the SQL (124122 check is conduct_safety_authority only); reachability not established, stated conditionally | "Before the reversal: any conduct_safety_assignments row with capability conduct_retention_operator written since apply makes the restore of conduct_safety_assignments_capability_check fail, so export and revoke (remove) those rows first, or keep the widened check." |
| r2 F19 (uncertain) | 20261110124433_76_provider_webhook_delivery | claim holds in the SQL (124433 drops both cascading FKs; re-adding validates every legacy row); orphaned rows need an out-of-band delete, stated conditionally | "Re-adding webhook_deliveries_tenant_id_fkey and webhook_deliveries_endpoint_id_fkey fails on legacy rows whose tenant or webhook endpoint was deleted after apply, because this file removed the cascade. Find those orphaned rows after the freeze triggers are removed and before the re-add, then export and remove them, or re-add the two foreign keys NOT VALID and validate them after the cleanup." |

The 14 refuted findings (15 files) were not treated as defects. Each claimed a removal
order defect and was refuted because the old "works in dependency order" sentence governed
a list written in another order. The uniform rewrite in section 1 makes the written order
itself correct, so all 15 of those notes changed as part of the sweep (section 3), not as
fixes of a confirmed defect.

## 3. Sweep beyond the 35

100 notes changed in total: the 32 confirmed, the 3 uncertain and 65 more. For the 65, the
check run on the base notes with the final rules reported (a note can fail more than one
rule):

- R5 (removed column values without an export step): 46;
- R1 (later migration that depends on an object is not listed): 12, for example
  `20261110124003` (13 later migrations, 10 were behind "and 10 more"),
  `20261110124249` (`20261110124424` re-declares `assets.custody_version`),
  `20261110124321` (`20261110124518` holds FKs onto `admission_offers_scope_id_key`),
  `20261110124424` (`20261110124559` holds FKs onto `assets_id_tenant_org_key`),
  `20261110124037` (`20261118200000` alters `exam_mode`);
- R2 (truncated list): 8;
- R3 (written order rejected by the database): 12, including one additive note,
  `20261110124508_92_tvet_placement_results_cases_sync.sql`: placement_result_versions and
  placement_result_appeals reference each other, so its note now removes the constraint
  placement_result_versions_appeal_fk first and then the tables, appeals before versions;
- no rule failure, changed by the order rewrite only: 8; and
  `20261110124105` (NOT NULL put back on purged values), now: "Before the reversal: a null
  participation_indicator_values.value is a value purged by a withdrawal and must not be
  refilled, so export the keys of those null rows and remove them (or keep the column
  nullable) before the column is made required again."

Other hand-written notes: `20261110124318` (null approved_at rows are drafts; filling them
would invent an approval), `20261110124115` (item timestamps go with the table) and
`20261110124541` (removing visitor_logs.organization_id destroys the school of every visit
log) gained the sentences that state the loss and the export.

## 4. Proof

Recorded in section 5 with the exact output lines. Summary:

- dependency check `--check` PASS on the final notes; a planted note with one revert-first
  entry removed fails;
- whole-chain PGlite replay: identical catalog dump before and after;
- generator `--check` PASS, 0 changed non-comment lines, 0 files of the 264 pre-existing;
- `check-migration-review.mjs --selftest` PASS, `check-migration-rls.mjs` PASS;
- FR-007 test file: the same 2 failures at base and change (pin mismatch, part 2 7.4);
- migration regression gate.

## 5. Command output

All from this session, in the clone at `bbd77f3e0d` (notes) plus the check, test and this
file; `$TMPDIR` is the job scratch directory.

    node scripts/check-restore-note-dependencies.mjs --check
    PASS: restore-note dependencies - 286 notes, 0 problems

    # same check on the base notes (df8147bc03 declarations), final rules
    node scripts/check-restore-note-dependencies.mjs --check --declarations <base copy>
    FAIL: restore-note dependencies - 286 notes, 201 problems
    (91 notes fail; all 32 confirmed and all 3 uncertain files are among them)

    # planted wrong note: 20261110124549_60_conduct_outcome_obligations removed from the
    # revert-first list of 20261110124020_conduct_allegation_intake.sql in a scratch copy
    node scripts/check-restore-note-dependencies.mjs --check --declarations $M/planted.json
      R1 20261110124020_conduct_allegation_intake.sql: revert first 20261110124549_60_conduct_outcome_obligations (it depends on behavior_incidents_id_tenant_key)
    FAIL: restore-note dependencies - 286 notes, 1 problems
    exit=1

    node --test --test-reporter=tap supabase/migrations/tests/restore_note_dependencies.test.mjs
    # tests 6
    # pass 6
    # fail 0

    node scripts/add-migration-review-declarations.mjs --check
    PASS: migration review declarations - 287 files, 0 differ from scripts/migration-review-declarations.json

    git diff -U0 -- 'supabase/migrations/*.sql' | <non-comment +/- lines> | wc -l
    NON_COMMENT_CHANGED_LINES=0
    git diff --stat (notes commit)
    101 files changed, 1512 insertions(+), 891 deletions(-)
    changed .sql files in the 264 pre-existing set (68076acae8 minus 20261110184417, list sha256 d47df62c...)
    CHANGED_IN_PRE264=0

    # whole-chain PGlite replay (scripts/lib/pglite-whole-chain-replay.mjs replayChain), catalog
    # dump of relations, columns, constraints, indexes, policies, triggers, function md5 and ACLs,
    # views, types, enums, grants, roles, schemas, extensions, comments, default ACLs, publications
    before (git archive df8147bc03): DUMP files=675 failures=0 sha256=5f3ba4f7327f0efb1c92c9cec67980e7b67ae11b77e7a7e754b5ced015fa8e73
    after  (this tree):              DUMP files=675 failures=0 sha256=5f3ba4f7327f0efb1c92c9cec67980e7b67ae11b77e7a7e754b5ced015fa8e73
    COUNTS relations=7159 columns=18141 constraints=10389 indexes=5701 policies=1017 triggers=1246 functions=632 views=0 types=2926 enums=10 table_grants=19986 column_grants=143628 roles=26 members=3 schemas=16 extensions=3 comments=47 default_acls=4 publications=0
    CMP_IDENTICAL

    node scripts/check-migration-review.mjs --selftest
    PASS: migration review selftest (every fixture yields exactly its named reasons)

    node scripts/check-migration-rls.mjs
    PASS: migration RLS lint — 1451 public tables in 675 migrations, 121 control-plane exemptions, 0 baselined violations

    node --test scripts/fixtures/migration-review/FR-007.migration-review.test.mjs (base archive and this tree)
    not ok 12 / not ok 15, # tests 20, # pass 18, # fail 2  (identical in both)

    node --test scripts/script-tests-registered.test.mjs
    the same 4 pre-existing orphans as part 2; the new test is under supabase/migrations/tests,
    which the regression gate runs by glob, so it is not an orphan

    node scripts/check-migration-only-ddl.mjs
    PASS: 13391 executable sources contain no direct schema/privilege execution bypass
    node scripts/migration-credential-scan.mjs supabase/migrations
    PASS: 680 migrations scanned, no credential literals, auth.users writes, or top-level user_roles grants

    bash scripts/run-migration-regression-gate.sh
    PASS: migration regressions (164 files, 888/888 portable/PGlite tests; real PostgreSQL separately floored)
    PASS: real PostgreSQL 17 school-authorization-scope proof (9/9 tests, floor 9)
    PASS: real PostgreSQL 17 transport custody proof (17/17 tests, floor 17)
    EXIT 0
    (every other PostgreSQL proof line in the run printed PASS)

## 6. Open items

- The dependency check runs in the migration regression gate through its test file. It is
  not a separate line in `scripts/ci-local-gates.sh`; adding one is a gate-script change
  outside this job.
- Restoring the narrower constraints on append-only tables (employment_policy_versions,
  comm_moderation_steps, conduct_conflict_checks, library_copy_custody) and on retained
  admission offers cannot be done without NOT VALID once rows exist. That choice, and
  every "resolve with the owner" step, is the owner's at incident time.
- Reachability of the rows behind the three uncertain findings is not established; their
  notes are worded as conditions.
