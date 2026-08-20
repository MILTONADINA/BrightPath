# Owner-Pending Migrations

Migrations listed here are committed but **not applied**; the repository owner runs
`supabase db push` after reviewing the target environment.

>  **Currently: 43 migrations are pending** (everything after the applied ledger
> head `20260726140338`). Measured against
> `supabase_migrations.schema_migrations` in the live project, not asserted.
> The full list, with what each one does, is in
> [OWNER_ACTIONS.md](OWNER_ACTIONS.md).
>
> The line that used to sit here said "nothing is pending". That was written
> when the R103 pair was reverted and was never revisited; it stayed wrong for
> 43 subsequent migrations. Do not trust a pending-count that is not measured.
>
> Still true: do **not** run `supabase db push` for R103 work — see below.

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
