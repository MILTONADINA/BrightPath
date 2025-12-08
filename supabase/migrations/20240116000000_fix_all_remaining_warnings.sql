-- ============================================================================
-- Comprehensive fix for all remaining DB warnings
-- Fixes: function search_path security + RLS performance
-- ============================================================================

-- ===========================================
-- PART 1: Fix function search_path security
-- Using uuid type as that's how Postgres stores them
-- ===========================================

-- Fix validate_option_group_selections(jsonb, uuid)
DO $$ BEGIN
  ALTER FUNCTION public.validate_option_group_selections(jsonb, uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Try with (json, text) signature  
DO $$ BEGIN
  ALTER FUNCTION public.validate_option_group_selections(json, text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix auto_enroll_core_subjects(uuid, uuid)
DO $$ BEGIN
  ALTER FUNCTION public.auto_enroll_core_subjects(uuid, uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix is_homeroom_teacher(uuid, uuid)
DO $$ BEGIN
  ALTER FUNCTION public.is_homeroom_teacher(uuid, uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_class_subjects(uuid)
DO $$ BEGIN
  ALTER FUNCTION public.get_class_subjects(uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_effective_roles(uuid)
DO $$ BEGIN
  ALTER FUNCTION public.get_effective_roles(uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix increment_pack_downloads(uuid)
DO $$ BEGIN
  ALTER FUNCTION public.increment_pack_downloads(uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_network_analytics(uuid)
DO $$ BEGIN
  ALTER FUNCTION public.get_network_analytics(uuid) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- ===========================================
-- PART 2: Fix RLS performance warnings
-- Replace auth.uid() with (select auth.uid())
-- ===========================================

-- Fix user_roles_own_access policy
DROP POLICY IF EXISTS user_roles_own_access ON public.user_roles;
CREATE POLICY user_roles_own_access ON public.user_roles
  FOR ALL
  USING (user_id = (SELECT auth.uid()));

-- Fix onboarding_state_user_access policy
DROP POLICY IF EXISTS onboarding_state_user_access ON public.onboarding_state;
CREATE POLICY onboarding_state_user_access ON public.onboarding_state
  FOR ALL
  USING (user_id = (SELECT auth.uid()));

-- Fix username_identities_user_access policy
DROP POLICY IF EXISTS username_identities_user_access ON public.username_identities;
CREATE POLICY username_identities_user_access ON public.username_identities
  FOR ALL
  USING (user_id = (SELECT auth.uid()));
