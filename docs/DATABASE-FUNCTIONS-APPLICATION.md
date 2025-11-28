# Database Functions Migration - Application Guide

## Status

**Migration File**: `supabase/migrations/20250120000014_database_functions.sql`
**Status**: Created but not yet applied
**Issue**: Supabase CLI error "cannot insert multiple commands into a prepared statement"

## Functions Created

This migration creates 7 critical RPC functions:

1. **`initialize_tenant_for_signup`** - Creates tenant, school, and sets up principal during signup
2. **`create_student_with_profile`** - Creates student with profile and optional guardian
3. **`create_staff_with_profile`** - Creates staff member with profile
4. **`create_staff_member_atomic`** - Alternative staff creation with JSON response
5. **`increment_usage_counter`** - Tracks feature usage for quota management
6. **`release_import_lock`** - Releases import locks for bulk operations
7. **`create_api_key`** - Creates API keys for integrations

## Application Method

### Option 1: Via Supabase Dashboard SQL Editor (Recommended)

1. Open Supabase Dashboard → SQL Editor
2. Copy the entire contents of `supabase/migrations/20250120000014_database_functions.sql`
3. Paste into SQL Editor
4. Click "Run" to execute

### Option 2: Split into Separate Migrations

If CLI continues to have issues, split the functions into separate migration files:
- `20250120000014_tenant_signup_functions.sql`
- `20250120000015_student_staff_functions.sql`
- `20250120000016_usage_import_functions.sql`
- `20250120000017_api_key_functions.sql`

### Option 3: Apply via psql

```bash
psql -h [host] -U postgres -d postgres -f supabase/migrations/20250120000014_database_functions.sql
```

## Verification

After applying, verify functions exist:

```sql
SELECT routine_name
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_type = 'FUNCTION'
  AND routine_name IN (
    'initialize_tenant_for_signup',
    'create_student_with_profile',
    'create_staff_with_profile',
    'create_staff_member_atomic',
    'increment_usage_counter',
    'release_import_lock',
    'create_api_key'
  );
```

## Dependencies

The migration also creates:
- `import_locks` table (if missing)
- Indexes and RLS policies for `import_locks`

## Notes

- All functions use `SECURITY DEFINER` to run with elevated privileges
- Functions are granted to `authenticated` role
- Functions handle missing dependencies gracefully (e.g., `initialize_communication_permissions`)

