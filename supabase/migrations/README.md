# Supabase Migrations

## Migration Squash Candidates

The following groups of migrations are incremental fix-ups that should be squashed into a single migration **before a fresh production deployment**. They represent iterative debugging sessions that have no value as separate files once consolidated.

### Group 1: Signup RPC fixes (5 migrations -> 1)

These were iterative fixes to the signup RPC functions:

- `20260119000001_add_signup_rpc_functions.sql`
- `20260119000002_fix_signup_rpc_auth.sql`
- `20260119000003_fix_signup_rpc_v2.sql`
- `20260119000004_fix_signup_rpc_v3.sql`
- `20260119000005_fix_signup_rpc_v4.sql`

**Squash into:** `20260119000001_signup_rpc_functions.sql`

### Group 2: RLS and permission fixes (6 migrations -> 1)

Incremental fixes to RLS policies and role permissions:

- `20260119000006_fix_get_user_tenant_id.sql`
- `20260119000007_grant_auth_permissions.sql`
- `20260119000008_fix_user_roles_insert.sql`
- `20260119000009_fix_rls_policy_overlap.sql`
- `20260119000010_fix_rpc_ambiguous_column.sql`
- `20260119000011_drop_duplicate_policies.sql`

**Squash into:** `20260119000006_rls_and_permission_fixes.sql`

### Group 3: Test user and tenant setup (3 migrations -> 1)

- `20260207000002_assign_tenant_to_test_user.sql`
- `20260207000003_assign_role_to_test_user.sql`
- `20260208001000_seed_all_test_users.sql`

**Squash into:** `20260207000002_seed_test_users.sql`

### Group 4: Duplicate tenant_id / RLS fixes (2 migrations -> 1)

- `20260207000006_fix_get_user_tenant_id.sql` (duplicate of earlier fix)
- `20260207000008_fix_rls_circular_dependency.sql`
- `20260207000009_fix_platform_admin_rls_with_check.sql`

**Squash into:** `20260207000006_rls_fixes.sql`

### Group 5: DB linter warnings (2 migrations -> 1)

- `20260228064803_fix_db_linter_warnings.sql`
- `20260228064804_fix_remaining_db_linter_warnings.sql`

**Squash into:** `20260228064803_fix_db_linter_warnings.sql`

## How to Squash

**WARNING:** Only squash migrations for a **fresh deployment** (no existing database with the migration history table). If you squash migrations that have already been applied, Supabase will not recognize them and will try to re-apply, causing errors.

1. Create a new branch for the squash work.
2. For each group above, combine the SQL statements into the first migration file of the group.
3. Delete the remaining files in the group.
4. Test against a fresh local Supabase instance: `supabase db reset`
5. Verify all tables, RLS policies, and functions are created correctly.
6. Run the application test suite to confirm nothing is broken.

## Current Migration Count

As of 2026-03-24, there are 40+ migration files. After squashing, this should reduce to approximately 25-28 files.
