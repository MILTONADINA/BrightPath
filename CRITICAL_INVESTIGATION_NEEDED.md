# 🚨 CRITICAL: Roles Not Showing - Investigation Needed

## Problem
- ✅ INSERT queries run successfully
- ✅ No errors returned
- ❌ Frontend still shows "User has no roles assigned"
- ❌ Dashboard shows 404

## Hypothesis
**RLS Policy is blocking the SELECT query**

The roles ARE in the database, but when the frontend queries them, an RLS policy returns empty results.

## Diagnostic Needed

Run this query in Lovable SQL Editor:
**File: `DIAGNOSTIC_QUERY_RUN_THIS_IN_LOVABLE.sql`**

Copy/paste that entire file into Lovable and run it.

## What the Diagnostic Will Show

1. **Roles in database** - Are roles actually there? (bypasses RLS)
2. **Profile data** - Does profile have correct tenant_id/school_id?
3. **RLS policies** - What policies exist on user_roles?
4. **Unique indices** - What constraints exist?
5. **get_user_tenant** - Does helper function work?
6. **Policy logic** - Which policy conditions match?

## Expected Results

### If Roles Exist (RLS Problem):
```sql
-- Query 1 will show:
role | user_id | tenant_id | school_id
------|---------|-----------|----------
principal | 1e37... | a9b6... | 269f...
admin     | 1e37... | a9b6... | 269f...
```
**Solution:** Fix RLS policy to allow user to SELECT their own roles

### If Roles Don't Exist (INSERT Problem):
```sql
-- Query 1 will show:
(empty result)
```
**Solution:** Fix whatever is preventing INSERT (constraint, trigger, RLS)

## Likely Root Cause

Based on the migrations, there are MULTIPLE policies on user_roles from different migration files. They may be conflicting.

**Most Recent Policy** (from migration 20250120000001):
```sql
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid());
```

This SHOULD work. But if an earlier policy is also active and MORE RESTRICTIVE, it could block access.

## Next Steps

1. Run the diagnostic query
2. Share ALL results
3. I'll pinpoint the exact problem
4. Create targeted fix
5. Test immediately

## Why This is Taking So Long

Multiple migrations modified user_roles policies over time. The policies are layered and may conflict. We need to see the ACTUAL current state of:
- Policies
- Constraints
- Data

Then we can fix it definitively.

---

**Please run DIAGNOSTIC_QUERY_RUN_THIS_IN_LOVABLE.sql and share results!**

