-- Migration: Fix Country Presets RLS
-- Purpose: Allow authenticated users to read country presets during onboarding
-- Issue: Country dropdown shows "No countries available"

-- ============================================================================
-- COUNTRY_PRESETS - Allow all authenticated users to read
-- This is a lookup table that should be publicly readable for authenticated users
-- ============================================================================

ALTER TABLE IF EXISTS public.country_presets ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read country presets
DROP POLICY IF EXISTS country_presets_select ON public.country_presets;
CREATE POLICY country_presets_select ON public.country_presets FOR SELECT 
TO authenticated
USING (true);

-- Only platform admins can modify country presets
DROP POLICY IF EXISTS country_presets_modify ON public.country_presets;
CREATE POLICY country_presets_modify ON public.country_presets FOR ALL 
USING (public.is_platform_admin());
