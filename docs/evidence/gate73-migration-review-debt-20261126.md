# Gate [73] migration-review debt, measured (2026-11-26)

Scope: evidence and a plan only. No checker, baseline, migration or gate script
was changed. Gate [73] is `scripts/check-migration-review.mjs`, clause
`INV-TENANCY-030` (feature 14 FR-007 / FR-015), baseline
`scripts/migration-review-baseline.json`.

Measured at HEAD `a2921599ae` (branch `fix/gate-n-migration-review-20261126`).
All runs were local: a scratch copy outside the repository and an in-process
PGlite replay. No hosted database, staging container, Supabase stack or network
remote was touched. `origin/main` below is the local remote-tracking ref
(`99a57b27ba`, 2026-09-24); it was not fetched in this job.

## Summary

| | count |
|---|---|
| Migrations at HEAD | 675 |
| Pre-existing set pinned at `68076acae8` (by content) | 264, all byte-identical at HEAD under the same names |
| Migrations under review (not in the 264) | 411 = 362 renamed by `58b8f8663d` + 49 named at or after the cutoff |
| Tables created by reviewed migrations | 940 |
| Findings with the content-based population | **1237** |
| Findings the gate reports today (timestamp cutoff) | 7, plus the pin mismatch |
| Findings with `--review-all` (all 675 files) | 2288 |
| Findings that are real gaps in the replayed schema | 227 INDEX_MISSING + 38 HISTORY_NOT_APPEND_ONLY = **265** |
| Findings that are declaration-only or checker artefacts | 902 RESTORE_PATH_MISSING + 62 SCOPE_INVALID + 8 DYNAMIC_DDL = **972** |

Correction to the earlier brief: the 264 pinned files were **not** renamed.
`58b8f8663d` renamed 362 *other* files (all R100), including feature 14's own
`20261110184417_14_domain_persistence.sql` → `20261110124419_14_domain_persistence.sql`.
256 of the 362 already had names below the cutoff before the renumbering.
Without the renumbering the timestamp cutoff would still have hidden those 256
files once they merged. The cutoff could not identify new migrations even
before `58b8f8663d`.

## 1. Population

Method (`population.py` in the scratch directory):
`git ls-tree 68076acae8 supabase/migrations/` gives 265 migration files. 264 sort
below `reviewFrom` `20261110184417`, and the sha256 of their sorted names matches
the baseline pin `d47df62c…3081`. For each of the 264, the sha256 of
`git show 68076acae8:<path>` was compared with every file at HEAD, and with the
rename map from `git diff -M --name-status 58b8f8663d^ 58b8f8663d`.

| result | count |
|---|---|
| byte-identical at HEAD, same name | 264 |
| byte-identical at HEAD, different name | 0 |
| changed | 0 |
| gone | 0 |
| renamed by `58b8f8663d` | 0 |
| commits touching any of the 264 since `68076acae8` | 0 |

The 264 names are the files below `20261110184417` in `git ls-tree 68076acae8`. They are
retained in the scratch file `pre264.txt`. They run from
`20260117000000_baseline.sql` to `20261110124002_attendance_enabled_status_guard.sql`.
`58b8f8663d` placed the 362 renumbered files directly after them, from
`20261110124003_employment_protected_transitions.sql` to
`20261110124604_05_mfa_session_elevation.sql`. That is why all 362 now sort
below the cutoff. `origin/main` carries 165 of the 264 and no other migration.
The 411 files under review are every other migration at HEAD.

## 2. Findings with the content-based population

The checker cannot express "every file not in a set". `evaluate()` reviews
`names >= reviewFrom`, so changing the baseline or renaming files would
reorder the replay. I used the least invasive method that keeps the
checker's own logic. I copied `scripts/check-migration-review.mjs` and
`scripts/check-migration-rls.mjs` unchanged, plus `supabase/migrations/`,
into a scratch directory outside the repository. A 20-line driver,
`review-by-content.mjs`, imports the checker's own exports
`readMigrationDir`, `replay`, `reviewTable` and `historyDebt`. It replays all
675 files in their real filename order, exactly as `evaluate()` does, and then
applies `evaluate()`'s review loop with one change: a file is reviewed when its
name is not in the 264. DYNAMIC_DDL is reported for reviewed files only, as in
`evaluate()`. The same driver run against the tracked `supabase/migrations`
gives an identical result (`SAME_AS_SCRATCH_COPY True 1237`).

Count per rule:

| rule | findings | tables | creating files |
|---|---|---|---|
| RLS_DISABLED (RLS not enabled statically) | 0 | 0 | 0 |
| POLICY_MISSING | 0 | 0 | 0 |
| USING_POLICY_MISSING | 0 | 0 | 0 |
| WITH_CHECK_MISSING (write policy) | 0 | 0 | 0 |
| INDEX_MISSING (scoped access path) | 227 | 227 | 120 |
| RESTORE_PATH_MISSING (restore / forward-recovery note) | 902 | 902 | 286 |
| SCOPE_INVALID (invalid or missing scope class) | 62 | 62 | 26 |
| HISTORY_NOT_APPEND_ONLY | 38 | 38 | 20 |
| DYNAMIC_DDL | 8 | `*` | 8 |
| RLS later disabled | 0 (the checker folds this into RLS_DISABLED; no reviewed table ends with RLS off) | | |
| **total** | **1237** | | |

SCOPE_INVALID breaks down as 60 `MISSING_TENANT_WITHOUT_CLOSED_CLASS` and 2
`CLOSED_CLASS_WITHOUT_OWNER` (`country_profile_versions`,
`country_profile_catalogue_events`: the header declares `PLATFORM_CATALOGUE`
but has no `owner:`).

For FR-015, the pre-existing history debt over the content population is 43
tables. The gate prints 80 today because it counts the 37 history tables in the
renamed files as pre-existing. The 43 tables are: credit_note_applications,
credit_notes, grade_levels, grade_release_notification_claims, grade_scale_settings, grade_trends,
grades, invoice_items, invoices, jss_practical_scores, kcse_results, library_transactions,
mean_score_cache, message_read_receipts, payment_allocations, payment_events,
payment_gateway_settings, payment_gateways, payment_history, payment_installments, payment_plans,
payment_transactions, payments, platform_payment_settings, practical_assessment_scores,
practice_test_results, refunds, report_card_email_log, security_audit_events, security_audit_log,
store_transactions, student_certificates, student_report_cards, student_risk_scores,
submission_rubric_scores, subscription_invoices, subscription_payments, tenant_payment_methods,
term_grade_summaries, transcript_requests, transcripts, webhook_endpoints, webhook_logs.

The full per-table lists for each rule are in the appendix.

## 3–4. Classification, and whether each gap is real in the replayed schema

Replay: `replayChain()` from `scripts/lib/pglite-whole-chain-replay.mjs` (the
INV-DATA-012 harness, with its Supabase stub) applied all 675 migrations, in
order, to an in-process PGlite database with 0 failures. The catalog was then
read for each of the 940 reviewed tables: `pg_class.relrowsecurity`,
`pg_policy` (cmd, qual, with check), `pg_index` leading columns, `pg_trigger`
plus whether the trigger function source raises, the columns, and the
anon/authenticated table grants. The replay process printed `wrote 940` and
then exited with status 99. The output JSON was complete (940 tables). I did
not investigate the exit status.

| rule | static findings | real in replayed schema | closed by a later migration |
|---|---|---|---|
| RLS_DISABLED | 0 | 0 of 940 tables have RLS off | – |
| POLICY_MISSING | 0 | 0 of 940 have no policy | – |
| USING_POLICY_MISSING | 0 | 0 | – |
| WITH_CHECK_MISSING | 0 | 0 write policies lack WITH CHECK | – |
| INDEX_MISSING | 227 | **227** | 0 |
| HISTORY_NOT_APPEND_ONLY | 38 | **38** | 0 |
| SCOPE_INVALID | 62 | declaration rule. In 61 tables `tenant_id` is absent in the replay as well. `commercial_offers` has `tenant_id` in the replay: `20261118160001_commercial_offers_tenant_id.sql` line 15 `ALTER TABLE public.commercial_offers RENAME COLUMN eligible_tenant_id TO tenant_id;`. The checker does not parse `RENAME COLUMN`, so this one is a checker false positive. | 1 (commercial_offers, by the file named) |
| RESTORE_PATH_MISSING | 902 | declaration only (a comment); no schema meaning | – |
| DYNAMIC_DDL | 8 | declaration/static-form rule; none of the 8 DO blocks touches RLS, policies or grants (see below) | – |

INDEX_MISSING detail:
- 216 tables need a leading `(tenant_id, organization_id)` and 11 need `(tenant_id)`.
- In 199 of the 227, an index leading with `tenant_id` already exists, typically a unique key such as `(tenant_id, intent_id)`. Only `organization_id` is missing from the leading pair.
- 28 have no index leading with `tenant_id` at all.
- One of the 227 is `organizations_type_backup_20261117`, a backup copy created by `20261117180000_organization_leaf_type_check.sql`.

HISTORY_NOT_APPEND_ONLY detail:
- None of the 38 has a raising BEFORE UPDATE and BEFORE DELETE trigger, and none has a superseding column.
- All 38 grant nothing to anon or authenticated and have a `*_deny_direct` policy. The mutation path is therefore the backend (`service_role`, which bypasses RLS).
- A static scan of `backend/src` (excluding `*.spec.ts`/`*.test.ts`) found Prisma `update/updateMany/upsert/delete/deleteMany` call sites, or raw UPDATE/DELETE, for 17 of the 38. An append-only trigger would break those writes.
- The class is assigned by a name pattern. Examples: `auth_mfa_code_receipts` → financial via "receipt", `webhook_subscriptions` → provider via "webhook", `lms_topic_view_marks` → academic via "mark".
- `historyClassOf()` has no opt-out: a `-- history:` declaration can only add a class.

DYNAMIC_DDL detail (what each DO block does):
- Data precondition guards that only RAISE: `20261110124006_clinic_visits_organization_scope`, `20261110124009_participation_contest_intent`, `20261110124115_clinic_visit_clinical_items`, `20261110124331_inventory_maintenance_school_scope`, `20261118180110_lms_accommodation_refs_partition_pointer`.
- Idempotent `ADD CONSTRAINT … UNIQUE` behind a `pg_constraint` existence check: `20261110124010_risk_alerts_to_support_cues`, `20261110124055_conduct_case_facts` (the DO block was introduced after the renumbering by `af63203eab`).
- Conditional `CREATE ROLE bp_release_evidence_writer`: `20261110124440_40_ux_evidence_records`.

## 5. How the checker treats a later fix, and where declarations are read

Code facts are from `scripts/check-migration-review.mjs` at HEAD.

- **Later forward migrations do clear schema findings.** `replay()` folds every file, pre-existing or reviewed, in filename order into one table-fact map. A finding is attributed to the creating file (`t.file`), but the facts it tests include later statements. These include `ALTER TABLE … ENABLE ROW LEVEL SECURITY` (and `DISABLE`, which reopens RLS_DISABLED), `CREATE POLICY`/`DROP POLICY`, `CREATE [UNIQUE] INDEX`, `ADD PRIMARY KEY/UNIQUE`, `CREATE TRIGGER`/`DROP TRIGGER`, `ADD COLUMN` (for example a superseding column) and `RENAME TO`. A new forward migration can therefore clear RLS_DISABLED, POLICY_MISSING, USING_POLICY_MISSING, WITH_CHECK_MISSING, INDEX_MISSING and HISTORY_NOT_APPEND_ONLY on the creating file.
- Conditions on such a fix:
  - It must use static top-level statements. A `DO` block or top-level `EXECUTE` is skipped by `replay()` and is itself a DYNAMIC_DDL finding, because the new file would be reviewed.
  - The trigger function must be a `CREATE FUNCTION` whose text contains `RAISE EXCEPTION`. Functions are keyed by bare name.
  - `ALTER POLICY` and `RENAME COLUMN` are not parsed, and `ADD COLUMN` requires the `COLUMN` keyword.
  - A file that creates no table has no restore-note requirement.
- **Restore note**: read only from the creating file. `reviewTable` tests `ctx.headers.get(t.file)?.restore`. The regex matches a comment line anywhere in that file. The accepted forms are `-- restore:`, `-- restore path:`, `-- forward recovery:`, `-- forward-recovery:`, `-- recovery:`, `-- recovery plan:`, `-- down:` and `-- down path:`. A note in a later migration is not read. 19 of the 286 files have nearby wording that does not match: Rollback, Reversal, Reverse, or a "forward"/"recovery" line without the required form.
- **Scope class**: read only from the creating file's header, at its `CREATE TABLE`. It uses lines of the form `--   <table>  <CLASS>  owner: <x>`. Nothing else is read: no later migration, not `scripts/migration-rls-control-plane-allowlist.json`, and no backend registry. 61 of the 62 SCOPE_INVALID tables do have a class in `scripts/migration-rls-control-plane-allowlist.json`, but in a different vocabulary (47 `PLATFORM_CONTROL_PLANE`, 10 `IDENTITY_CONTROL_PLANE`, 4 `GLOBAL_REFERENCE`). `commercial_offers` is the one without, and it is a false positive anyway.
- `-- history:` declarations are read from any file (accumulated over the whole replay).
- Baseline `entries` match on `{table, reason}` only. They do not bind the file or its content. DYNAMIC_DDL findings use `table: '*'`, so an entry cannot name which file it covers.

## 6. The 16 renamed migrations whose content changed after `58b8f8663d`

For every file, `git log --first-parent origin/main --format=%h -1 -- <path>` printed nothing under the new name, and the same command found nothing under the old name. None of the 16 reached `main` in any content. `origin/main` (local ref `99a57b27ba`) holds 165 migrations, all inside the 264.

So repository history shows no path by which a main-based deployment applied the earlier content. The repository cannot show whether someone applied the earlier content to a hosted project from `dev` or a feature branch. `supabase/.temp` was not read.

| old name (before `58b8f8663d`) | current name | changing commits | change |
|---|---|---|---|
| 20261110100137_conduct_allegation_intake | 20261110124020_conduct_allegation_intake | af63203eab | FK `reporter_user_id` → `public.users(id)` instead of `public.public_users(id)` |
| 20261110114703_conduct_case_facts | 20261110124055_conduct_case_facts | af63203eab | drop-and-re-add of `behavior_incidents_id_tenant_key` replaced by an idempotent DO block |
| 20261110123343_conduct_purpose_grants | 20261110124111_conduct_purpose_grants | af63203eab | FK `principal_id` → `public.users(id)` instead of `public.public_users(id)` |
| 20261110145311_counseling_case_notes | 20261110124207_counseling_case_notes | 0f24d914e2 | dynamic `EXECUTE format(...)` RLS/REVOKE/POLICY loop replaced by literal RLS DDL |
| 20261110151701_counseling_disclosure | 20261110124230_counseling_disclosure | 0f24d914e2 | same: literal RLS DDL instead of a dynamic loop |
| 20261110154816_tertiary_exam_results | 20261110124248_tertiary_exam_results | af63203eab | `(id, tenant_id)` unique key moved in-table so the self-referencing supersedes FK has its key |
| 20261110170652_placement_supervision_disputes | 20261110124328_placement_supervision_disputes | af63203eab | CHECK constraint renamed `…_kind_check` → `…_kind_shape` |
| 20261110184452_80_security_keys_supply_chain | 20261110124429_80_security_keys_supply_chain | cb18f4ac41, ac490ba49a | copied SQL replaced with the feature's own tables, then security-review fixes (142+/185−) |
| 20261110184502_39_release_control_plane | 20261110124432_39_release_control_plane | cb18f4ac41, ac490ba49a | same for feature 39 (141+/190−) |
| 20261110184509_76_provider_webhook_delivery | 20261110124433_76_provider_webhook_delivery | af63203eab, c7735375ca, ba88703ffd | legacy `webhook_deliveries` renamed to `webhook_deliveries_legacy`, frozen append-only, cascading FKs dropped, TRUNCATE frozen (35+) |
| 20261110184604_73_provider_custody | 20261110124438_73_provider_custody | cb18f4ac41, ac490ba49a | same as feature 80 for feature 73 (112+/325−) |
| 20261112064118_05_credential_column_quarantine | 20261110124501_05_credential_column_quarantine | 78e9e64628 | removed the column-level `GRANT SELECT (…) ON public.users TO authenticated` |
| 20261112070750_09_comm_moderation_emergency_dispatch | 20261110124516_09_comm_moderation_emergency_dispatch | af63203eab | CHECK renamed `…_purpose_check` → `…_purpose_required` |
| 20261112074959_transition_records | 20261110124530_transition_records | 78e9e64628 | removed `GRANT SELECT ON public.transition_records TO authenticated` |
| 20261112081339_01_tertiary_registration_outcomes_waitlist_response | 20261110124542_01_tertiary_registration_outcomes_waitlist_response | af63203eab | CHECK renamed `…_reason_check` → `…_reason_shape` |
| 20261112084133_59_accounting_policy_versions | 20261110124602_59_accounting_policy_versions | 6f7f143899 | overlap trigger returns early on an unordered window so the CHECK names the defect (6+) |

## 7. Proposed remedy (for the CTO; nothing here is implemented)

### (a) Real gaps in the replayed schema: one new forward migration

These 265 findings are real in the replayed schema and can be cleared by
static statements in one new migration. The new file would itself be reviewed:
it must contain no `DO` block, and if it creates no table it needs no restore
note. It should still carry a `-- Forward recovery:` note.

1. **INDEX_MISSING, 227 tables**
   - For each of the 216 tables marked `(tenant_id, organization_id)` in the appendix:
     `CREATE INDEX IF NOT EXISTS <table>_tenant_org_idx ON public.<table> (tenant_id, organization_id);`
   - For each of these 11 tables: `CREATE INDEX IF NOT EXISTS <table>_tenant_idx ON public.<table> (tenant_id);`
     They are abuse_budget_counters, audit_chain_checkpoints, audit_chain_heads,
     audit_tombstones, audit_verification_runs, ict_device_backfill_quarantine,
     ict_support_ticket_backfill_quarantine, library_copy_custody, library_licence_seats,
     university_exam_publication_notifications and university_exam_schedule_version_slots.
   - The longest generated name is 56 characters, under the 63-character limit.
   - Decision points for the CTO:
     - 199 of these tables already have an index leading with `tenant_id`, so the composite adds write cost. Adding it is the only way to satisfy the current rule.
     - For `organizations_type_backup_20261117`, dropping the backup table may be preferable to indexing it. That is a destructive change and needs separate approval.
2. **HISTORY_NOT_APPEND_ONLY, 38 tables.** The migration would add one raising
   function, `CREATE FUNCTION public.bp_reject_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = 'check_violation'; END $$;`,
   and per table `CREATE TRIGGER <table>_append_only BEFORE UPDATE OR DELETE ON public.<table> FOR EACH ROW EXECUTE FUNCTION public.bp_reject_history_mutation();`.
   - **Safe by static scan (21 tables, no backend update/delete call site):**
     activity_results, alumni_regulator_correction_receipts, asset_receipts, assignment_result_reads,
     audit_search_snapshots, export_disclosure_receipts, finance_payment_dispute_events, grade_conflicts,
     grade_reviews, lms_topic_view_marks, native_offline_intent_receipts, payment_methods_tokens,
     provider_callback_accounts, research_results, research_review_receipts, university_exam_mark_entries,
     university_exam_result_approvals, university_exam_result_decisions, webhook_event_types,
     webhook_mutation_intents and webhook_retention_policies.
     - `lms_topic_view_marks` carries a BEFORE UPDATE `lms_bump_version_no` trigger, which implies it is updated through SQL even though no backend call site was found. `lms_video_callback_holds` (below) carries the same trigger.
     - Some, such as `payment_methods_tokens` and `webhook_retention_policies`, read as mutable configuration rather than history. Each needs an owner check before a trigger is added.
   - **Not safe without a design change (17 tables with backend update/delete call sites):**
     audit_chain_heads, audit_exceptional_grants, audit_integrity_leases, auth_mfa_code_receipts,
     finance_payment_disputes, grade_appeals, grade_current_projections, grade_publications,
     lms_video_callback_holds, payouts, provider_callback_receipts, provider_callback_reconciliations,
     webhook_deliveries, webhook_outbox, webhook_signing_keys, webhook_subscriptions and
     webhook_verification_challenges.
     - Each needs one of three things: a superseding-version redesign, a checker change that lets a reviewed declaration say "not history", or a named debt entry. A trigger alone would break the backend.
3. RLS, USING, WITH CHECK and RLS-later-disabled: nothing to add (0 real gaps).

### (b) Declaration-only findings (972) that cannot be satisfied without editing an applied file

These are RESTORE_PATH_MISSING (902 tables in 286 files), SCOPE_INVALID (62)
and DYNAMIC_DDL (8). The checker reads these declarations only from the
creating file, so no forward migration can clear them, and applied migrations
may not be edited. The options the current design allows, and the ones that
need a checker change:

1. **Current design, no checker change.** Named baseline `entries`
   `{table, reason, why}` (why ≥ 20 characters), one per finding, with `ceiling`
   raised to the entry count, up to 972 entries.
   - The list is shrink-only afterwards, and stale entries fail.
   - Weakness: entries bind table + reason, not file or content. DYNAMIC_DDL entries would all be `table: '*'`.
   - Raising `ceiling` from 0 loosens a ratchet, so it needs an explicit owner decision.
2. **Checker change, CTO decision:**
   - Read restore notes and scope classes from a reviewed side registry keyed by migration content sha256. For scope, map `scripts/migration-rls-control-plane-allowlist.json`, which already classifies 61 of the 62 tables, into the FR-014 vocabulary with an owner.
   - Parse `RENAME COLUMN`, which removes the `commercial_offers` false positive.
   - Narrow DYNAMIC_DDL to DO/EXECUTE bodies that contain RLS, policy, grant or role DDL. Under that rule only the `CREATE ROLE` block in `20261110124440_40_ux_evidence_records` would remain.
3. The two `CLOSED_CLASS_WITHOUT_OWNER` findings (country profiles) have the same constraint. Only the `owner:` text is missing in the applied header.

### (c) What the baseline would have to say for the gate to be honest

This is a proposal only; this job did not change the baseline.

- Replace `reviewFrom` plus a name-hash with **population by content**: the 264 pre-existing files as `{name, sha256}` pairs. Optionally keep a single digest over the sorted `sha256  name` lines. Today that population is 264 files, all present and byte-identical.
- Review rule: every migration whose content is not in that set is reviewed, whatever its timestamp: 411 files and 940 tables today. A pre-existing file whose bytes change becomes reviewed, or fails.
- Named debt: one entry per remaining finding after (a), bound to `{file, sha256, table, reason, why}`. After (a) that would be 972 declaration-only entries plus the 17 history tables needing design, or fewer if the checker changes in (b)2 land. `ceiling` = the entry count, shrink-only.
- `historyDebtCeiling` pinned to **43**, the FR-015 debt of the 264 under the content population. The current-cutoff figure of 80 counts 37 reviewed tables as pre-existing.
- No finding is hidden: the gate output names every debt entry.

## Reproduction (scratch directory, outside the repository)

- `population.py`: section 1 (prints the `POP …` lines).
- `review-by-content.mjs <migrations-dir> preexisting.json`: section 2 (checker exports, real order, content population).
- `replay-catalog.mjs <migrations-dir> reviewed_tables.json catalog.json`: section 4 (PGlite whole-chain replay plus catalog read).
- `analyze.py`: the counts and the appendix tables (prints the `SUMMARY …` lines).

## Appendix: per-table findings by rule

### INDEX_MISSING (227 findings, 227 tables)

| table | creating migration | required leading path | replayed schema | index leading tenant_id exists |
|---|---|---|---|---|
| abuse_budget_counters | 20261110124415_55_api_provider_observability.sql | (tenant_id) | REAL gap | no |
| access_custom_roles | 20261110124426_30_principal_capabilities_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| access_exit_fences | 20261110124426_30_principal_capabilities_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| access_grant_deliveries | 20261110124426_30_principal_capabilities_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| access_grant_events | 20261110124426_30_principal_capabilities_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| activity_event_versions | 20261110124159_activity_versioned_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| activity_result_versions | 20261110124159_activity_versioned_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| admission_lead_conversions | 20261110124341_admission_leads.sql | (tenant_id, organization_id) | REAL gap | yes |
| admission_outbox | 20261110124330_admission_outbox.sql | (tenant_id, organization_id) | REAL gap | yes |
| aid_appeal_decisions | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| aid_appeals | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| aid_applications | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| aid_policies | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_event_accommodation_bases | 20261110124435_46_alumni_event_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_event_accommodations | 20261110124435_46_alumni_event_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_event_attendance_decisions | 20261110124435_46_alumni_event_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_event_check_ins | 20261110124435_46_alumni_event_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_event_reservation_transitions | 20261110124435_46_alumni_event_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| alumni_wire_attempts | 20261110124444_49_alumni_outcomes_international.sql | (tenant_id, organization_id) | REAL gap | yes |
| asset_acquisitions | 20261110124537_59_asset_acquisitions_condition_events.sql | (tenant_id, organization_id) | REAL gap | yes |
| asset_condition_events | 20261110124537_59_asset_acquisitions_condition_events.sql | (tenant_id, organization_id) | REAL gap | yes |
| asset_custody_events | 20261110124249_asset_custody_handover.sql | (tenant_id, organization_id) | REAL gap | no |
| asset_custody_handover_outcomes | 20261110124458_asset_custody_handover_outcomes.sql | (tenant_id, organization_id) | REAL gap | yes |
| asset_disposal_evidence | 20261110124424_58_asset_stock_journeys.sql | (tenant_id, organization_id) | REAL gap | yes |
| asset_handover_acks | 20261110124424_58_asset_stock_journeys.sql | (tenant_id, organization_id) | REAL gap | yes |
| assignment_audience_members | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | no |
| assignment_deliveries | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| assignment_extensions | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| assignment_lateness_facts | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | no |
| assignment_publications | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| assignment_result_reads | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | no |
| assignment_results | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| assignment_versions | 20261110124355_lms_assignment_journey.sql | (tenant_id, organization_id) | REAL gap | no |
| audit_chain_checkpoints | 20261110124408_78_security_audit_evidence.sql | (tenant_id) | REAL gap | no |
| audit_chain_heads | 20261110124408_78_security_audit_evidence.sql | (tenant_id) | REAL gap | no |
| audit_disclosure_receipts | 20261110124408_78_security_audit_evidence.sql | (tenant_id, organization_id) | REAL gap | yes |
| audit_export_snapshots | 20261110124408_78_security_audit_evidence.sql | (tenant_id, organization_id) | REAL gap | yes |
| audit_search_snapshots | 20261110124417_37_tenant_isolation.sql | (tenant_id, organization_id) | REAL gap | yes |
| audit_tombstones | 20261110124408_78_security_audit_evidence.sql | (tenant_id) | REAL gap | no |
| audit_verification_runs | 20261110124408_78_security_audit_evidence.sql | (tenant_id) | REAL gap | no |
| boarding_handover_disputes | 20261110124059_boarding_handover.sql | (tenant_id, organization_id) | REAL gap | yes |
| boarding_occupancy_observations | 20261110124044_boarding_occupancy_observations.sql | (tenant_id, organization_id) | REAL gap | yes |
| boarding_roll_call_entries | 20261110124048_boarding_roll_call.sql | (tenant_id, organization_id) | REAL gap | no |
| boarding_roll_call_submissions | 20261110124048_boarding_roll_call.sql | (tenant_id, organization_id) | REAL gap | yes |
| boarding_roll_calls | 20261110124048_boarding_roll_call.sql | (tenant_id, organization_id) | REAL gap | yes |
| capstone_rules | 20261110124352_research_capstone_rules.sql | (tenant_id, organization_id) | REAL gap | yes |
| clinic_visit_intents | 20261110124247_clinic_visit_intent_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| clinical_medication_administrations | 20261110124104_clinical_medication_orders_administrations.sql | (tenant_id, organization_id) | REAL gap | yes |
| clinical_screening_observations | 20261110124021_clinical_screening_observations.sql | (tenant_id, organization_id) | REAL gap | yes |
| competency_outcome_invalidations | 20261110124405_91_tvet_competency_versions.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_appeals | 20261110124125_conduct_appeals.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_conflict_checks | 20261110124147_conduct_conflict_checks.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_evidence_items | 20261110124233_conduct_evidence_custody.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_investigations | 20261110124157_conduct_investigations.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_policy_versions | 20261110124125_conduct_appeals.sql | (tenant_id, organization_id) | REAL gap | no |
| conduct_purpose_grants | 20261110124111_conduct_purpose_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| conduct_restorations | 20261110124300_conduct_appeal_restorations.sql | (tenant_id, organization_id) | REAL gap | yes |
| counseling_case_note_versions | 20261110124207_counseling_case_notes.sql | (tenant_id, organization_id) | REAL gap | yes |
| counseling_safety_actions | 20261110124303_counseling_support_plan.sql | (tenant_id, organization_id) | REAL gap | yes |
| counseling_support_plans | 20261110124303_counseling_support_plan.sql | (tenant_id, organization_id) | REAL gap | yes |
| decision_vocabularies | 20261110124332_research_defence_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_appeal_events | 20261110124024_employment_appeal_history.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_appeals | 20261110124012_employment_appeals_restorations.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_complaint_events | 20261110124047_employment_complaint_case_states.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_exit_work_items | 20261110124018_employment_exit_custody_items.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_findings | 20261110124033_employment_findings.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_investigations | 20261110124050_employment_investigations.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_redundancy_proposals | 20261110124054_employment_redundancy_proposals.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_restorations | 20261110124012_employment_appeals_restorations.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_term_notices | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_term_versions | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| employment_transitions | 20261110124003_employment_protected_transitions.sql | (tenant_id, organization_id) | REAL gap | yes |
| evidence_holds | 20261110124525_15_durable_process.sql | (tenant_id, organization_id) | REAL gap | yes |
| examiner_appointments | 20261110124256_research_examiner_appointments.sql | (tenant_id, organization_id) | REAL gap | yes |
| examiner_rules | 20261110124256_research_examiner_appointments.sql | (tenant_id, organization_id) | REAL gap | yes |
| export_artifacts | 20261110124425_52_cohort_export_lifecycle.sql | (tenant_id, organization_id) | REAL gap | yes |
| export_recipients | 20261110124425_52_cohort_export_lifecycle.sql | (tenant_id, organization_id) | REAL gap | yes |
| export_snapshot_members | 20261110124425_52_cohort_export_lifecycle.sql | (tenant_id, organization_id) | REAL gap | no |
| external_recipients | 20261110124404_74_provider_data_exchange.sql | (tenant_id, organization_id) | REAL gap | yes |
| facility_work_order_events | 20261110124437_33_security_operations.sql | (tenant_id, organization_id) | REAL gap | yes |
| feature_phone_checkins | 20261110124406_86_tertiary_attendance_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| file_cleanup_attempts | 20261110124525_15_durable_process.sql | (tenant_id, organization_id) | REAL gap | no |
| file_objects | 20261110124525_15_durable_process.sql | (tenant_id, organization_id) | REAL gap | yes |
| file_reservations | 20261110124525_15_durable_process.sql | (tenant_id, organization_id) | REAL gap | yes |
| file_scan_evidence | 20261110124525_15_durable_process.sql | (tenant_id, organization_id) | REAL gap | no |
| finance_approval_policy_approvals | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| finance_exports | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| finance_payment_dispute_events | 20261110124407_19_finance_waivers_disputes.sql | (tenant_id, organization_id) | REAL gap | yes |
| finance_writeoff_approvals | 20261110124521_31_record_boundary_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| hr_employment_versions | 20261110124427_17_employment_relationships.sql | (tenant_id, organization_id) | REAL gap | yes |
| hr_linkages | 20261110124427_17_employment_relationships.sql | (tenant_id, organization_id) | REAL gap | yes |
| ict_admin_intents | 20261110124520_20_ict_support.sql | (tenant_id, organization_id) | REAL gap | yes |
| ict_device_backfill_quarantine | 20261110124520_20_ict_support.sql | (tenant_id) | REAL gap | no |
| ict_support_ticket_backfill_quarantine | 20261110124520_20_ict_support.sql | (tenant_id) | REAL gap | no |
| ict_support_ticket_intents | 20261110124520_20_ict_support.sql | (tenant_id, organization_id) | REAL gap | yes |
| identity_context_selections | 20261110124601_21_identity_principal_status_context_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| institution_thank_you_messages | 20261110124036_institution_model_outcome_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| integration_oauth_starts | 20261110124438_73_provider_custody.sql | (tenant_id, organization_id) | REAL gap | yes |
| job_gate_decisions | 20261110124412_95_job_leases_and_schedules.sql | (tenant_id, organization_id) | REAL gap | yes |
| learner_batch_item_supersessions | 20261110124431_96_learner_batches_invitation_revocations.sql | (tenant_id, organization_id) | REAL gap | yes |
| learner_batch_items | 20261110124431_96_learner_batches_invitation_revocations.sql | (tenant_id, organization_id) | REAL gap | yes |
| learner_relationship_outbox | 20261110124421_21_identity_relationships_invitations.sql | (tenant_id, organization_id) | REAL gap | yes |
| learner_relationship_versions | 20261110124421_21_identity_relationships_invitations.sql | (tenant_id, organization_id) | REAL gap | yes |
| leave_balance_ledger | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| leave_decisions | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| leave_evidence | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | no |
| ledger_correction_decisions | 20261110124439_18_finance_adjustments_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| library_copy_custody | 20261110124138_library_copies.sql | (tenant_id) | REAL gap | no |
| library_fine_appeals | 20261110124259_library_fine_policy_appeals.sql | (tenant_id, organization_id) | REAL gap | no |
| library_fine_obligation_corrections | 20261120120000_library_fine_obligation_corrections.sql | (tenant_id, organization_id) | REAL gap | yes |
| library_fine_obligations | 20261110124410_library_fine_obligations.sql | (tenant_id, organization_id) | REAL gap | yes |
| library_intent_conflicts | 20261110124342_library_intent_conflicts.sql | (tenant_id, organization_id) | REAL gap | yes |
| library_intents | 20261110124153_library_mutation_intents.sql | (tenant_id, organization_id) | REAL gap | yes |
| library_licence_seats | 20261110124141_library_licences.sql | (tenant_id) | REAL gap | no |
| library_loss_facts | 20261110124225_library_loss_facts.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_accommodation_partitions | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_answer_entries | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_answer_key_partitions | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_assignment_attempts | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_assignment_policy_versions | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_assignment_transitions | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_attempt_authorizations | 20261110124422_70_lms_quiz_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_attempt_receipts | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_attempt_transitions | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_attempt_versions | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_forum_transitions | 20261110124357_68_lms_forum_lifecycle.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_lateness_consequences | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_lateness_facts | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_material_guardian_grants | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_material_publication_versions | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_moderation_partitions | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_question_explanations | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_question_keys | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_quiz_audit_events | 20261110124359_71_lms_quiz_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_quiz_cohort_members | 20261110124422_70_lms_quiz_journey.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_research_partitions | 20261110124334_lms_content_publication_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| lms_submission_receipts | 20261110124338_lms_assignment_model.sql | (tenant_id, organization_id) | REAL gap | yes |
| maintenance_acceptances | 20261110124424_58_asset_stock_journeys.sql | (tenant_id, organization_id) | REAL gap | yes |
| manual_emergency_leave_records | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| operation_effect_transitions | 20261110124418_75_provider_money_messages_identity.sql | (tenant_id, organization_id) | REAL gap | yes |
| organizations_type_backup_20261117 | 20261117180000_organization_leaf_type_check.sql | (tenant_id, organization_id) | REAL gap | no |
| participation_contests | 20261110124004_lms_analytics_recognition_projections.sql | (tenant_id, organization_id) | REAL gap | yes |
| payroll_time_inputs | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| performance_assessment_appeals | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| performance_assessment_responses | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| performance_assessment_versions | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| performance_assessments | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_assessment_components | 20261110124347_placement_assessment_components.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_assessment_schema_components | 20261110124343_placement_assessment_schemas.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_assessment_schemas | 20261110124343_placement_assessment_schemas.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_case_routes | 20261110124508_92_tvet_placement_results_cases_sync.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_conflict_declarations | 20261110124235_placement_conflict_declarations.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_evidence_records | 20261110124208_placement_evidence_gate.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_log_attestations | 20261110124246_placement_log_attestations.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_log_dispute_resolutions | 20261110124328_placement_supervision_disputes.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_log_disputes | 20261110124328_placement_supervision_disputes.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_log_evidence | 20261110124301_placement_log_evidence_corrections.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_outcomes | 20261110124400_placement_outcomes.sql | (tenant_id, organization_id) | REAL gap | yes |
| placement_supervisor_assignments | 20261110124328_placement_supervision_disputes.sql | (tenant_id, organization_id) | REAL gap | yes |
| privacy_incident_scopes | 20261110124443_81_privacy_incident_register.sql | (tenant_id, organization_id) | REAL gap | yes |
| progression_reentries | 20261110124505_learner_membership_transitions.sql | (tenant_id, organization_id) | REAL gap | yes |
| provider_callback_reconciliations | 20261110124415_55_api_provider_observability.sql | (tenant_id, organization_id) | REAL gap | yes |
| recognition_audience_history | 20261110124004_lms_analytics_recognition_projections.sql | (tenant_id, organization_id) | REAL gap | yes |
| recognition_awards | 20261110124004_lms_analytics_recognition_projections.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_accommodations | 20261110124307_recruitment_assessments.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_appeals | 20261110124329_recruitment_checks_appeals.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_application_intents | 20261110124244_recruitment_applications.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_check_intents | 20261110124329_recruitment_checks_appeals.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_offer_deliveries | 20261110124302_recruitment_offer_deliveries.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_offer_operation_intents | 20261110124228_recruitment_offers_conversion.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_operation_intents | 20261110124203_recruitment_requisitions.sql | (tenant_id, organization_id) | REAL gap | yes |
| recruitment_policy_intents | 20261110124318_recruitment_policy_publish.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_calendar_intervals | 20261110124108_research_school_time_intervals.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_capability_grants | 20261110124152_research_ethics_suspension_and_capability.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_collection_events | 20261110124130_research_ethics_approvals.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_correction_cycles | 20261110124317_research_correction_cycles.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_data_grants | 20261110124039_research_draft_lineage_and_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_defence_records | 20261110124332_research_defence_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_draft_objects | 20261110124039_research_draft_lineage_and_grants.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_ethics_approvals | 20261110124130_research_ethics_approvals.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_examination_decisions | 20261110124332_research_defence_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_panel_members | 20261110124026_research_panel_review_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_progress_records | 20261110124035_research_progress_rules_and_checkins.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_progress_rules | 20261110124035_research_progress_rules_and_checkins.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_proposal_reviews | 20261110124026_research_panel_review_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_proposal_versions | 20261110124113_research_proposal_versions.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_publication_records | 20261110124049_research_publication_provenance.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_reminder_consents | 20261110124058_research_reminders_and_consent.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_reminder_rules | 20261110124058_research_reminders_and_consent.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_reminders | 20261110124058_research_reminders_and_consent.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_results | 20261110124241_research_results.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_review_corrections | 20261110124119_research_review_corrections.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_review_receipts | 20261110124350_research_review_receipts.sql | (tenant_id, organization_id) | REAL gap | yes |
| research_thesis_submissions | 20261110124305_research_thesis_submissions.sql | (tenant_id, organization_id) | REAL gap | yes |
| rights_export_capabilities | 20261110124509_83_consent_scope_and_rights_export.sql | (tenant_id, organization_id) | REAL gap | yes |
| scheduled_shifts | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | no |
| security_incident_evidence_versions | 20261110124437_33_security_operations.sql | (tenant_id, organization_id) | REAL gap | yes |
| staff_research_qualifications | 20261110124229_research_supervisor_assignments.sql | (tenant_id, organization_id) | REAL gap | yes |
| statement_receipt_deliveries | 20261110124521_31_record_boundary_records.sql | (tenant_id, organization_id) | REAL gap | yes |
| stock_corrections | 20261110124335_stock_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| stock_counts | 20261110124335_stock_ledger.sql | (tenant_id, organization_id) | REAL gap | yes |
| stock_variances | 20261110124335_stock_ledger.sql | (tenant_id, organization_id) | REAL gap | no |
| supervision_rules | 20261110124229_research_supervisor_assignments.sql | (tenant_id, organization_id) | REAL gap | yes |
| supervisor_assignments | 20261110124229_research_supervisor_assignments.sql | (tenant_id, organization_id) | REAL gap | yes |
| supervisor_conflict_declarations | 20261110124229_research_supervisor_assignments.sql | (tenant_id, organization_id) | REAL gap | yes |
| sync_operation_intents | 20261110124221_sync_operation_intents.sql | (tenant_id, organization_id) | REAL gap | yes |
| sync_retained_reports | 20261110124201_sync_retained_reports.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_course_reservations | 20261110124042_tertiary_registration_aggregate.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_offering_publications | 20261110124315_tertiary_offering_publications.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_offering_sections | 20261110124322_tertiary_section_allocations.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_prerequisite_decisions | 20261110124337_tertiary_prerequisite_decisions.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_registration_aggregates | 20261110124042_tertiary_registration_aggregate.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_registration_transitions | 20261110124053_tertiary_registration_transitions.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_section_allocations | 20261110124322_tertiary_section_allocations.sql | (tenant_id, organization_id) | REAL gap | yes |
| tertiary_waitlist_positions | 20261110124340_tertiary_waitlist.sql | (tenant_id, organization_id) | REAL gap | yes |
| timesheet_entries | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | no |
| timesheet_versions | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| timesheets | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |
| timetable_deliveries | 20261110124353_timetable_versions_tables.sql | (tenant_id, organization_id) | REAL gap | no |
| timetable_withdrawals | 20261110124353_timetable_versions_tables.sql | (tenant_id, organization_id) | REAL gap | yes |
| university_exam_conflict_declarations | 20261110124311_tertiary_exam_conflict_declarations.sql | (tenant_id, organization_id) | REAL gap | yes |
| university_exam_publication_notifications | 20261110124155_tertiary_exam_schedule_versions.sql | (tenant_id) | REAL gap | no |
| university_exam_schedule_version_slots | 20261110124155_tertiary_exam_schedule_versions.sql | (tenant_id) | REAL gap | no |
| webhook_mutation_intents | 20261110124433_76_provider_webhook_delivery.sql | (tenant_id, organization_id) | REAL gap | yes |
| webhook_signing_keys | 20261110124433_76_provider_webhook_delivery.sql | (tenant_id, organization_id) | REAL gap | yes |
| webhook_verification_challenges | 20261110124433_76_provider_webhook_delivery.sql | (tenant_id, organization_id) | REAL gap | yes |
| work_schedule_versions | 20261110124441_43_work_and_leave.sql | (tenant_id, organization_id) | REAL gap | yes |

### HISTORY_NOT_APPEND_ONLY (38 findings, 38 tables)

| table | creating migration | class (name pattern) | replayed schema | backend update/delete call sites (non-test) | anon/authenticated grants |
|---|---|---|---|---|---|
| activity_results | 20261110124159_activity_versioned_records.sql | academic | REAL gap | 0 | none |
| alumni_regulator_correction_receipts | 20261110124444_49_alumni_outcomes_international.sql | financial | REAL gap | 0 | none |
| asset_receipts | 20261110124424_58_asset_stock_journeys.sql | financial | REAL gap | 0 | none |
| assignment_result_reads | 20261110124355_lms_assignment_journey.sql | academic | REAL gap | 0 | none |
| audit_chain_heads | 20261110124408_78_security_audit_evidence.sql | audit | REAL gap | 2: backend/src/audit/audit-chain.helper.ts, backend/src/audit/audit-platform-chain.helper.ts | none |
| audit_exceptional_grants | 20261110124408_78_security_audit_evidence.sql | audit | REAL gap | 1: backend/src/audit/audit-access-grant.service.ts | none |
| audit_integrity_leases | 20261110124539_78_audit_integrity_lease_platform_receipts.sql | audit | REAL gap | 1: backend/src/audit/audit-integrity-pass.helper.ts | none |
| audit_search_snapshots | 20261110124417_37_tenant_isolation.sql | audit | REAL gap | 0 | none |
| auth_mfa_code_receipts | 20261119210000_bff_mfa_session_binding.sql | financial | REAL gap | 1: backend/src/auth/web-ceremonies/mfa-replay-receipt.helper.ts | none |
| export_disclosure_receipts | 20261110124425_52_cohort_export_lifecycle.sql | financial | REAL gap | 0 | none |
| finance_payment_dispute_events | 20261110124407_19_finance_waivers_disputes.sql | financial | REAL gap | 0 | none |
| finance_payment_disputes | 20261110124407_19_finance_waivers_disputes.sql | financial | REAL gap | 1: backend/src/finance-collection/finance-dispute.service.ts | none |
| grade_appeals | 20261110124413_01_academic_publication.sql | academic | REAL gap | 1: backend/src/academic-publication/grade-appeal.service.ts | none |
| grade_conflicts | 20261110124413_01_academic_publication.sql | academic | REAL gap | 0 | none |
| grade_current_projections | 20261110124413_01_academic_publication.sql | academic | REAL gap | 1: backend/src/academic-publication/grade-projection.helper.ts | none |
| grade_publications | 20261110124413_01_academic_publication.sql | academic | REAL gap | 1: backend/src/academic-publication/grade-publication.service.ts | none |
| grade_reviews | 20261110124413_01_academic_publication.sql | academic | REAL gap | 0 | none |
| lms_topic_view_marks | 20261110124403_68_lms_forum_topics_replies.sql | academic | REAL gap | 0 | none |
| lms_video_callback_holds | 20261110124515_72_lms_video_provider.sql | provider | REAL gap | 1: backend/src/lms/video-participation/lms-video-callback-store.helper.ts | none |
| native_offline_intent_receipts | 20261110124447_25_native_offline_intent_receipts.sql | financial | REAL gap | 0 | none |
| payment_methods_tokens | 20261110124418_75_provider_money_messages_identity.sql | financial | REAL gap | 0 | none |
| payouts | 20261110124418_75_provider_money_messages_identity.sql | financial | REAL gap | 1: backend/src/finance/provider-operation-records.helper.ts | none |
| provider_callback_accounts | 20261110124415_55_api_provider_observability.sql | provider | REAL gap | 0 | none |
| provider_callback_receipts | 20261110124415_55_api_provider_observability.sql | provider | REAL gap | 2: backend/src/integrations/provider-callback-receipt-store.helper.ts, backend/src/integrations/provider-callback-reconciliation.service.ts | none |
| provider_callback_reconciliations | 20261110124415_55_api_provider_observability.sql | provider | REAL gap | 1: backend/src/integrations/provider-callback-reconciliation.service.ts | none |
| research_results | 20261110124241_research_results.sql | academic | REAL gap | 0 | none |
| research_review_receipts | 20261110124350_research_review_receipts.sql | financial | REAL gap | 0 | none |
| university_exam_mark_entries | 20261110124248_tertiary_exam_results.sql | academic | REAL gap | 0 | none |
| university_exam_result_approvals | 20261110124248_tertiary_exam_results.sql | academic | REAL gap | 0 | none |
| university_exam_result_decisions | 20261110124248_tertiary_exam_results.sql | academic | REAL gap | 0 | none |
| webhook_deliveries | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 4: backend/src/integrations/integrations-webhooks-mutations.helper.ts, backend/src/queues/processors/webhook.processor.ts, backend/src/queues/provider-webhook-delivery.service.ts, backend/src/queues/webhook-retention.service.ts | none |
| webhook_event_types | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 0 | none |
| webhook_mutation_intents | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 0 | none |
| webhook_outbox | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 1: backend/src/queues/webhook-retention.service.ts | none |
| webhook_retention_policies | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 0 | none |
| webhook_signing_keys | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 3: backend/src/integrations/integrations-webhooks-keys.service.ts, backend/src/integrations/integrations-webhooks-mutations.helper.ts, backend/src/queues/webhook-retention.service.ts | none |
| webhook_subscriptions | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 5: backend/src/integrations/integrations-webhooks-keys.service.ts, backend/src/integrations/integrations-webhooks-mutations.helper.ts, backend/src/integrations/integrations-webhooks.service.ts, backend/src/queues/webhook-retention.service.ts, backend/src/queues/webhook-secret-migration.service.ts | none |
| webhook_verification_challenges | 20261110124433_76_provider_webhook_delivery.sql | provider | REAL gap | 2: backend/src/integrations/integrations-webhooks-keys.service.ts, backend/src/queues/webhook-retention.service.ts | none |

### SCOPE_INVALID (62 findings, 62 tables)

| table | creating migration | reason | tenant_id in replayed schema |
|---|---|---|---|
| audit_integrity_leases | 20261110124539_78_audit_integrity_lease_platform_receipts.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_abuse_budgets | 20261110124434_05_auth_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_ceremonies | 20261110124434_05_auth_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_ceremony_effects | 20261110124434_05_auth_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_ceremony_events | 20261110124434_05_auth_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_mfa_code_receipts | 20261119210000_bff_mfa_session_binding.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| auth_mfa_elevations | 20261110124604_05_mfa_session_elevation.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| bff_ceremony_attempts | 20261110124522_42_web_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| bff_ceremony_failures | 20261110124522_42_web_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| bff_ceremony_links | 20261110124522_42_web_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| commercial_offers | 20261110124452_36_tenancy_lifecycle.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | yes |
| control_plane_audit_facts | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| country_profile_catalogue_events | 20261110124514_11_country_profiles.sql | CLOSED_CLASS_WITHOUT_OWNER | no |
| country_profile_versions | 20261110124514_11_country_profiles.sql | CLOSED_CLASS_WITHOUT_OWNER | no |
| custody_evidence_receipts | 20261110124449_34_session_custody_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| diagnostics_profiles | 20261110124404_74_provider_data_exchange.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| encryption_key_versions | 20261110124429_80_security_keys_supply_chain.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| entitlement_operation_maps | 20261110124517_36_tenancy_lifecycle_controls.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| exchange_connections | 20261110124404_74_provider_data_exchange.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| exchange_schema_versions | 20261110124404_74_provider_data_exchange.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| institution_schema_variants | 20261110124451_24_locale_policy.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| job_retention_policies | 20261110124412_95_job_leases_and_schedules.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| job_schedule_policies | 20261110124412_95_job_leases_and_schedules.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| job_schedule_runs | 20261110124412_95_job_leases_and_schedules.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| key_rotation_requests | 20261110124429_80_security_keys_supply_chain.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| lms_measurement_evidence | 20261110124430_69_lms_offline_experience.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| locale_admissions | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| manifest_transitions | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| mfa_factor_bindings | 20261110124522_42_web_ceremonies.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| operation_evidence_links | 20261110124415_55_api_provider_observability.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| operational_signal_drops | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| operational_signal_events | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| performance_budgets | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| privacy_incident_access_grants | 20261110124443_81_privacy_incident_register.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| privacy_incident_events | 20261110124443_81_privacy_incident_register.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| privacy_incidents | 20261110124443_81_privacy_incident_register.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| profile_cells | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| provider_operation_contracts | 20261110124415_55_api_provider_observability.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| redirect_allowlist | 20261110124450_79_security_content_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_activations | 20261110124525_15_durable_process.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_admission_receipts | 20261110124432_39_release_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_control_state | 20261110124432_39_release_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_evidence | 20261110124429_80_security_keys_supply_chain.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_manifests | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_operation_catalogue | 20261110124432_39_release_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_profile_manifests | 20261110124432_39_release_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_profile_operation_admission | 20261110124459_28_offline_recovery_profile_admission.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_receipts | 20261110124525_15_durable_process.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| release_tcb_components | 20261110124432_39_release_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| report_projection_versions | 20261110124417_37_tenant_isolation.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| response_policy_evidence | 20261110124450_79_security_content_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| sanitizer_policies | 20261110124450_79_security_content_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| secret_inventory | 20261110124429_80_security_keys_supply_chain.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| security_exceptions | 20261110124429_80_security_keys_supply_chain.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| security_profile_versions | 20261110124449_34_session_custody_control_plane.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| session_custody_audit_events | 20261110124536_34_session_custody_audit_events.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| signal_inventories | 20261110124414_08_cohort_profiles.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| support_elevations | 20261110124417_37_tenant_isolation.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| surface_offline_boundary | 20261110124416_27_surface_offline_boundary.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| ux_evidence_records | 20261110124440_40_ux_evidence_records.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| webhook_event_types | 20261110124433_76_provider_webhook_delivery.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |
| webhook_retention_policies | 20261110124433_76_provider_webhook_delivery.sql | MISSING_TENANT_WITHOUT_CLOSED_CLASS | no |

### DYNAMIC_DDL (8 findings, 8 files)

- 20261110124006_clinic_visits_organization_scope.sql
- 20261110124009_participation_contest_intent.sql
- 20261110124010_risk_alerts_to_support_cues.sql
- 20261110124055_conduct_case_facts.sql
- 20261110124115_clinic_visit_clinical_items.sql
- 20261110124331_inventory_maintenance_school_scope.sql
- 20261110124440_40_ux_evidence_records.sql
- 20261118180110_lms_accommodation_refs_partition_pointer.sql

### RESTORE_PATH_MISSING (902 findings, 902 tables, 286 creating files)

| creating migration | tables |
|---|---|
| 20261110124003_employment_protected_transitions.sql | employment_policy_versions, employment_transitions |
| 20261110124004_lms_analytics_recognition_projections.sql | participation_contests, participation_indicator_definitions, participation_indicator_values, recognition_audience_history, recognition_awards, recognition_definitions, support_cues |
| 20261110124007_clinic_visit_versions.sql | clinic_visit_versions |
| 20261110124011_boarding_departures.sql | boarding_departures |
| 20261110124012_employment_appeals_restorations.sql | employment_appeals, employment_restorations |
| 20261110124014_boarding_return_reconciliation.sql | boarding_return_discrepancies |
| 20261110124016_clinical_emergency_actions.sql | clinical_emergency_actions |
| 20261110124017_boarding_placement_policy.sql | boarding_placement_policy_versions |
| 20261110124018_employment_exit_custody_items.sql | employment_exit_work_items |
| 20261110124019_tertiary_exam_registration_decisions.sql | university_exam_registration_decisions |
| 20261110124020_conduct_allegation_intake.sql | conduct_allegations |
| 20261110124021_clinical_screening_observations.sql | clinical_screening_observations |
| 20261110124022_transcript_delivery_records.sql | transcript_delivery_records |
| 20261110124023_tertiary_exam_venue_safety_evidence.sql | university_exam_venue_evidence |
| 20261110124024_employment_appeal_history.sql | employment_appeal_events |
| 20261110124026_research_panel_review_decisions.sql | research_panel_members, research_proposal_reviews |
| 20261110124028_tertiary_exam_attempt_history.sql | university_exam_attempts |
| 20261110124029_clinical_referrals.sql | clinical_referrals |
| 20261110124030_employment_complaint_intake.sql | employment_complaints |
| 20261110124031_gpa_rule_versions.sql | gpa_rule_versions |
| 20261110124032_tertiary_exam_assessment_components.sql | university_exam_components |
| 20261110124033_employment_findings.sql | employment_findings |
| 20261110124034_transcript_issuer_schemas.sql | transcript_issuer_schemas |
| 20261110124035_research_progress_rules_and_checkins.sql | research_progress_records, research_progress_rules |
| 20261110124036_institution_model_outcome_records.sql | institution_message_consents, institution_outcome_approvals, institution_source_claims, institution_thank_you_messages |
| 20261110124037_tertiary_exam_mode_activation.sql | university_exam_mode_activations |
| 20261110124038_conduct_hearing_receipts.sql | conduct_hearing_receipts |
| 20261110124039_research_draft_lineage_and_grants.sql | research_data_grants, research_draft_objects |
| 20261110124040_transcript_fee_obligations.sql | transcript_fee_obligations |
| 20261110124041_clinical_service_obligations.sql | clinical_service_obligations |
| 20261110124042_tertiary_registration_aggregate.sql | tertiary_course_reservations, tertiary_registration_aggregates |
| 20261110124043_transcript_recognition_disclosure.sql | transcript_award_decisions, transcript_disclosure_policies |
| 20261110124044_boarding_occupancy_observations.sql | boarding_occupancy_observations |
| 20261110124045_library_return_facts.sql | library_return_facts |
| 20261110124047_employment_complaint_case_states.sql | employment_complaint_events |
| 20261110124048_boarding_roll_call.sql | boarding_roll_call_entries, boarding_roll_call_submissions, boarding_roll_calls |
| 20261110124049_research_publication_provenance.sql | research_publication_records |
| 20261110124050_employment_investigations.sql | employment_evidence_items, employment_investigations |
| 20261110124051_tertiary_exam_seat_reservations.sql | university_exam_seat_reservations |
| 20261110124052_tertiary_exam_invigilator_lifecycle.sql | university_exam_invigilator_policies, university_exam_invigilator_transitions |
| 20261110124053_tertiary_registration_transitions.sql | tertiary_registration_transitions |
| 20261110124054_employment_redundancy_proposals.sql | employment_redundancy_proposals |
| 20261110124055_conduct_case_facts.sql | conduct_case_facts |
| 20261110124056_conversation_message_versions.sql | conversation_message_versions |
| 20261110124058_research_reminders_and_consent.sql | research_reminder_consents, research_reminder_rules, research_reminders |
| 20261110124059_boarding_handover.sql | boarding_handover_disputes, boarding_handovers, boarding_recipient_authorizations |
| 20261110124100_support_grants_and_plans.sql | support_grants, support_plans |
| 20261110124102_boarding_welfare_events.sql | boarding_welfare_events |
| 20261110124103_tertiary_exam_invigilator_acknowledgments.sql | university_exam_invigilator_acknowledgments |
| 20261110124104_clinical_medication_orders_administrations.sql | clinical_medication_administrations, clinical_medication_orders |
| 20261110124105_analytics_collection_policy_withdrawal.sql | analytics_collection_policy_versions |
| 20261110124106_communication_preview_checks.sql | communication_preview_checks |
| 20261110124107_tertiary_academic_period_versions.sql | tertiary_academic_period_versions |
| 20261110124108_research_school_time_intervals.sql | research_calendar_intervals, research_school_time_policies |
| 20261110124109_grading_scale_versions.sql | grading_scale_versions |
| 20261110124111_conduct_purpose_grants.sql | conduct_purpose_grants |
| 20261110124112_boarding_welfare_assignments.sql | boarding_welfare_assignments |
| 20261110124113_research_proposal_versions.sql | research_proposal_versions |
| 20261110124114_conduct_protective_measures.sql | conduct_protective_measures |
| 20261110124115_clinic_visit_clinical_items.sql | clinic_visit_items |
| 20261110124116_result_mappings.sql | result_mappings |
| 20261110124117_tertiary_exam_slips_and_arrangements.sql | university_exam_arrangement_requests, university_exam_slips |
| 20261110124118_communication_locale_templates.sql | communication_language_activations, communication_locale_templates |
| 20261110124119_research_review_corrections.sql | research_review_corrections |
| 20261110124120_academic_standing_decisions.sql | academic_standing_decisions |
| 20261110124122_conduct_safety_assignments.sql | conduct_safety_assignments |
| 20261110124125_conduct_appeals.sql | conduct_appeal_decisions, conduct_appeals, conduct_policy_versions |
| 20261110124126_transcript_label_records.sql | transcript_label_records |
| 20261110124127_library_titles.sql | library_titles |
| 20261110124128_tertiary_exam_accommodation_decisions.sql | university_exam_accommodation_decisions |
| 20261110124130_research_ethics_approvals.sql | research_collection_events, research_ethics_approvals |
| 20261110124131_tertiary_course_versions.sql | tertiary_course_versions |
| 20261110124132_conduct_allegation_decisions.sql | conduct_hearing_allegation_decisions |
| 20261110124133_clinical_consent_policy_versions.sql | clinical_consent_policy_versions |
| 20261110124134_tertiary_exam_eligibility_restrictions.sql | university_exam_eligibility_policy_versions, university_exam_restrictions |
| 20261110124136_boarding_placement_assignments.sql | boarding_placement_assignments |
| 20261110124137_boarding_leave_policy_versions.sql | boarding_leave_policy_versions |
| 20261110124138_library_copies.sql | library_copies, library_copy_custody |
| 20261110124139_transcript_disclosure_grants.sql | transcript_disclosure_grants, transcript_request_selections |
| 20261110124140_tertiary_exam_integrity_custody.sql | university_exam_custody_gaps, university_exam_integrity_evidence, university_exam_integrity_incidents |
| 20261110124141_library_licences.sql | library_licence_seats, library_licences |
| 20261110124145_tertiary_exam_report_policies.sql | university_exam_report_policies |
| 20261110124146_communication_sms_budget_policy.sql | communication_sms_budget_policies |
| 20261110124147_conduct_conflict_checks.sql | conduct_conflict_checks |
| 20261110124148_communication_provider_acceptances.sql | communication_provider_acceptances |
| 20261110124150_gpa_projections.sql | gpa_projections |
| 20261110124151_tertiary_exam_view_cache_policies.sql | university_exam_view_cache_policies |
| 20261110124152_research_ethics_suspension_and_capability.sql | research_capability_grants |
| 20261110124153_library_mutation_intents.sql | library_intents |
| 20261110124155_tertiary_exam_schedule_versions.sql | university_exam_publication_notifications, university_exam_schedule_version_slots, university_exam_schedule_versions |
| 20261110124157_conduct_investigations.sql | conduct_investigations |
| 20261110124158_placement_approval_decisions.sql | placement_approvals |
| 20261110124159_activity_versioned_records.sql | activity_event_versions, activity_events, activity_media_publications, activity_participation_records, activity_recognitions, activity_result_versions, activity_results |
| 20261110124201_sync_retained_reports.sql | sync_retained_reports |
| 20261110124202_transcript_issuer_keys.sql | transcript_issuer_key_events, transcript_issuer_keys |
| 20261110124203_recruitment_requisitions.sql | recruitment_operation_intents, recruitment_policy_versions, recruitment_requisitions |
| 20261110124205_comm_recipient_relationships.sql | comm_recipient_relationships |
| 20261110124207_counseling_case_notes.sql | counseling_case_assignments, counseling_case_note_versions, counseling_cases, counseling_referrals |
| 20261110124208_placement_evidence_gate.sql | placement_evidence_records, placement_requirements |
| 20261110124209_transcript_issuances.sql | transcript_issuances |
| 20261110124210_tertiary_exam_mode_custody_profiles.sql | university_exam_mode_custody_profiles |
| 20261110124211_boarding_leave_decisions.sql | boarding_leave_decisions |
| 20261110124212_admission_evidence_requests.sql | admission_applications, admission_evidence_requests, admission_policy_versions |
| 20261110124215_transcript_retrieval_custody.sql | transcript_custody_records, transcript_download_capabilities |
| 20261110124220_admission_reviews.sql | admission_reviews |
| 20261110124221_sync_operation_intents.sql | sync_operation_intents |
| 20261110124222_placement_plan_obligations_start.sql | placement_plan_obligations, placement_starts |
| 20261110124225_library_loss_facts.sql | library_loss_facts |
| 20261110124226_admission_decisions.sql | admission_decisions |
| 20261110124227_tertiary_exam_seat_plans.sql | university_exam_seat_plan_items, university_exam_seat_plans |
| 20261110124228_recruitment_offers_conversion.sql | recruitment_employment_conversions, recruitment_employment_relationships, recruitment_offer_operation_intents, recruitment_offers |
| 20261110124229_research_supervisor_assignments.sql | staff_research_qualifications, supervision_rules, supervisor_assignments, supervisor_conflict_declarations |
| 20261110124230_counseling_disclosure.sql | counseling_disclosures, counseling_policy_versions |
| 20261110124232_admission_offers.sql | admission_offers |
| 20261110124233_conduct_evidence_custody.sql | conduct_custody_events, conduct_evidence_items |
| 20261110124235_placement_conflict_declarations.sql | placement_conflict_declarations |
| 20261110124236_comm_user_blocks.sql | comm_user_blocks |
| 20261110124237_counseling_safeguarding_hold.sql | counseling_safeguarding_holds |
| 20261110124238_payroll_provider_evidence.sql | payroll_provider_evidence |
| 20261110124239_maintenance_completion_acceptance.sql | maintenance_completions |
| 20261110124241_research_results.sql | research_results |
| 20261110124243_admission_corrections.sql | admission_corrections |
| 20261110124244_recruitment_applications.sql | recruitment_application_intents, recruitment_applications |
| 20261110124246_placement_log_attestations.sql | placement_log_attestations |
| 20261110124247_clinic_visit_intent_ledger.sql | clinic_visit_intents |
| 20261110124248_tertiary_exam_results.sql | university_exam_grading_policies, university_exam_mark_entries, university_exam_result_approvals, university_exam_result_decisions, university_exam_result_versions, university_exam_script_keys |
| 20261110124249_asset_custody_handover.sql | asset_custody_events, asset_custody_handovers |
| 20261110124250_tertiary_programme_versions.sql | tertiary_programme_versions |
| 20261110124251_admission_offer_expiry.sql | admission_expiry_policy_versions |
| 20261110124252_counseling_policy_publish.sql | counseling_policy_drafts |
| 20261110124254_comm_message_reports.sql | comm_message_reports |
| 20261110124255_asset_ownership_transaction.sql | asset_ownership_requests, asset_ownership_transactions |
| 20261110124256_research_examiner_appointments.sql | examiner_appointments, examiner_rules |
| 20261110124258_recruitment_decisions.sql | recruitment_decisions |
| 20261110124259_library_fine_policy_appeals.sql | library_fine_appeals, library_fine_policy_versions |
| 20261110124300_conduct_appeal_restorations.sql | conduct_restorations |
| 20261110124301_placement_log_evidence_corrections.sql | placement_log_evidence |
| 20261110124302_recruitment_offer_deliveries.sql | recruitment_offer_deliveries |
| 20261110124303_counseling_support_plan.sql | counseling_safety_actions, counseling_support_actions, counseling_support_plans |
| 20261110124304_tertiary_catalogue_publications.sql | tertiary_catalogue_publications |
| 20261110124305_research_thesis_submissions.sql | research_thesis_submissions |
| 20261110124306_transcript_award_rules.sql | transcript_award_projections, transcript_award_rules |
| 20261110124307_recruitment_assessments.sql | recruitment_accommodations, recruitment_assessments |
| 20261110124309_comm_evidence_holds.sql | comm_evidence_holds, comm_evidence_snapshots |
| 20261110124310_admission_appeals.sql | admission_appeals |
| 20261110124311_tertiary_exam_conflict_declarations.sql | university_exam_conflict_declarations |
| 20261110124312_sync_conflicts_and_intent_scope.sql | sync_conflict_resolutions, sync_conflicts |
| 20261110124313_conduct_retention.sql | conduct_legal_holds, conduct_retention_runs |
| 20261110124314_academic_standing_appeals.sql | academic_standing_appeals |
| 20261110124315_tertiary_offering_publications.sql | tertiary_delivery_providers, tertiary_lecturer_assignments, tertiary_lecturer_qualifications, tertiary_offering_publications, tertiary_workload_rule_versions |
| 20261110124316_tertiary_exam_sitting_attendance.sql | university_exam_sitting_attendance |
| 20261110124317_research_correction_cycles.sql | research_correction_cycles |
| 20261110124318_recruitment_policy_publish.sql | recruitment_policy_intents |
| 20261110124321_admission_capacity_reservations.sql | admission_capacity_reservations, admission_capacity_versions |
| 20261110124322_tertiary_section_allocations.sql | tertiary_offering_sections, tertiary_section_allocations, tertiary_section_policies |
| 20261110124323_recruitment_application_versions.sql | recruitment_application_versions |
| 20261110124324_library_reservation_hold_policy.sql | library_reservation_policy_versions |
| 20261110124326_comm_outbox.sql | comm_outbox |
| 20261110124327_tertiary_browse_and_registration_drafts.sql | tertiary_browse_policies, tertiary_registration_drafts |
| 20261110124328_placement_supervision_disputes.sql | placement_log_dispute_resolutions, placement_log_disputes, placement_supervisor_assignments |
| 20261110124329_recruitment_checks_appeals.sql | recruitment_appeals, recruitment_check_intents, recruitment_checks |
| 20261110124330_admission_outbox.sql | admission_outbox |
| 20261110124332_research_defence_decisions.sql | decision_vocabularies, research_defence_records, research_examination_decisions |
| 20261110124334_lms_content_publication_capability.sql | lms_accommodation_partitions, lms_answer_key_partitions, lms_capability_profile, lms_content_policies, lms_external_resource_registry, lms_material_guardian_grants, lms_material_publication_versions, lms_moderation_partitions, lms_research_partitions |
| 20261110124335_stock_ledger.sql | stock_corrections, stock_counts, stock_movements, stock_reservations, stock_variances |
| 20261110124336_sync_repair_advisories.sql | sync_repair_advisories |
| 20261110124337_tertiary_prerequisite_decisions.sql | tertiary_achievement_evidence, tertiary_prerequisite_decisions, tertiary_prerequisite_waivers |
| 20261110124338_lms_assignment_model.sql | lms_assignment_attempts, lms_assignment_policy_versions, lms_assignment_transitions, lms_attempt_versions, lms_lateness_consequences, lms_lateness_facts, lms_submission_receipts |
| 20261110124339_comm_message_suppressions.sql | comm_message_suppressions |
| 20261110124340_tertiary_waitlist.sql | tertiary_waitlist_offers, tertiary_waitlist_policies, tertiary_waitlist_positions |
| 20261110124341_admission_leads.sql | admission_lead_conversions, admission_lead_followups, admission_lead_policies, admission_leads |
| 20261110124342_library_intent_conflicts.sql | library_intent_conflicts |
| 20261110124343_placement_assessment_schemas.sql | placement_assessment_schema_components, placement_assessment_schemas |
| 20261110124344_asset_policy_versions.sql | asset_class_approval_declarations, asset_class_policy_versions |
| 20261110124345_comm_preferences.sql | comm_preferences |
| 20261110124346_tertiary_registration_policies.sql | tertiary_registration_policies |
| 20261110124347_placement_assessment_components.sql | placement_assessment_components |
| 20261110124348_tertiary_admission_progression.sql | tertiary_admission_cases, tertiary_admission_decisions, tertiary_admission_identifiers, tertiary_admission_sequences, tertiary_admission_waitlist_offers, tertiary_admission_waitlist_positions, tertiary_alumni_invitations, tertiary_award_classifications, tertiary_awards, tertiary_ceremonies, tertiary_ceremony_attendance, tertiary_ceremony_registration_events, tertiary_ceremony_registrations, tertiary_certificate_events, tertiary_certificates, tertiary_clearances, tertiary_deferral_decisions, tertiary_deferral_reasons, tertiary_enrolments, tertiary_equivalency_decisions, tertiary_offer_responses, tertiary_policy_versions, tertiary_programme_offerings, tertiary_progression_decisions |
| 20261110124349_comm_moderation_steps.sql | comm_moderation_steps |
| 20261110124350_research_review_receipts.sql | research_review_receipts |
| 20261110124351_research_family_activations.sql | research_family_activations |
| 20261110124352_research_capstone_rules.sql | capstone_rules |
| 20261110124353_timetable_versions_tables.sql | timetable_clash_exceptions, timetable_deliveries, timetable_policy_versions, timetable_publication_pointer, timetable_reservations, timetable_version_slots, timetable_versions, timetable_withdrawals |
| 20261110124355_lms_assignment_journey.sql | assignment_audience_members, assignment_deliveries, assignment_extensions, assignment_lateness_facts, assignment_publications, assignment_result_reads, assignment_results, assignment_versions |
| 20261110124356_workflow_outcome_admissions.sql | workflow_outcome_admissions |
| 20261110124357_68_lms_forum_lifecycle.sql | lms_forum_transitions |
| 20261110124359_71_lms_quiz_model.sql | lms_answer_entries, lms_attempt_receipts, lms_attempt_transitions, lms_question_explanations, lms_question_keys, lms_questions, lms_quiz_attempts, lms_quiz_audit_events, lms_quiz_policy_versions, lms_quiz_versions, lms_quizzes |
| 20261110124400_placement_outcomes.sql | placement_outcomes |
| 20261110124401_54_file_lifecycle_issued_documents.sql | issued_documents |
| 20261110124403_68_lms_forum_topics_replies.sql | lms_contribution_transitions, lms_replies, lms_reply_versions, lms_safeguarding_evidence_refs, lms_topic_counters, lms_topic_versions, lms_topic_view_marks, lms_topics |
| 20261110124404_74_provider_data_exchange.sql | diagnostics_profiles, exchange_connections, exchange_receipts, exchange_schema_versions, exchange_submissions, export_snapshots, external_recipients, identifier_mappings |
| 20261110124405_91_tvet_competency_versions.sql | competency_accommodations, competency_assessor_qualifications, competency_attempts, competency_award_decisions, competency_component_outcomes, competency_outcome_invalidations, competency_rule_versions, competency_unit_versions, programme_unit_references |
| 20261110124406_86_tertiary_attendance_decisions.sql | academic_exceptions, attendance_decision_appeal_outcomes, attendance_decision_appeals, attendance_eligibility_decisions, attendance_excuse_decisions, attendance_excuse_evidence, attendance_excuses, attendance_late_policies, attendance_notice_deliveries, attendance_notices, boundary_case_records, capture_method_activation_evidence, engagement_indicators, feature_phone_checkins, tertiary_attendance_capability_grants, tertiary_attendance_policy_rules |
| 20261110124407_19_finance_waivers_disputes.sql | finance_payment_dispute_events, finance_payment_disputes, finance_waivers |
| 20261110124408_78_security_audit_evidence.sql | audit_chain_checkpoints, audit_chain_heads, audit_disclosure_receipts, audit_exceptional_grants, audit_export_snapshots, audit_tombstones, audit_verification_runs |
| 20261110124409_42_session_elevations.sql | session_elevations |
| 20261110124410_library_fine_obligations.sql | library_fine_obligations |
| 20261110124411_31_academic_version_intents.sql | academic_resource_versions |
| 20261110124412_95_job_leases_and_schedules.sql | job_gate_decisions, job_retention_policies, job_schedule_policies, job_schedule_runs |
| 20261110124413_01_academic_publication.sql | academic_publication_intents, academic_publication_policies, grade_appeals, grade_conflicts, grade_current_projections, grade_publications, grade_reviews, grade_versions |
| 20261110124414_08_cohort_profiles.sql | cohort_members, control_plane_audit_facts, locale_admissions, manifest_transitions, operational_signal_drops, operational_signal_events, performance_budgets, profile_cells, release_manifests, signal_inventories |
| 20261110124415_55_api_provider_observability.sql | abuse_budget_counters, operation_evidence_links, provider_callback_accounts, provider_callback_receipts, provider_callback_reconciliations, provider_operation_contracts |
| 20261110124416_27_surface_offline_boundary.sql | surface_offline_boundary |
| 20261110124417_37_tenant_isolation.sql | audit_search_snapshots, report_projection_versions, support_elevations |
| 20261110124418_75_provider_money_messages_identity.sql | mandates, operation_effect_transitions, operation_effects, operation_intents, payment_methods_tokens, payouts, provider_operation_decisions |
| 20261110124420_47_alumni_jobs_community.sql | alumni_community_link_reports, alumni_community_links, alumni_cost_owner_approvals, alumni_job_destination_validations, alumni_job_handoffs, alumni_job_moderation_decisions, alumni_job_postings, alumni_job_reports, alumni_newsletter_dispatches, alumni_newsletter_items, alumni_newsletters, alumni_purpose_consents, alumni_quiet_hours_policies |
| 20261110124421_21_identity_relationships_invitations.sql | identity_invitations, learner_relationship_outbox, learner_relationship_versions, learner_relationships |
| 20261110124422_70_lms_quiz_journey.sql | lms_attempt_authorizations, lms_attempt_extensions, lms_attempt_reconciliations, lms_attempt_timing, lms_quiz_cohort_members, lms_quiz_publications |
| 20261110124423_41_support_handoffs.sql | support_handoff_events, support_handoffs |
| 20261110124424_58_asset_stock_journeys.sql | asset_assignment_transitions, asset_class_activation_inputs, asset_disposal_approvals, asset_disposal_corrections, asset_disposal_evidence, asset_disposals, asset_handover_acks, asset_handovers, asset_receipt_lines, asset_receipts, asset_reservations, asset_scan_intents, asset_scan_results, maintenance_acceptances, maintenance_faults, maintenance_out_of_service, maintenance_work_orders, purchase_commitments, stock_advisories |
| 20261110124425_52_cohort_export_lifecycle.sql | export_artifacts, export_disclosure_receipts, export_jobs, export_recipients, export_retrievals, export_snapshot_members |
| 20261110124426_30_principal_capabilities_grants.sql | access_custom_roles, access_duty_conflicts, access_exit_fences, access_exit_work_items, access_grant_deliveries, access_grant_events, access_grants |
| 20261110124427_17_employment_relationships.sql | hr_employment_versions, hr_employments, hr_exit_transitions, hr_linkages, hr_partition_bank_tax, hr_partition_compensation, hr_partition_conduct, hr_partition_contact, hr_partition_health, hr_partition_identity, hr_partition_performance, hr_partition_qualifications, hr_partition_safeguarding, hr_staff_assignments |
| 20261110124428_67_lms_discussion_unlocking.sql | lms_completion_evidence, lms_discussion_corrections, lms_discussion_holds, lms_discussion_policy_versions, lms_discussion_retention_plan_items, lms_discussion_retention_plans, lms_discussion_transitions, lms_prerequisite_graph_versions, lms_retention_outcomes, lms_safeguarding_evidence, lms_unlock_overrides |
| 20261110124429_80_security_keys_supply_chain.sql | client_claims, encryption_key_versions, key_rotation_requests, release_evidence, secret_inventory, security_exceptions |
| 20261110124430_69_lms_offline_experience.sql | lms_channel_authorizations, lms_measurement_evidence, lms_media_representations, lms_offline_authorizations, lms_offline_leases, lms_offline_quiz_proofs, lms_transfer_limits |
| 20261110124431_96_learner_batches_invitation_revocations.sql | invitation_revocations, learner_batch_item_supersessions, learner_batch_items, learner_batches |
| 20261110124432_39_release_control_plane.sql | release_admission_receipts, release_control_state, release_operation_catalogue, release_profile_manifests, release_tcb_components |
| 20261110124433_76_provider_webhook_delivery.sql | provider_sandbox_case_records, webhook_deliveries, webhook_event_types, webhook_mutation_intents, webhook_outbox, webhook_retention_policies, webhook_signing_keys, webhook_subscriptions, webhook_verification_challenges |
| 20261110124434_05_auth_ceremonies.sql | applications_intake, auth_abuse_budgets, auth_ceremonies, auth_ceremony_effects, auth_ceremony_events, identity_links, identity_repair_cases |
| 20261110124435_46_alumni_event_model.sql | alumni_event_accommodation_bases, alumni_event_accommodations, alumni_event_attendance_decisions, alumni_event_check_ins, alumni_event_guests, alumni_event_locations, alumni_event_registration_policies, alumni_event_reservation_transitions, alumni_event_reservations, alumni_event_versions |
| 20261110124436_93_saas_lifecycle_contracts.sql | collection_intents, subscription_cancellations, subscription_policies, subscription_reactivations, subscription_terms, subscription_transitions |
| 20261110124437_33_security_operations.sql | facility_work_order_events, facility_work_order_safety_decisions, facility_work_order_types, facility_work_orders, security_entry_procedures, security_incident_actors, security_incident_evidence_versions, security_retention_policies, security_round_assignments, security_round_observations, security_visitor_entries, security_visitor_entry_events |
| 20261110124438_73_provider_custody.sql | integration_oauth_starts, integration_provider_decisions |
| 20261110124439_18_finance_adjustments_ledger.sql | aid_appeal_decisions, aid_appeals, aid_applications, aid_credits, aid_decisions, aid_policies, finance_approval_policies, finance_approval_policy_approvals, finance_collection_policies, finance_exports, finance_plan_agreements, finance_plan_events, ledger_correction_decisions, ledger_corrections, ledger_settlements |
| 20261110124440_40_ux_evidence_records.sql | ux_evidence_records |
| 20261110124441_43_work_and_leave.sql | capture_capabilities, employment_relationships, employment_term_notices, employment_term_versions, leave_balance_ledger, leave_decisions, leave_evidence, leave_policy_versions, leave_requests, manual_emergency_leave_records, payroll_time_inputs, performance_assessment_appeals, performance_assessment_responses, performance_assessment_versions, performance_assessments, performance_criteria_versions, scheduled_shifts, time_observations, timesheet_entries, timesheet_versions, timesheets, work_schedule_versions |
| 20261110124443_81_privacy_incident_register.sql | privacy_incident_access_grants, privacy_incident_events, privacy_incident_scopes, privacy_incidents |
| 20261110124444_49_alumni_outcomes_international.sql | alumni_chapters, alumni_geography_projection, alumni_journey_evidence, alumni_metric_definitions, alumni_metric_values, alumni_outcome_cohorts, alumni_regulator_correction_receipts, alumni_regulator_submissions, alumni_report_reads, alumni_wire_attempts, alumni_wire_prerequisites |
| 20261110124445_48_alumni_onboarding_events_contribution.sql | alumni_eligibility, alumni_event_feedback_grants, alumni_event_feedback_responses, alumni_event_invitations, alumni_event_media_versions, alumni_event_ops_attendance_decisions, alumni_event_ops_check_ins, alumni_event_publications, alumni_event_thanks, alumni_event_thanks_dispatches, alumni_fund_allocations, alumni_identity_bindings, alumni_invitations, alumni_service_acceptances, alumni_service_completion_evidence, alumni_service_schedules, restricted_funds |
| 20261110124446_45_alumni_directory_mentorship.sql | alumni_directory_disclosure_policies, alumni_directory_query_budgets, alumni_story_claim_verifications, alumni_story_publications, alumni_story_subject_authorities, alumni_success_stories, mentor_offers, mentorship_check_ins, mentorship_complaints, mentorship_event_inventories, mentorship_measures, mentorship_proposals, mentorship_relationship_exits, mentorship_relationships, mentorship_requests, mentorship_reviews |
| 20261110124447_25_native_offline_intent_receipts.sql | native_offline_intent_receipts |
| 20261110124448_83_privacy_rights_cases.sql | correction_links, processing_restrictions, rights_cases, rights_receipts, rights_work_items |
| 20261110124449_34_session_custody_control_plane.sql | custody_evidence_receipts, security_profile_versions |
| 20261110124450_79_security_content_control_plane.sql | redirect_allowlist, response_policy_evidence, sanitizer_policies |
| 20261110124451_24_locale_policy.sql | academic_level_structures, academic_levels, academic_subject_versions, institution_schema_variants, jurisdiction_profiles, locale_policy_effect_intents, privacy_correction_facts, privacy_erasure_plans, privacy_erasure_work_items, privacy_legal_holds, privacy_rights_case_requests, privacy_rights_cases |
| 20261110124452_36_tenancy_lifecycle.sql | commercial_offers, quota_reservations, school_name_versions, tenant_restriction_events, tenant_restrictions, tenant_subscription_terms, tenant_trials |
| 20261110124454_tertiary_late_transition_override.sql | tertiary_late_transition_permissions, tertiary_late_transition_policies |
| 20261110124455_sync_authorization_leases.sql | sync_authorization_leases |
| 20261110124457_63_support_cue_reviews.sql | support_cue_reviews |
| 20261110124458_asset_custody_handover_outcomes.sql | asset_custody_handover_outcomes |
| 20261110124459_28_offline_recovery_profile_admission.sql | release_profile_operation_admission |
| 20261110124500_16_employment_decisions.sql | employment_decisions, employment_response_waivers, employment_responses |
| 20261110124505_learner_membership_transitions.sql | handover_packets, learner_memberships, progression_batch_items, progression_batches, progression_decision_corrections, progression_decisions, progression_policy_versions, progression_reentries, transfer_in_records, transfer_sagas, transfer_stages |
| 20261110124506_01_custody_provider_attempts.sql | custody_capability_effect_halts, custody_provider_attempts |
| 20261110124507_16_employment_safeguarding_reports.sql | employment_safeguarding_escalations, employment_safeguarding_reports |
| 20261110124508_92_tvet_placement_results_cases_sync.sql | placement_case_routes, placement_cases, placement_log_sync_records, placement_result_appeals, placement_result_versions |
| 20261110124509_83_consent_scope_and_rights_export.sql | consent_scope_grants, rights_access_exports, rights_export_capabilities |
| 20261110124511_16_employment_transfers.sql | employment_transfers |
| 20261110124512_47_alumni_dispatch_scope_leases.sql | alumni_dispatch_scope_leases |
| 20261110124513_50_alumni_profile_consent.sql | alumni_award_links, alumni_contact_points, alumni_directory_states, alumni_external_profiles, alumni_field_visibility_grants, alumni_free_text, alumni_grant_withdrawal_events, alumni_purpose_grants |
| 20261110124514_11_country_profiles.sql | country_profile_catalogue_events, country_profile_versions, tenant_country_profile_selections, tenant_label_sets |
| 20261110124515_72_lms_video_provider.sql | lms_join_grants, lms_lessons, lms_participation_evidence, lms_provider_sessions, lms_recording_authorizations, lms_recordings, lms_video_callback_holds, lms_video_provider_profiles |
| 20261110124516_09_comm_moderation_emergency_dispatch.sql | comm_emergency_incidents, comm_emergency_steps, comm_moderation_remedies, comm_moderation_restrictions, comm_provider_status_events, comm_quiet_hours_policies |
| 20261110124517_36_tenancy_lifecycle_controls.sql | authority_generations, entitlement_operation_maps, entitlement_suspension_events, entitlement_suspensions, lifecycle_indeterminate_effects, school_moves, staff_school_assignments, staff_school_transfers, tenant_cancellation_events, tenant_cancellation_policies, tenant_cancellations, tenant_claim_events, tenant_deletion_plan_items, tenant_deletion_plan_runs, tenant_deletion_plans, tenant_deletion_tombstones, tenant_domain_claims, tenant_slug_claims |
| 20261110124518_01_admission_offer_responses_withdrawals.sql | admission_offer_responses, admission_withdrawals |
| 20261110124520_20_ict_support.sql | ict_admin_intents, ict_device_backfill_quarantine, ict_device_custody_events, ict_devices, ict_integration_changes, ict_service_records, ict_support_ticket_backfill_quarantine, ict_support_ticket_intents, ict_support_tickets |
| 20261110124521_31_record_boundary_records.sql | attendance_exports, finance_writeoff_approvals, finance_writeoffs, internal_transfers, message_audience_snapshots, message_recipient_operations, report_card_issue_deliveries, report_card_issues, statement_receipt_deliveries, statement_receipts |
| 20261110124522_42_web_ceremonies.sql | bff_ceremony_attempts, bff_ceremony_failures, bff_ceremony_links, mfa_factor_bindings |
| 20261110124523_19_finance_collection_fees_ledger_provider.sql | collection_settlements, finance_due_policies, finance_fee_items, finance_obligation_batch_items, finance_obligation_batches, ledger_adjustments, ledger_allocations, provider_evidence, provider_intents, provider_settlements |
| 20261110124524_06_boarding_reconciliation_resolutions.sql | boarding_reconciliation_resolutions |
| 20261110124526_62_institution_model_records.sql | academic_office_appointments, accreditor_vocabulary_versions, certification_rule_versions, communication_audience_snapshots, communication_compositions, curriculum_rule_versions, department_versions, faculty_versions, institution_policy_versions, institution_taxonomy_versions, merchant_bindings, registration_checklist_items, registration_evidence_bindings, registration_preparation_cases, regulator_authority_versions, staff_leaf_assignments |
| 20261110124528_36_school_create_archive.sql | school_archives, school_creations |
| 20261110124529_29_payroll_core.sql | payroll_approval_invalidations, payroll_approvals, payroll_calculations, payroll_cohort_inputs, payroll_cohort_members, payroll_correction_approvals, payroll_corrections, payroll_exports, payroll_instruction_facts, payroll_instructions, payroll_lines, payroll_payee_accounts, payroll_payslips, payroll_reconciliations, payroll_returns, payroll_rule_sets, payroll_run_grants, payroll_runs, payroll_settlements |
| 20261110124530_transition_records.sql | transition_records |
| 20261110124536_34_session_custody_audit_events.sql | session_custody_audit_events |
| 20261110124537_59_asset_acquisitions_condition_events.sql | asset_acquisitions, asset_condition_events |
| 20261110124539_78_audit_integrity_lease_platform_receipts.sql | audit_integrity_leases |
| 20261110124540_02_assessment_definition_version_actors.sql | assessment_definition_version_actors |
| 20261110124541_33_visitor_logs_minimisation_quarantine.sql | visitor_log_identity_quarantine |
| 20261110124542_01_tertiary_registration_outcomes_waitlist_response.sql | tertiary_registration_course_outcomes, tertiary_registration_fee_obligations |
| 20261110124547_44_alumni_contribution_transitions.sql | alumni_contribution_transitions |
| 20261110124549_60_conduct_outcome_obligations.sql | conduct_outcome_obligations |
| 20261110124550_16_employment_case_roles_completion_remedies.sql | employment_case_roles, employment_investigation_completions, employment_restoration_remedies |
| 20261110124551_09_comm_moderation_enforcement_evidence_expiry.sql | comm_evidence_hold_expiries |
| 20261110124552_02_admission_decision_score_and_notice_delivery.sql | admission_notice_delivery_attempts |
| 20261110124554_21_identity_round2_backfill_contact_changes.sql | identity_contact_change_code_issues, identity_contact_changes |
| 20261110124555_02_tertiary_registration_accommodations.sql | tertiary_registration_accommodations |
| 20261110124556_60_conduct_measure_reviews.sql | conduct_measure_reviews |
| 20261110124557_75_provider_operation_reservations.sql | provider_operation_reservations |
| 20261110124601_21_identity_principal_status_context_records.sql | identity_account_status_events, identity_authority_transitions, identity_context_selections, identity_principals, identity_provider_bindings |
| 20261110124602_59_accounting_policy_versions.sql | accounting_policy_versions |
| 20261110124603_03_admission_evidence_items.sql | admission_evidence_items, admission_evidence_verifications |
| 20261110124604_05_mfa_session_elevation.sql | auth_mfa_elevations |
| 20261119210000_bff_mfa_session_binding.sql | auth_mfa_code_receipts |
| 20261120120000_library_fine_obligation_corrections.sql | library_fine_obligation_corrections |

### The 264 pre-existing migrations pinned at 68076acae8 (all byte-identical at HEAD, same names)

- 20260117000000_baseline.sql
- 20260117000001_bridge_clean_replay_history_divergence.sql
- 20260117000004_consolidated_policies.sql
- 20260117000005_lint_fixes.sql
- 20260117000006_optimized_policies.sql
- 20260117000007_add_fk_indexes.sql
- 20260117000008_comprehensive_rls.sql
- 20260118000001_fix_signup_rls.sql
- 20260118000002_fix_country_presets_rls.sql
- 20260118000003_seed_country_presets.sql
- 20260119000001_add_signup_rpc_functions.sql
- 20260119000002_fix_signup_rpc_auth.sql
- 20260119000003_fix_signup_rpc_v2.sql
- 20260119000004_fix_signup_rpc_v3.sql
- 20260119000005_fix_signup_rpc_v4.sql
- 20260119000006_fix_get_user_tenant_id.sql
- 20260119000007_grant_auth_permissions.sql
- 20260119000008_fix_user_roles_insert.sql
- 20260119000009_fix_rls_policy_overlap.sql
- 20260119000010_fix_rpc_ambiguous_column.sql
- 20260119000011_drop_duplicate_policies.sql
- 20260120000001_manual_rpc_fix.sql
- 20260207000001_fix_tenant_subscription_rls.sql
- 20260207000002_assign_tenant_to_test_user.sql
- 20260207000003_assign_role_to_test_user.sql
- 20260207000004_grant_service_role_access.sql
- 20260207000005_grant_user_roles_access.sql
- 20260207000006_fix_get_user_tenant_id.sql
- 20260207000007_create_feature_flags_and_fix_platform_rls.sql
- 20260207000008_fix_rls_circular_dependency.sql
- 20260207000009_fix_platform_admin_rls_with_check.sql
- 20260207000010_seed_test_users_with_roles.sql
- 20260208000001_add_plan_instances_rls.sql
- 20260208001000_seed_all_test_users.sql
- 20260216000001_add_updated_at_triggers_and_indexes.sql
- 20260228064803_fix_db_linter_warnings.sql
- 20260228064804_fix_remaining_db_linter_warnings.sql
- 20260321000001_enable_rls_on_remaining_tables.sql
- 20260321000002_add_tenant_id_to_fk_tables.sql
- 20260323000001_messaging_tables.sql
- 20260323100001_fix_verification_codes_rls.sql
- 20260324000001_fix_nullable_tenant_ids.sql
- 20260324000002_fix_signup_rpc_auth_check.sql
- 20260324000003_fix_verification_codes_rls.sql
- 20260324000004_add_missing_updated_at.sql
- 20260324000005_create_webhook_logs.sql
- 20260324000006_optimize_conversation_rls.sql
- 20260402000001_add_tenant_feature_overrides.sql
- 20260403000001_add_missing_updated_at.sql
- 20260404000001_add_financial_soft_deletes.sql
- 20260404000002_close_rls_gaps.sql
- 20260404000003_add_missing_tenant_id_indexes.sql
- 20260404000004_add_notifications_deleted_at.sql
- 20260405000001_seed_all_african_country_presets.sql
- 20260405000002_add_impersonation_expires_at.sql
- 20260419200000_enable_rls_on_182_remaining_tables.sql
- 20260420120000_add_tenant_iso_policies_to_178_tables.sql
- 20260420140000_grant_postgrest_access.sql
- 20260504000001_rename_user_roles_school_id_to_organization_id.sql
- 20260504170000_add_organization_id_columns_for_expand_contract.sql
- 20260504180000_enable_rls_on_user_2fa_and_invitations_v2.sql
- 20260504190000_advisor_cleanup_search_path_dup_index_prisma_migrations.sql
- 20260504200000_revoke_postgrest_access_to_rls_helpers.sql
- 20260504210000_consolidate_redundant_per_command_policies.sql
- 20260504220000_tighten_conversation_rls.sql
- 20260504230000_consolidate_dual_named_tenant_policies.sql
- 20260504240000_drop_duplicate_indexes_v2.sql
- 20260504250000_wrap_auth_calls_in_rls_policies.sql
- 20260504260000_drop_verification_codes_all_policy.sql
- 20260504270000_scope_service_role_policies_to_role.sql
- 20260504280000_split_for_all_write_policies.sql
- 20260504290000_tighten_contract_overrides_and_tenant_feature_overrides.sql
- 20260504300000_use_auth_email_in_verification_codes_policies.sql
- 20260528000001_drop_legacy_school_id.sql
- 20260529000000_job_queue.sql
- 20260529010000_cache_rate_limit.sql
- 20260529020000_notifications_realtime.sql
- 20260529030000_fix_signup_rpc_user_roles_school_id.sql
- 20260529040000_fix_group_signup_rpc_user_roles_school_id.sql
- 20260529194000_harden_signup_rpc_revoke_public_execute.sql
- 20260529194500_harden_login_attempts_insert_policy.sql
- 20260529195000_mfa_backup_codes.sql
- 20260529195500_user_consents.sql
- 20260604130000_rls_helpers_stable.sql
- 20260604150000_normalize_invoice_status.sql
- 20260604160000_drop_redundant_invoice_status_check.sql
- 20260604161000_fix_policy_templates_rls_tenant_bypass.sql
- 20260604170000_rls_org_scope_and_notification_reads.sql
- 20260604180000_rls_role_gate_sensitive_tables.sql
- 20260604200000_clinic_visits_add_status.sql
- 20260604210000_counseling_sessions_counselor_nullable.sql
- 20260604220000_create_welfare_records.sql
- 20260605120000_create_communication_role_permissions.sql
- 20260607191553_user_roles_add_department_title.sql
- 20260607193000_inventory_items.sql
- 20260607193100_inventory_items_align_portal_contract.sql
- 20260608120100_security_ops.sql
- 20260610184814_audit_indexes_clinic_soft_delete.sql
- 20260610190000_wave_d_content.sql
- 20260610190100_wave_d_billing.sql
- 20260610190200_wave_d_university.sql
- 20260610190300_wave_d_workflows.sql
- 20260610190400_wave_d_misc.sql
- 20260611043456_file_records.sql
- 20260611043622_tenant_admin_settings.sql
- 20260611120000_credit_invoice_amount_paid_rpc.sql
- 20260611220000_advisor_rls_hardening.sql
- 20260612000000_webhook_logs_event_id_unique.sql
- 20260612010000_catering_dashboard.sql
- 20260612020000_stores_dashboard.sql
- 20260612030000_warden_dashboard.sql
- 20260612120000_behavior_incidents_soft_delete.sql
- 20260613120000_fix_credit_invoice_status_vocab.sql
- 20260615000000_widen_student_medical_records_encrypted_columns.sql
- 20260620000000_attachment_logbooks_hours_worked.sql
- 20260620073500_user_invitations_v2_email_nullable.sql
- 20260620100000_create_gdpr_requests.sql
- 20260620120000_integration_settings_upsert_keys_and_email.sql
- 20260620130000_create_webauthn_tables.sql
- 20260701090000_create_user_security_preferences.sql
- 20260703161647_add_notification_resolution_to_behavior_incidents.sql
- 20260704234637_add_metadata_accepted_by_to_user_invitations.sql
- 20260707153438_uq_active_student_subject_enrollment.sql
- 20260709120000_create_usage_counters.sql
- 20260709130000_increment_usage_counter.sql
- 20260710120000_add_bank_account_sync_state.sql
- 20260710130000_create_email_otps.sql
- 20260711120000_add_assignment_submission_notes.sql
- 20260711130000_add_assignment_submission_letter_grade.sql
- 20260714090000_create_maintenance_tables.sql
- 20260714091000_create_transport_trips_fuel_logs.sql
- 20260714100000_create_curriculum_tables.sql
- 20260714130000_credit_invoice_terminal_status_guard.sql
- 20260714140000_add_client_message_id_to_conversation_messages.sql
- 20260717000000_enrollments_active_unique_index.sql
- 20260718000000_transport_active_assignment_unique_index.sql
- 20260718010000_subscription_payments_idempotency_unique_index.sql
- 20260718020000_tvet_unit_instructor_unique_index.sql
- 20260718030000_academic_years_one_current_unique_index.sql
- 20260718040000_library_reservations_active_unique_index.sql
- 20260718050000_university_exam_invigilators_unique_index.sql
- 20260718060000_club_memberships_unique_index.sql
- 20260719000000_student_course_enrollments_active_unique_index.sql
- 20260719010000_terms_one_current_unique_index.sql
- 20260719020000_event_attendees_unique_rsvp.sql
- 20260719030000_household_students_unique.sql
- 20260720000000_tenant_usage_snapshots_unique_day.sql
- 20260720010000_immunization_records_unique.sql
- 20260726140000_drop_duplicate_indexes_v3.sql
- 20260726150000_add_missing_fk_covering_indexes.sql
- 20260726160000_reconcile_client_message_id_index_and_type.sql
- 20260726170000_invoices_balance_default_and_backfill.sql
- 20260728080000_reconcile_tenant_admin_settings_migration_history.sql
- 20260728081000_add_missing_created_at_columns.sql
- 20260728082000_restore_grades_generated_percentage.sql
- 20260728083000_restrict_sensitive_platform_table_reads.sql
- 20260728084000_restore_school_id_until_contract_cutover.sql
- 20260731010000_reconcile_file_and_tenant_settings_contracts.sql
- 20260731090000_atomic_mobile_money_settlement.sql
- 20260731202700_widen_client_message_id_to_api_contract.sql
- 20260731202800_reconcile_kitchen_inventory_stock_threshold.sql
- 20260731203000_preserve_late_mobile_money_receipts.sql
- 20260731203100_finalize_clean_replay_history_bridge.sql
- 20260801010000_enforce_payment_and_tenant_security_contracts.sql
- 20260803081500_prevent_late_fee_overcredit.sql
- 20260814120000_atomic_stripe_financial_lifecycle.sql
- 20260814193500_one_pending_subscription_collection_per_invoice.sql
- 20260814220000_atomic_stripe_subscription_lifecycle.sql
- 20260814233500_enforce_assessment_grade_max_marks.sql
- 20260816120000_w006_race_proof_delete_guards.sql
- 20260816121000_w006_mess_bill_invariants.sql
- 20260817001000_w006_live_student_profile_uniqueness.sql
- 20260817010000_nullable_contract_override_staff_actor.sql
- 20260817011000_file_upload_path_claims.sql
- 20260817011500_close_department_postgrest_bypass.sql
- 20260817012000_enforce_lab_maintenance_tenant.sql
- 20260817012200_session_bound_reauth_proofs.sql
- 20260817012500_user_session_token_uniqueness.sql
- 20260817013000_schedule_principal_transfers.sql
- 20260817014000_durable_dunning_dispatches.sql
- 20260817015000_subscription_invoice_plan_identity.sql
- 20260817016000_version_mfa_factors.sql
- 20260817020000_w008_activity_session_attendance.sql
- 20260817021000_w008_hod_authority_and_scoping.sql
- 20260817022000_w008_lock_error_logs.sql
- 20260817023000_w008_one_open_hod_per_department.sql
- 20260817024000_w008_unique_open_principal_transfers.sql
- 20260817025000_w008_single_integration_setting.sql
- 20260817030000_w011_rubric_score_uniqueness.sql
- 20260817031000_w011_bed_allocation_invariants.sql
- 20260817032000_w011_medical_encryption_envelopes.sql
- 20260822010000_r122_org_scope_and_grade_release_claims.sql
- 20260822132000_enforce_postgrest_privilege_boundaries.sql
- 20260822140000_hostel_attendance_natural_key.sql
- 20260822143000_r122_exam_and_reminder_claim_uniqueness.sql
- 20260822150000_parental_consent_natural_key.sql
- 20260824010000_drop_unsafe_imported_staff_rpc.sql
- 20260824130000_reconcile_usage_counter_periods.sql
- 20260824170000_one_primary_bank_account_per_tenant.sql
- 20260824180000_unique_live_fee_structure_identity.sql
- 20260824190000_canonicalize_finance_currency_codes.sql
- 20260825100000_allow_receipt_verification_payment_statuses.sql
- 20260825110000_procurement_row_currency.sql
- 20260825131500_add_lms_assignment_type_term.sql
- 20260825143000_revoke_retired_test_platform_admin_grant.sql
- 20260826090000_finance_relation_coherence_materializations.sql
- 20260902090000_boarding_organization_ownership.sql
- 20260904120000_durable_realtime_event_feed.sql
- 20260904170000_canonical_passkey_ceremonies.sql
- 20260904180000_durable_bulk_import_jobs.sql
- 20260904210000_school_authorization_scope.sql
- 20260904220000_emergency_supabase_boundary_containment.sql
- 20260906020000_durable_bff_sessions.sql
- 20261018010000_restore_prisma_introspected_indexes.sql
- 20261018020000_assessment_soft_delete.sql
- 20261018040000_onboarding_state_explicit_deny_policy.sql
- 20261018040100_baseline_tables_explicit_deny_policies.sql
- 20261018040200_conversation_insert_policies_bind_caller_tenant.sql
- 20261019220000_conv_participants_insert_bind_conversation.sql
- 20261020000100_bpa_transport.sql
- 20261020000200_transport_assignment_intent_consent.sql
- 20261023000100_transport_evidence_history_and_guards.sql
- 20261026160900_conversation_insert_policies_authenticated_only.sql
- 20261106120000_risk_alerts_updated_at_replay_parity.sql
- 20261106130000_import_audit_outcome_unique.sql
- 20261106140000_transport_deny_direct_policies.sql
- 20261107120000_grade_revisions_append_only.sql
- 20261107120100_audit_logs_school_id.sql
- 20261107120200_payment_reversal_ledger.sql
- 20261107120300_fee_policy_versions.sql
- 20261107120310_fee_policy_versions_hardening.sql
- 20261107120320_fee_policy_versions_tenant_integrity.sql
- 20261107120330_fee_policy_versions_access_hardening.sql
- 20261107130000_payment_reversal_applied_requires_allocation.sql
- 20261108090000_payment_reversal_insert_and_note_guards.sql
- 20261108100000_payment_reversal_source_binding.sql
- 20261108120000_grade_revisions_truncate_guard.sql
- 20261108121000_expire_legacy_pending_invitation_tokens.sql
- 20261108122000_fee_policy_invoice_index_non_partial.sql
- 20261108130000_erase_all_legacy_invitation_credentials.sql
- 20261108150000_payment_reversal_source_binding_complete.sql
- 20261108150100_payment_reversal_payment_money_lock.sql
- 20261108170000_grade_withdrawal_ledger_guard.sql
- 20261108190000_grade_withdrawal_insert_guard.sql
- 20261108210000_payment_reversal_money_binding_row_lock.sql
- 20261108220000_staff_date_of_birth_nullable.sql
- 20261110081422_assessment_policy_definition_versions.sql
- 20261110083001_attendance_configured_sessions.sql
- 20261110085142_academic_effect_intents.sql
- 20261110090613_alumni_contribution_families.sql
- 20261110093954_assessments_max_marks_exact.sql
- 20261110095612_alumni_inkind_acceptance_versions.sql
- 20261110101828_alumni_finance_settlement_link_unique.sql
- 20261110105110_alumni_inkind_custody_completion.sql
- 20261110112903_alumni_finance_reference_columns.sql
- 20261110121000_academic_version_boundaries.sql
- 20261110122000_attendance_session_open_intent.sql
- 20261110122500_enrolment_create_boundaries.sql
- 20261110122600_enrolment_policy_intents.sql
- 20261110122700_enrolment_prerequisite_intents.sql
- 20261110123000_attendance_policy_intents.sql
- 20261110124000_attendance_corrections.sql
- 20261110124001_class_subject_effective_to.sql
- 20261110124002_attendance_enabled_status_guard.sql

## Part 7: independent verifier findings and CTO decisions (2026-11-27)

The verifier returned FIX_NEEDED after `decb22f4a4`. Each item was fixed in its own commit
on this branch, every output line below comes from this session, and the scratch
directory was outside the repository.

| Item | Commit | Fix |
| --- | --- | --- |
| 1 Restore notes (gate [17] at 846/848) | `2e75fdc73e` | `check-restore-note-dependencies.mjs --write` regenerates each revert-first list from the chain; `add-migration-review-declarations.mjs` writes the comment lines |
| 3a DDL in a function, procedure or DO body | `e441f0e5ae` | the body's statements are replayed as if they were top-level in the reviewed file; a dynamic body still triggers `DYNAMIC_DDL` |
| 3b Re-opening a sealed table | `e441f0e5ae` | `RLS_WEAKENED` when a table that existed before the file gains a client GRANT or a new/wider permissive client policy, unless the file has a `-- exposure change:` declaration |
| 2 Five guarded-history PostgreSQL specs ran in no gate | `11b34c551f` | `run-r124-finance-postgres-regression.sh` copies the whole-chain writer database (`createdb -T`) and runs the specs under `GUARDED_HISTORY_JEST_TEST_FLOOR`; `INV-TENANCY-030` cites them |
| 4 Guards proven through production services | `f321e142b4` | `history-guard-refusal.helper` maps a `<table>.history_guard` 23514 refusal to the service's declared 409 |
| 5a TRUNCATE | `083f869588` | `20261127020000_gate73_history_no_truncate_guards.sql`; `isAppendOnly` requires an enabled, raising BEFORE TRUNCATE trigger |
| 5b `native_offline_intent_receipts` | `083f869588` | reclassified as guarded history (`20261127020100_...`); STATE pin 18 -> 17 |

Part 4 services, in detail:

- `GradeAppealService.resolve` -> `GRADE.REVIEW.DUPLICATE`
- `GradePublicationService` publish and withdraw -> `GRADE.VERSION.INVALID_TRANSITION`
- `persistVerifiedCallback` and `ProviderCallbackReconciliationService.reconcile` -> `PROVIDER.CALLBACK.RECEIPT_STALE`

Floors:

- `GUARDED_HISTORY_JEST_TEST_FLOOR`: 155 -> 163 -> 239.
- FR-015 fixture floor: 18 -> 21.
- No floor was lowered. The findings ceiling stays 0 and `entries` stays `[]`.

### 5a scope

The CTO decision named the 12 append-only tables of `20261127010000`. When the checker's rule
was tightened, 44 more append-only history tables were found with the same hole:

- 42 reviewed tables;
- `audit_logs` and `attendance_session_marks`.

They were closed in the same single migration (56 statement triggers on one function). The
following command found no TRUNCATE of any of these tables in backend, supabase or scripts
code, so no fixture had to change:

    grep -rn "TRUNCATE" backend/src backend/test supabase scripts

One test fact: a plain `TRUNCATE` of a table referenced by a foreign key fails with SQLSTATE
0A000 before any trigger runs. The PostgreSQL proof therefore uses `TRUNCATE ... CASCADE`,
which is the form that would actually erase the rows.

### 5b answer from the specifications

These sentences say the committed result does not change:

- `features/feature-25-native-offline-journeys.md` FR-009: "MUST retain the same `intent_id`,
  server-issued `effect_id` set and reconciliation identity".
- Same file, BP-BLUEPRINT-0390-AC-001: "the idempotent replay returns the one existing result,
  not a duplicate-conflict error". Its failure table reads: "Same result, not a conflict
  error".
- `features/feature-57-api-sync.md`: "one effect; the second returns the same result".

The guard enforces:

- identity, digest and reconciliation id are immutable;
- `received -> committed | indeterminate | failed` and `indeterminate -> committed | failed`
  only;
- committed and failed receipts are final;
- `effect_ids` only grows;
- no DELETE (including a tenant cascade) and no TRUNCATE.

Today the backend only creates and reads these rows.

### Results

    node scripts/check-migration-review.mjs --selftest
    PASS: migration review selftest (every fixture yields exactly its named reasons; population is name and content)
    node scripts/check-migration-review.mjs
    PASS: migration review - 940 reviewed tables, 0 baselined findings, 43 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks
    scripts/migration-review-baseline.json: ceiling 0 entries []
    FR-007.migration-review.test.mjs: # tests 39 / # pass 39 / # fail 0
    FR-015.history-append-only.test.mjs: # tests 21 / # pass 21 / # fail 0
    bash scripts/run-migration-regression-gate.sh   (gate [17])
    PASS: guarded-history PostgreSQL proof (239/239 tests, floor 239)
    PASS: migration regressions (166 files, 900/900 portable/PGlite tests; real PostgreSQL separately floored)
    EXIT 0
    bash scripts/run-r124-finance-postgres-regression.sh --selftest
    PASS: PostgreSQL regression runner selftest (23 mutation cases)
    node scripts/check-migration-rls.mjs
    PASS: migration RLS lint — 1451 public tables in 683 migrations, 121 control-plane exemptions, 0 baselined violations
    node scripts/check-grant-before-rls.mjs
    PASS: 683 migrations replayed; 1458 public tables, 1917 policies, 0 tables end with an authenticated write privilege, 0 gated by tenant identity alone (0 baselined, ceiling pinned)
    node scripts/check-restore-note-dependencies.mjs --check
    PASS: restore-note dependencies - 286 notes, 0 problems
    run_proof scripts/shrink-only-ratchet.test.mjs: # tests 14 / # pass 14 / # fail 0
    Part C (merge-base a2921599ae..HEAD, modified existing migration files):
    NON_COMMENT_CHANGED_LINES=0
    tsc -p tsconfig.build.json --noEmit: TSC_EXIT=0

### Mutations

Each mutation was caught, and the file was restored and confirmed with `cmp`.

| Mutation | Result |
| --- | --- |
| Checker: body statements not replayed (3a); `widerExposure` emptied (3b) | selftest FAIL for each |
| Checker: TRUNCATE dropped from `isAppendOnly` | selftest FAIL; FR-015 `# pass 19 # fail 2` |
| Refusal mapping disabled (Part 4) | 3 failed, the raw 23514 errors surfaced |
| Database: committed-final check disabled, and `grade_reviews_no_truncate` dropped | 6 failed, 70 passed; both restored, then 76/76 |

### Open items / questions for the CTO

1. Pre-existing, not caused by this line: `scripts/check-spec-traceability.mjs` fails on two
   items, and it fails identically on `decb22f4a4`:
   - `INV-STORAGE-010` cites a Markdown file;
   - `scripts/gitleaks-database-uri-rule.test.mjs` is cited by no clause.

   Gate [41]'s graph and Python batteries were not run here.
2. Pre-existing: `scripts/r122-verification-wiring.test.mjs` test 16 fails with "166 !== 55",
   and it fails identically on `decb22f4a4`. `origin/dev` fixes it in `6df3ffee02`, which
   this branch (112 commits behind) does not contain.
3. Decision needed: 5a closes TRUNCATE on 56 tables rather than only the 12 named ones, because
   the tightened rule (which the decision required) flags the other 44.
4. Decision needed: 5b's guard also refuses a tenant or organization cascade DELETE of
   receipts, which matches feature 14's own history tables. A tenant purge path for these
   receipts would need a declared retention rule.
5. Load note: one gate [17] run failed with a Prisma "expired transaction" timeout (13221 ms
   against 10000 ms) at load average 111. The re-run at lower load passed. Nothing was
   changed between the two runs.

### Final verification after the dev merge (`39086ca60c`)

The independent verifier found two checks that pass on `origin/dev` and on this line
alone but failed on the merge. Both are fixed in one `fix(verify)` commit:

- `scripts/r122-verification-wiring.test.mjs` test 16 failed with `166 !== 163`. Dev pins
  163 migration suites; this line adds three. `MINIMUM_MIGRATION_FILES` was raised from
  163 to 166, and `restore_note_dependencies` and `scoped_access_path_indexes` are now
  pinned in `REQUIRED_MIGRATION_FILES`. Item 2 above is therefore closed.
- `scripts/check-migration-review.system-email.test.mjs` (a `run_proof` in
  `workflow-guard-tests.yml`) failed 2 of 5. It reviewed `system_email_audit` without the
  chain's later TRUNCATE guard (`20261127020000`). The test now reads that file, as the
  FR-007 suite does. That also keeps the immutability-removal case from passing
  vacuously.

A pre-existing `require-await` lint error in `grade-appeal.service.ts` was also removed,
with no change in behaviour.
