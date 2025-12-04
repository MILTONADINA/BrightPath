# Migration Fixes Applied

## Issues Fixed

### 1. Function Parameter Order
**Problem:** PostgreSQL requires parameters with defaults to come after parameters without defaults.

**Fix:** Reordered parameters in `initialize_tenant_for_signup`:
- Required parameters first: `p_school_name`, `p_full_name`, `p_email`
- Optional parameters with defaults last: `p_country_code`, `p_currency`, `p_school_type`

### 2. Missing Columns in Tables
**Problem:** Function referenced columns that didn't exist in tables.

**Fixes:**
- Added `country_code` and `currency` columns to `tenants` table
- Changed `school_type` to `level` in `schools` table (to match actual schema)

### 3. RLS Policy Infinite Recursion
**Problem:** RLS policy on `profiles` was querying `profiles` table, causing infinite recursion.

**Fix:** Changed policy to use `user_roles` table instead:
```sql
-- Before (caused recursion):
tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())

-- After (no recursion):
tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid())
```

### 4. Ambiguous Column References
**Problem:** UPDATE statement had ambiguous column references.

**Fix:** Added table alias to UPDATE statement:
```sql
-- Before:
UPDATE public.profiles SET ... WHERE id = v_user_id;

-- After:
UPDATE public.profiles p SET ... WHERE p.id = v_user_id;
```

### 5. Missing UNIQUE Constraint
**Problem:** `ON CONFLICT` clause in `user_roles` INSERT referenced columns without a unique constraint.

**Fix:** Added UNIQUE constraint to `user_roles` table:
```sql
UNIQUE(user_id, tenant_id, school_id, role)
```

## Migration File Status

All fixes have been applied to:
- `supabase/migrations/20240101000000_initial_core_schema.sql`

## Next Steps

1. Run `supabase db reset` to apply all fixes
2. Verify migration completes successfully
3. Test signup flow end-to-end

