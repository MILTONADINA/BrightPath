# 🚨 QUICK FIX: institution_level Database Error

## The Problem
You're getting: `type "institution_level" does not exist`

This happens because the database is missing the `institution_level` enum type.

## ✅ SOLUTION (2 minutes)

### Step 1: Open Supabase Dashboard
1. Go to: https://supabase.com/dashboard
2. Select your project: `ffvsnhehnjdgowbubxub` (from the error URL)

### Step 2: Open SQL Editor
1. Click **"SQL Editor"** in the left sidebar
2. Click **"New query"** button (top right)

### Step 3: Copy & Paste This SQL

Copy the ENTIRE contents of this file:
**`supabase/migrations/FIX_INSTITUTION_LEVEL_NOW.sql`**

Or copy this directly:

```sql
-- Create the institution_level enum type
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'institution_level') THEN
    CREATE TYPE public.institution_level AS ENUM ('primary', 'secondary', 'tvet', 'university');
    RAISE NOTICE '✓ Created institution_level enum type';
  END IF;
END $$;

-- Add column if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'institution_level'
  ) THEN
    ALTER TABLE public.tenants
    ADD COLUMN institution_level public.institution_level DEFAULT 'secondary'::institution_level;
    RAISE NOTICE '✓ Added institution_level column';
  END IF;
END $$;

-- Update the RPC function
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name text, p_country_code text, p_currency text, p_school_type text, p_full_name text, p_email text
)
RETURNS TABLE(tenant_id uuid, school_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_tenant_id uuid;
  v_school_id uuid;
  v_institution_level institution_level;
BEGIN
  IF v_user_id IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  IF EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = v_user_id) THEN
    SELECT pr.tenant_id, pr.school_id INTO v_tenant_id, v_school_id FROM public.profiles pr WHERE pr.id = v_user_id;
    RETURN QUERY SELECT v_tenant_id, v_school_id; RETURN;
  END IF;

  INSERT INTO public.organizations (name, currency) VALUES (p_school_name, p_currency) RETURNING organizations.id INTO v_organization_id;

  v_institution_level := CASE
    WHEN LOWER(TRIM(p_school_type)) IN ('primary', 'elementary') THEN 'primary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('secondary', 'high school', 'high') THEN 'secondary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('tvet', 'technical', 'vocational') THEN 'tvet'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('university', 'college', 'tertiary') THEN 'university'::institution_level
    ELSE 'secondary'::institution_level
  END;

  INSERT INTO public.tenants (name, organization_id, country_code, currency, institution_level)
  VALUES (p_school_name, v_organization_id, p_country_code, p_currency, v_institution_level)
  RETURNING tenants.id INTO v_tenant_id;

  INSERT INTO public.org_users (organization_id, user_id, role) VALUES (v_organization_id, v_user_id, 'org_admin'::org_role);
  INSERT INTO public.schools (tenant_id, name, type) VALUES (v_tenant_id, p_school_name, p_school_type) RETURNING schools.id INTO v_school_id;
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email) VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role) VALUES
    (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role),
    (v_user_id, v_tenant_id, v_school_id, 'principal'::app_role);

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;
```

### Step 4: Run It
1. Click the **"Run"** button (or press `Ctrl+Enter`)
2. Wait for success message: "Success. No rows returned"

### Step 5: Test
1. Go back to your app
2. Try the signup/onboarding flow again
3. The error should be gone! ✅

---

## Still Having Issues?

If you see any errors when running the SQL:
1. Take a screenshot of the error
2. Check if you have the right project selected
3. Make sure you're in the SQL Editor (not Table Editor)

## Alternative: Use Supabase CLI

If you have Supabase CLI installed:
```bash
supabase db push
```

This will apply all pending migrations automatically.


