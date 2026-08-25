# Owner-Pending Migrations

Migrations listed here are committed but **not applied**; the repository owner runs
`supabase db push` after reviewing the target environment.

> The pending count and terminal filename are intentionally **not hard-coded**:
> this queue changes whenever a reviewed migration lands. Derive both from the
> confirmed applied head with
> `node -e "const fs=require('fs');const h='20260726140338';const q=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')&&f.slice(0,14)>h).sort();console.log({count:q.length,first:q[0],last:q.at(-1)})"`.
> The full list, with what each one does, is in
> [OWNER_ACTIONS.md](OWNER_ACTIONS.md).
>
> The line that used to sit here said "nothing is pending". That was written
> when the R103 pair was reverted and was never revisited; it stayed wrong for
> the subsequent migration queue. Do not trust a pending-count that is not
> measured.
>
> The R103 replacement is now code-complete but remains unapplied. Do **not**
> run `supabase db push` until the live legacy-role ambiguity query below has
> returned zero rows (or every returned row has been deliberately resolved) and
> the five named Edge Functions have been deployed in the documented order.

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
fields and every shipped dependency). Applying only the existing repository queue
will leave these sixteen P2022 blockers visible in gate `[43]`.

**Owner action:** after reviewing the target environment and the full pending
plan, capture the complete pending filename list with the command above, then
run `supabase db push` so that exact queue applies in timestamp order; do **not**
cherry-pick only the contract suppliers above. Then confirm
`supabase_migrations.schema_migrations` contains every captured repository
migration after `20260726140338`, including the captured terminal filename. The rejected/deleted
`20260814230000...` and `20260814230100...` R103 files must remain absent.

Only after that live-ledger confirmation:

1. Advance `APPLIED_THROUGH` in `scripts/vendor-applied-ddl.mjs` **and** the
   duplicate cutoff in
   `backend/src/academic/live-cascade-children.helper.spec.ts` to
   the highest version confirmed in the live migration ledger.
2. Run `node scripts/vendor-applied-ddl.mjs`; inspect that the regenerated
   header's file count and terminal version match the captured queue.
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

## R103 replacement: code-closed, production-open until owner cutover

`20260420140000_grant_postgrest_access.sql:43` grants `authenticated`
`SELECT, INSERT, UPDATE, DELETE` on **every** table in `public`, with
`ALTER DEFAULT PRIVILEGES` extending it to future tables. The RLS policies are
tenant predicates, not role gates, so a student or parent can bypass the NestJS
backend and write any table in their own tenant through PostgREST. Line 46
grants `anon` blanket `SELECT` on the same scope.

The forward-only replacement is:

- `20260822010000_r122_org_scope_and_grade_release_claims.sql` — preflights and
  safely backfills unambiguous legacy organization-admin roles, installs
  target-correlated private helpers, replaces the affected organization
  policies, and makes the zero-argument `public.is_org_admin()` compatibility
  signature fail closed.
- `20260822132000_enforce_postgrest_privilege_boundaries.sql` — performs the
  effective ACL cutover in one transaction, revoking all historical direct,
  `PUBLIC`, inherited-role, sequence, routine, and unsafe default privileges
  before restoring the enumerated consent, Realtime, and anonymous-catalogue
  surface.

The earlier six-path outage is not papered over with business-table grants.
`gdpr-delete-data`, `gdpr-export-data`, `generate-pdf-report`,
`webauthn-register`, and `webauthn-verify` now authenticate with a caller-bound
client but perform their exact-user/capability-scoped database work with a
separate clean service-role client. Consent remains an authenticated,
owner-bound append; notifications and conversation messages retain read-only
Realtime access behind recipient/active-participant RLS.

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

### Replacement conformance matrix

| # | Required precondition | Replacement evidence |
|---|---|---|
| 1 | Atomic effective cutover | The boundary migration has one `BEGIN`/`COMMIT`; all ACL/default-ACL revokes, exact grants, policies, and postconditions are inside it. The earlier org migration only hardens/backfills and aborts before mutation on ambiguity. |
| 2 | Private helpers and live policy coverage | Policy helpers are in `app_private`; every re-granted authenticated policy calls `auth.uid()` or an `app_private` helper. Server Edge reads use a separate service client, so no report/GDPR/WebAuthn business-table browser grant is needed. |
| 3 | Public routine closure | `EXECUTE ON ALL ROUTINES IN SCHEMA public` is revoked from `anon`, `authenticated`, `PUBLIC`, and inherited browser groups. The audited public-RPC allowlist is empty and checked with `has_function_privilege`. |
| 4 | Effective assertions | Every public relation, sequence, and routine is checked with `has_table_privilege`, `has_any_column_privilege`, `has_sequence_privilege`, or `has_function_privilege`, including `PUBLIC` and inherited grants. |
| 5 | Actual-owner defaults | The migration enumerates actual public object/default-ACL owners and issues both schema and global `ALTER DEFAULT PRIVILEGES FOR ROLE ...` revokes, including inherited browser group roles. |
| 6 | RLS on every regrant | `to_regclass`/`pg_class.relrowsecurity` preflight precedes mutation; postconditions require the exact anon/auth policy gates for every restored relation. |
| 7 | Legacy org-role preservation | Zero-org privileged rows are backfilled only with exactly one tenant-valid organization; missing active membership is inserted. Unmapped, multi-org, inactive-conflict, or duplicate rows abort before helpers/policies change. |
| 8 | Divergent-schema preflight | Both migrations use `to_regclass` before their first policy/ACL mutation; the rollback test proves a missing object leaves the historical ACL and schema untouched. |
| 9 | Anonymous closure | All historical `anon`/`PUBLIC` table, sequence, routine, inherited, and default privileges are revoked. Only ten named public catalogues regain `SELECT`, each with an explicit anon-only RLS policy. |

### Required live ambiguity check

Run this read-only query before any push. A zero-row result means the migration
can backfill every legacy privileged role without guessing. Any returned row is
an owner decision: set `user_roles.organization_id` deliberately (and reconcile
the active `org_users` row or duplicate role) before retrying.

```sql
WITH legacy_roles AS (
  SELECT id, user_id, tenant_id, role
  FROM public.user_roles
  WHERE tenant_id IS NOT NULL
    AND organization_id IS NULL
    AND lower(role::text) IN (
      'admin', 'owner', 'principal', 'org_admin', 'school_admin'
    )
), candidate_organizations AS (
  SELECT legacy.id AS role_id, organization.id AS organization_id
  FROM legacy_roles legacy
  JOIN public.org_users membership
    ON membership.user_id = legacy.user_id
   AND membership.status = 'active'
  JOIN public.organizations organization
    ON organization.id = membership.organization_id
   AND organization.tenant_id = legacy.tenant_id
  UNION
  SELECT legacy.id, organization.id
  FROM legacy_roles legacy
  JOIN public.profiles profile ON profile.id = legacy.user_id
  JOIN public.organizations organization
    ON organization.id = profile.organization_id
   AND organization.tenant_id = legacy.tenant_id
), resolution AS (
  SELECT
    legacy.*,
    coalesce(
      array_agg(candidate.organization_id ORDER BY candidate.organization_id)
        FILTER (WHERE candidate.organization_id IS NOT NULL),
      ARRAY[]::uuid[]
    ) AS candidate_organization_ids
  FROM legacy_roles legacy
  LEFT JOIN candidate_organizations candidate ON candidate.role_id = legacy.id
  GROUP BY legacy.id, legacy.user_id, legacy.tenant_id, legacy.role
), diagnostics AS (
  SELECT
    resolution.*,
    EXISTS (
      SELECT 1
      FROM public.org_users membership
      WHERE membership.user_id = resolution.user_id
        AND membership.organization_id = ANY (
          resolution.candidate_organization_ids
        )
        AND membership.status IS DISTINCT FROM 'active'
    ) AS has_inactive_membership,
    EXISTS (
      SELECT 1
      FROM public.user_roles scoped
      WHERE scoped.id <> resolution.id
        AND scoped.user_id = resolution.user_id
        AND scoped.tenant_id = resolution.tenant_id
        AND scoped.organization_id = ANY (
          resolution.candidate_organization_ids
        )
        AND scoped.role = resolution.role
    ) AS has_duplicate_scoped_role
  FROM resolution
)
SELECT *
FROM diagnostics
WHERE cardinality(candidate_organization_ids) <> 1
   OR has_inactive_membership
   OR has_duplicate_scoped_role
ORDER BY tenant_id, user_id, id;
```

### Owner-only cutover order

1. Deploy the current `gdpr-delete-data`, `gdpr-export-data`,
   `generate-pdf-report`, `webauthn-register`, and `webauthn-verify` functions.
   Their clean service-role data clients work before and after the ACL cutover.
2. Run the ambiguity query above and resolve every returned row. This repository
   cannot infer live organization authority safely.
3. Review and apply the full pending migration queue in timestamp order; do not
   cherry-pick the R103 replacement or apply either SQL file manually.
4. Confirm both replacement versions in
   `supabase_migrations.schema_migrations`, then exercise consent creation,
   portal/Flutter message Realtime, notification Realtime, GDPR export/delete,
   PDF reports, and WebAuthn registration.

Until step 3 is complete, both R103 findings are **code-closed but live-open**.
If the query returns ambiguous rows, the organization finding remains an owner
data blocker; the migration intentionally refuses to guess. No migration or
function deployment was performed by the audit branch.
