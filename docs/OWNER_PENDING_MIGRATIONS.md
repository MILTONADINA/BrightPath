# Owner-Pending Migrations

These committed migrations require the repository owner to run `supabase db push` against the intended Supabase project after reviewing the target environment.

| Migration | Owner action | Risk note |
| --- | --- | --- |
| `20260814230000_restrict_authenticated_postgrest_access.sql` | Run `supabase db push` and smoke-test signup, consent, GDPR, passkeys, and Realtime. | High: removes blanket authenticated PostgREST privileges; an omitted explicit exception would surface as `42501` on that client path. |
| `20260814230100_scope_organization_admin_rls.sql` | Run `supabase db push` and verify org-admin writes in an organization the caller actually administers. | High: fails cross-organization admin writes closed and may expose legacy role rows whose `organization_id` was never populated. |
