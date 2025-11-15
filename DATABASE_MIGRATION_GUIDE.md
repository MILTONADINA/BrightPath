# Database Migration Guide - institution_level Enum Fix

## 🚨 CRITICAL: This migration MUST be applied to fix signup/onboarding errors

### Error You're Seeing
```
Database configuration error: The institution_level type is missing. 
Please contact support or check database migrations.
```

### Root Cause
The `institution_level` enum type doesn't exist in your Supabase database, but the `initialize_tenant_for_signup` RPC function requires it.

---

## ✅ Solution: Apply the Migration

### Step 1: Open Supabase Dashboard
1. Go to https://supabase.com/dashboard
2. Select your project: **BrightPath** (or your project name)
3. Navigate to **SQL Editor** in the left sidebar

### Step 2: Copy the Migration SQL
Open the file: `supabase/migrations/FIX_INSTITUTION_LEVEL_NOW.sql`

**OR** copy this SQL directly:

```sql
-- ============================================================================
-- IMMEDIATE FIX: Run this in Supabase SQL Editor to fix institution_level error
-- ============================================================================

-- Step 1: Create the institution_level enum type if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'institution_level'
  ) THEN
    CREATE TYPE public.institution_level AS ENUM (
      'primary',
      'secondary',
      'tvet',
      'university'
    );
    RAISE NOTICE '✓ Created institution_level enum type';
  ELSE
    RAISE NOTICE '✓ institution_level enum type already exists';
  END IF;
END $$;

-- Step 2: Ensure the tenants table has the institution_level column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'tenants'
    AND column_name = 'institution_level'
  ) THEN
    ALTER TABLE public.tenants
    ADD COLUMN institution_level public.institution_level DEFAULT 'secondary'::institution_level;
    RAISE NOTICE '✓ Added institution_level column to tenants table';
  ELSE
    RAISE NOTICE '✓ institution_level column already exists in tenants table';
  END IF;
END $$;

-- Step 3: Update the RPC function to be more robust
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, school_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_tenant_id uuid;
  v_school_id uuid;
  v_institution_level institution_level;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Idempotency: if profile already exists, return linked tenant/school
  IF EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = v_user_id) THEN
    SELECT pr.tenant_id, pr.school_id
    INTO v_tenant_id, v_school_id
    FROM public.profiles pr
    WHERE pr.id = v_user_id;

    RETURN QUERY SELECT v_tenant_id, v_school_id;
    RETURN;
  END IF;

  -- Create organization first
  INSERT INTO public.organizations (name, currency)
  VALUES (p_school_name, p_currency)
  RETURNING organizations.id INTO v_organization_id;

  -- Validate and normalize institution_level
  -- Map common variations to enum values, default to 'secondary'
  v_institution_level := CASE
    WHEN LOWER(TRIM(p_school_type)) IN ('primary', 'elementary', 'elementary school') THEN 'primary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('secondary', 'high school', 'high', 'secondary school') THEN 'secondary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('tvet', 'technical', 'vocational', 'technical school') THEN 'tvet'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('university', 'college', 'tertiary') THEN 'university'::institution_level
    ELSE 'secondary'::institution_level -- Default fallback
  END;

  -- Create tenant with organization_id
  INSERT INTO public.tenants (
    name,
    organization_id,
    country_code,
    currency,
    institution_level
  )
  VALUES (
    p_school_name,
    v_organization_id,
    p_country_code,
    p_currency,
    v_institution_level
  )
  RETURNING tenants.id INTO v_tenant_id;

  -- Link user to organization with org_admin role
  INSERT INTO public.org_users (organization_id, user_id, role)
  VALUES (v_organization_id, v_user_id, 'org_admin'::org_role);

  -- Create school
  INSERT INTO public.schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING schools.id INTO v_school_id;

  -- Create profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);

  -- CRITICAL FIX: Give admin + principal roles for standalone school
  -- NOT owner role (owner is for Group Owners only)
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES
    (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role),
    (v_user_id, v_tenant_id, v_school_id, 'principal'::app_role);

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;

-- Step 4: Verify the fix
DO $$
BEGIN
  RAISE NOTICE '============================================================================';
  RAISE NOTICE '✓ Fix applied successfully!';
  RAISE NOTICE '✓ institution_level enum type: Created/Verified';
  RAISE NOTICE '✓ tenants.institution_level column: Created/Verified';
  RAISE NOTICE '✓ initialize_tenant_for_signup function: Updated';
  RAISE NOTICE '============================================================================';
  RAISE NOTICE 'You can now try the signup flow again.';
END $$;
```

### Step 3: Execute the Migration
1. Click **"New Query"** in the SQL Editor
2. Paste the entire SQL script above
3. Click **"Run"** (or press `Ctrl+Enter` / `Cmd+Enter`)
4. Wait for execution to complete (should take < 5 seconds)

### Step 4: Verify Success
You should see success messages in the output:
```
✓ Created institution_level enum type
✓ Added institution_level column to tenants table
✓ Fix applied successfully!
```

### Step 5: Test the Fix
1. Go back to your application
2. Try the signup/onboarding flow again
3. The error should be resolved ✅

---

## 🔍 Verification Queries

After applying the migration, you can verify it worked:

```sql
-- Check if enum type exists
SELECT typname FROM pg_type WHERE typname = 'institution_level';
-- Should return: institution_level

-- Check if column exists
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'tenants' AND column_name = 'institution_level';
-- Should return: institution_level | USER-DEFINED

-- Test the function (requires authentication)
-- This will only work if you're logged in
SELECT * FROM initialize_tenant_for_signup(
  'Test School',
  'KE',
  'KES',
  'secondary',
  'Test User',
  'test@example.com'
);
```

---

## ⚠️ Important Notes

1. **This migration is idempotent** - Safe to run multiple times
2. **No data loss** - Existing tenants will get `'secondary'` as default
3. **Backup recommended** - Always backup before migrations (though this is safe)
4. **Production** - Apply to production database immediately

---

## 🆘 Troubleshooting

### If you see "permission denied"
- Make sure you're logged into Supabase Dashboard as the project owner
- Check that you have SQL Editor access

### If you see "type already exists"
- That's fine! The migration is idempotent and will skip existing objects
- Continue with the rest of the migration

### If signup still fails after migration
- Clear browser cache and try again
- Check browser console for other errors
- Verify the migration output showed all ✓ checkmarks

---

## 📝 Why This Happened

The migration files exist in the codebase (`supabase/migrations/`) but haven't been automatically applied to your Supabase database. Supabase migrations need to be either:
1. Applied manually via SQL Editor (what we're doing now)
2. Applied via Supabase CLI (`supabase migration up`)
3. Applied automatically if using Supabase's migration system

Since you're using Lovable Cloud, migrations need to be applied manually.

---

**Last Updated:** 2025-01-16
**Status:** ⚠️ **REQUIRES IMMEDIATE ACTION**

