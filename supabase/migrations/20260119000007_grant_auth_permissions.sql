-- Migration: Grant table permissions to authenticated role
-- Issue: authenticated role had no SELECT permission on profiles/user_roles
-- This caused 42501 "permission denied" errors during signup/onboarding
-- Root cause: RLS policies only filter rows, but basic table permissions are required first

-- ============================================================================
-- GRANT PERMISSIONS TO AUTHENTICATED ROLE
-- ============================================================================

-- Profiles table - users need to read their own profile
GRANT SELECT ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;
GRANT UPDATE ON public.profiles TO authenticated;

-- User roles table - users need to read their roles
GRANT SELECT ON public.user_roles TO authenticated;

-- Onboarding state - users need to manage their onboarding progress  
GRANT SELECT ON public.onboarding_state TO authenticated;
GRANT INSERT ON public.onboarding_state TO authenticated;
GRANT UPDATE ON public.onboarding_state TO authenticated;

-- Tenants - users need to read their tenant info
GRANT SELECT ON public.tenants TO authenticated;

-- Organizations - users need to read their org info
GRANT SELECT ON public.organizations TO authenticated;

-- Country presets - needed during signup for country selection
GRANT SELECT ON public.country_presets TO authenticated;
