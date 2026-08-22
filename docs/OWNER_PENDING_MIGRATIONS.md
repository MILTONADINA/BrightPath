# Owner-Pending Migrations

Migrations listed here are committed but **not applied**; the repository owner runs
`supabase db push` after reviewing the target environment.

>  **Currently: 42 migrations are pending** (everything after the applied ledger
> head `20260726140338`). Derived from that confirmed live ledger head and the
> current repository migration queue, not asserted from migration filenames
> alone.
> The full list, with what each one does, is in
> [OWNER_ACTIONS.md](OWNER_ACTIONS.md).
>
> The line that used to sit here said "nothing is pending". That was written
> when the R103 pair was reverted and was never revisited; it stayed wrong for
> the subsequent migration queue. Do not trust a pending-count that is not
> measured.
>
> Still true: do **not** run `supabase db push` for R103 work — see below.

## DEPLOY BLOCKER: shipped routes require pending schema

The applied ledger still stops at `20260726140338`. Gate `[43]` now detects five
tables and thirty columns used by shipped backend code that are absent from
that applied contract. Fourteen columns have suppliers in the queued
migrations; the clause-wide `INV-VERIFY-013` sweep also found sixteen
`updated_at` dependencies with no supplying migration. In particular, `POST /user-roles`, `POST
/files/upload-url`, file confirmation, durable dunning, W008 activity/HOD
workflows, and W011 medical encryption are not deployable until the schema
queue lands. This is an `INV-CONTRACT-008` blocker; do not hide a missing-table
error behind a runtime fallback, especially in the step-up authentication guard.

The migrations supplying those live contracts, in timestamp order, are:

- `20260728084000_restore_school_id_until_contract_cutover.sql` — restores
  `profiles.school_id`, `user_invitations_v2.school_id`, and
  `departments.school_id` after the applied contract migration removed them.
- `20260731010000_reconcile_file_and_tenant_settings_contracts.sql` —
  idempotently guarantees the `file_records` contract required by upload
  intent creation.
- `20260817011000_file_upload_path_claims.sql` — creates
  `file_upload_intents`.
- `20260817012200_session_bound_reauth_proofs.sql` — creates
  `session_reauth_proofs`.
- `20260817013000_schedule_principal_transfers.sql` — adds
  `principal_transfer_requests.school_id`.
- `20260817014000_durable_dunning_dispatches.sql` — creates
  `dunning_dispatches`.
- `20260817015000_subscription_invoice_plan_identity.sql` — adds
  `subscription_invoices.plan_instance_id`.
- `20260817016000_version_mfa_factors.sql` — adds `user_mfa.version`.
- `20260817020000_w008_activity_session_attendance.sql` — adds
  `activity_sessions.status`, `cancellation_reason`,
  `attendance_present_count`, and `attendance_total_count`, and creates
  `activity_session_attendance`.
- `20260817021000_w008_hod_authority_and_scoping.sql` — adds
  `subjects.department_id`, `department_delegations.permission_key`, and
  `announcements.department_id`, and creates
  `announcement_department_recipients`.
- `20260817032000_w011_medical_encryption_envelopes.sql` — adds
  `student_medical_records.encryption_version` and the encrypted-field
  widenings. (`student_medical_records` is the actual Prisma/DDL model.)

This push does **not** resolve `check_quota_available` or
`get_tenant_entitlements_v2`: shipped backend code calls both RPCs, but no
migration in the repository defines either one. Their gate baseline entries
must remain until an owner-reviewed supplying migration is added and applied.

Nor does the current queue supply `updated_at` for these sixteen applied
tables, even though `schema.prisma` declares the field and shipped Prisma calls
either write it or use an implicit all-scalar projection:

- `batch_operations`, `communication_recipients`, `contract_overrides`,
  `currency_rates`, `email_whitelist`, `fee_reminder_logs`, `ip_whitelist`, and
  `organization_institutions`;
- `parent_verifications`, `resource_permissions`, `risk_alerts`,
  `rubric_criteria`, `rubric_levels`, `submission_rubric_scores`,
  `subscription_payments`, and `workflow_executions`.

Before these paths can ship, the owner must review and add a migration that
brings those physical columns into line with their canonical Prisma
`TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP` contract (or remove the desired
fields and every shipped dependency). Applying only the existing 42-file queue
will leave these sixteen P2022 blockers visible in gate `[43]`.

**Owner action:** after reviewing the target environment and the full pending
plan, run `supabase db push` so the current queue applies in timestamp order
through `20260817032000_w011_medical_encryption_envelopes.sql`; do **not**
cherry-pick only the contract suppliers above. Then confirm
`supabase_migrations.schema_migrations` contains every repository migration
after `20260726140338` through `20260817032000`. The current tree means all 42
intervening migrations must be present; the rejected/deleted
`20260814230000...` and `20260814230100...` R103 files must remain absent.

Only after that live-ledger confirmation:

1. Advance `APPLIED_THROUGH` in `scripts/vendor-applied-ddl.mjs` **and** the
   duplicate cutoff in
   `backend/src/academic/live-cascade-children.helper.spec.ts` to
   `20260817032000`.
2. Run `node scripts/vendor-applied-ddl.mjs`; the regenerated header should say
   `Files: 190`.
3. Run `node scripts/check-applied-schema-deps.mjs`. Only if it passes and
   reports only the expected `RESOLVED` entries, run
   `node scripts/check-applied-schema-deps.mjs --update`; inspect the baseline
   diff and require it to remove only resolved names while retaining both
   undefined RPCs and all sixteen still-unsupplied columns.

## Reverted: the R103 PostgREST/RLS lockdown

`20260814230000_restrict_authenticated_postgrest_access.sql` and
`20260814230100_scope_organization_admin_rls.sql` were committed (`629c23533`),
reviewed independently, found **unsafe** (14 findings, 5 critical), and reverted
before any apply. The in-progress follow-up edits are preserved in `fcb9cc311`
and in the revert's history.

Why they were rejected:

- **Apply-order outage.** The second migration deterministically aborts — its
  all-policy assertion trips on legacy zero-argument `is_org_admin()` policies
  (from `20260117000008`, copied by the dynamic loop in `20260119000009`) that it
  never replaces. The first file has already `COMMIT`ted by then, so a `db push`
  leaves production **partially revoked**, with no rollback path.
- **Six broken client paths.** `EXECUTE` was revoked on helpers that
  `authenticated` RLS policies still invoke, so evaluation raises `42501`:
  Realtime messaging (portal **and** Flutter), notification delivery, GDPR
  export, GDPR delete, and PDF report generation.
- **The hole stayed partly open.** Every public `SECURITY DEFINER` RPC remained
  executable by `authenticated`, and RLS was never asserted enabled on the
  re-granted tables.

## The underlying defect is STILL OPEN

`20260420140000_grant_postgrest_access.sql:43` grants `authenticated`
`SELECT, INSERT, UPDATE, DELETE` on **every** table in `public`, with
`ALTER DEFAULT PRIVILEGES` extending it to future tables. The RLS policies are
tenant predicates, not role gates, so a student or parent can bypass the NestJS
backend and write any table in their own tenant through PostgREST. Line 46
grants `anon` blanket `SELECT` on the same scope.

### Preconditions for any rewrite

1. One transaction for the whole cutover, or a read-only preflight migration that
   proves the later steps can succeed before anything mutates privileges.
2. RLS helpers relocated to a non-PostgREST-exposed schema **and every policy
   updated to call them there** — granting `EXECUTE` on a new copy is not enough
   while policies still reference the revoked `public.` originals.
3. `EXECUTE` revoked on public routines, with an audited signature allowlist.
4. Assertions written as **effective**-privilege checks (`has_table_privilege`),
   not `acl.grantee = 'authenticated'` scans, which miss privileges inherited via
   `PUBLIC` or role membership.
5. `ALTER DEFAULT PRIVILEGES ... FOR ROLE <actual object owner>` — the
   unqualified form only affects objects created by the role running the migration.
6. RLS asserted enabled (`pg_class.relrowsecurity`) on every re-granted relation.
7. Legacy `user_roles`/`org_users` backfill first, with an ambiguity report: the
   org-scoped helper rejects owners whose role rows never got an `organization_id`.
8. `to_regclass` preflight so a divergent database fails **before** any privilege
   change, not halfway through one.
9. The `anon` blanket SELECT closed as well — a prior round revoked it for only
   three tables, which is why this class survived (`instance-fixed-class-open`).

Every assertion must have a named pre-fix state that trips it. Three of the four
in the rejected pair could not fail at all.
