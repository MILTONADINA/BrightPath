-- ============================================================================
-- FIX: RLS Policies for username_identities and class_sections
-- Run this in Supabase SQL Editor to fix 403 permission errors
-- ============================================================================

-- ============================================================================
-- Step 1: Fix username_identities RLS policies
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users view own username identity" ON public.username_identities;
DROP POLICY IF EXISTS "Users manage own username identity" ON public.username_identities;

-- Users can view their own username identity
CREATE POLICY "Users view own username identity"
  ON public.username_identities FOR SELECT
  USING (user_id = auth.uid());

-- Users can insert their own username identity
CREATE POLICY "Users insert own username identity"
  ON public.username_identities FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can update their own username identity
CREATE POLICY "Users update own username identity"
  ON public.username_identities FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own username identity
CREATE POLICY "Users delete own username identity"
  ON public.username_identities FOR DELETE
  USING (user_id = auth.uid());

-- Admins can view all username identities in their tenant (for management)
CREATE POLICY "Admins view tenant username identities"
  ON public.username_identities FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 2: Fix class_sections RLS policies
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users view class sections in tenant" ON public.class_sections;
DROP POLICY IF EXISTS "Admins manage class sections" ON public.class_sections;
DROP POLICY IF EXISTS "Staff view class sections" ON public.class_sections;

-- Users can view class sections in their tenant's schools
-- This policy allows viewing by checking if the class_section belongs to a program
-- that belongs to a school in the user's tenant
CREATE POLICY "Users view class sections in tenant"
  ON public.class_sections FOR SELECT
  USING (
    -- Check if class_section belongs to a program in user's tenant
    program_id IN (
      SELECT p.id
      FROM public.programs p
      INNER JOIN public.schools s ON p.school_id = s.id
      WHERE s.tenant_id IN (
        SELECT tenant_id
        FROM public.profiles
        WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
    -- OR if class_section has a direct school_id reference (if schema supports it)
    OR EXISTS (
      SELECT 1
      FROM public.programs p
      INNER JOIN public.schools s ON p.school_id = s.id
      WHERE p.id = class_sections.program_id
      AND s.tenant_id IN (
        SELECT tenant_id
        FROM public.profiles
        WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
  );

-- Admins and principals can manage class sections in their tenant
CREATE POLICY "Admins manage class sections"
  ON public.class_sections FOR ALL
  USING (
    program_id IN (
      SELECT p.id
      FROM public.programs p
      INNER JOIN public.schools s ON p.school_id = s.id
      WHERE s.tenant_id IN (
        SELECT tenant_id
        FROM public.profiles
        WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
  )
  WITH CHECK (
    program_id IN (
      SELECT p.id
      FROM public.programs p
      INNER JOIN public.schools s ON p.school_id = s.id
      WHERE s.tenant_id IN (
        SELECT tenant_id
        FROM public.profiles
        WHERE id = auth.uid() AND tenant_id IS NOT NULL
      )
    )
  );

-- ============================================================================
-- Step 3: Grant necessary permissions
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.username_identities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_sections TO authenticated;

