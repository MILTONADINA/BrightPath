# Fix Signup Error: institution_level Type Missing

## Problem

When attempting to sign up a new user, the following error occurs:

```
Failed to create tenant: type "institution_level" does not exist
```

## Root Cause

The `initialize_tenant_for_signup` RPC function references a PostgreSQL enum type `institution_level` that doesn't exist in the production database.

## Solution

Run the SQL script `supabase/fix-institution-level.sql` in the Supabase SQL Editor:

1. Go to Supabase Dashboard → SQL Editor
2. Click "New Query"
3. Copy and paste the contents of `supabase/fix-institution-level.sql`
4. Click "Run"

This will:
- Create the `institution_level` enum type
- Add the `institution_level` column to the `tenants` table if missing
- Update the `initialize_tenant_for_signup` function to use the enum correctly
- Grant necessary permissions

## After Running the Fix

1. Try signing up again - the error should be resolved
2. The signup flow should complete successfully
3. Users will be created with `admin` and `principal` roles for standalone schools

## Verification

After running the fix, test signup with:
- Email: `test@example.com`
- Password: `Test@2025!`
- School Name: `Test School`

The signup should complete without the `institution_level` error.

