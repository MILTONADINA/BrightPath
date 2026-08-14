# Owner-Pending Migrations

These committed migrations require the repository owner to run `supabase db push` against the intended Supabase project after reviewing the target environment.

## ⛔ DO NOT APPLY — blocked pending rewrite

An independent adversarial review (R103, verdict `unsafe`, 14 findings / 5 critical)
found that the two migrations below **must not be applied**. They are staged for
revert and rewrite; they are listed here only so nobody applies them in the interim.

| Migration | Status | Why blocked |
| --- | --- | --- |
| `20260814230000_restrict_authenticated_postgrest_access.sql` | **BLOCKED** | Revokes `EXECUTE` on helpers that `authenticated` RLS policies still invoke, so evaluation raises `42501`. Confirmed to break Realtime messaging (portal + Flutter), notification delivery, GDPR export/delete, and PDF report generation. Also leaves every public `SECURITY DEFINER` RPC executable, so the bypass it targets stays partly open, and never enables RLS on the tables it re-grants. |
| `20260814230100_scope_organization_admin_rls.sql` | **BLOCKED** | **Deterministically aborts**: its all-policy assertion trips on legacy zero-argument `is_org_admin()` policies (created by `20260117000008` and copied by the dynamic loop in `20260119000009`) that this migration never replaces. Because the first file has already `COMMIT`ted by then, a `db push` leaves production **partially revoked — an outage** — with no rollback path. Its new org-scoped helper also rejects legacy owners whose `user_roles` rows never got an `organization_id`, and its organization INSERT policy is unsatisfiable for a not-yet-created organization. |

### Required before either is unblocked

1. One transaction for the whole cutover, or a read-only preflight migration that
   proves the second file can succeed before the first mutates anything.
2. RLS helpers relocated to a non-PostgREST-exposed schema **and every policy
   updated to call them there** — granting `EXECUTE` on a new copy is not enough
   while policies still reference the revoked `public.` originals.
3. `EXECUTE` revoked on public routines with an audited signature allowlist.
4. Assertions rewritten as **effective**-privilege checks
   (`has_table_privilege`), not `acl.grantee = 'authenticated'` scans, which miss
   privileges inherited via `PUBLIC` or role membership.
5. `ALTER DEFAULT PRIVILEGES ... FOR ROLE <actual object owner>` — the un-qualified
   form only affects objects created by the role running the migration.
6. RLS asserted enabled (`pg_class.relrowsecurity`) on every re-granted relation.
7. Legacy `user_roles`/`org_users` backfill completed first, with an ambiguity report.
8. `to_regclass` preflight so a divergent database fails **before** any privilege change.
9. The parallel `anon` blanket SELECT grant (`20260420140000:46`) closed too — a prior
   round revoked it for only three tables.
