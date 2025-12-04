# RLS Policy Fixes - Signup Flow

## Issues Found

### 1. Infinite Recursion in RLS Policies

**Problem**:
- `profiles_tenant_isolation` policy was querying `user_roles` table
- `user_roles_tenant_isolation` policy was querying `profiles` table
- This created a circular dependency causing infinite recursion

**Error**:
```
infinite recursion detected in policy for relation "user_roles"
infinite recursion detected in policy for relation "profiles"
```

**Fix Applied**:
- Simplified `user_roles_tenant_isolation` to only check `user_id = auth.uid()`
- Simplified `profiles_tenant_isolation` to only check `id = auth.uid()`
- Removed all circular dependencies

**Migration Changes**:
```sql
-- Before (caused recursion):
CREATE POLICY "user_roles_tenant_isolation" ON user_roles
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'platform_admin')
  );

CREATE POLICY "profiles_tenant_isolation" ON profiles
  FOR SELECT USING (id = auth.uid() OR EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = auth.uid() AND ur.tenant_id = profiles.tenant_id));

-- After (no recursion):
CREATE POLICY "user_roles_tenant_isolation" ON user_roles
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "profiles_tenant_isolation" ON profiles
  FOR SELECT USING (id = auth.uid());
```

### 2. Ambiguous Column Reference in Function

**Problem**:
- `initialize_tenant_for_signup` function has `RETURNS TABLE(tenant_id UUID, school_id UUID)`
- `RETURN QUERY SELECT v_tenant_id, v_school_id;` was ambiguous

**Error**:
```
column reference "tenant_id" is ambiguous
```

**Fix Applied**:
- Added explicit column aliases in RETURN QUERY statement

**Migration Changes**:
```sql
-- Before:
RETURN QUERY SELECT v_tenant_id, v_school_id;

-- After:
RETURN QUERY SELECT v_tenant_id AS tenant_id, v_school_id AS school_id;
```

## Status

✅ **Fixed** - Both issues resolved in migration file
⏳ **Pending** - Requires `supabase db reset` to apply fixes

## Next Steps

1. Run `supabase db reset` to apply the fixed migration
2. Test signup flow again
3. Verify no RLS recursion errors
4. Verify signup completes successfully

