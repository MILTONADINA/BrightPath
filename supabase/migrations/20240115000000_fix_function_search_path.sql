-- ============================================================================
-- Fix search_path security warnings on RPC functions
-- Sets immutable search_path to prevent SQL injection attacks
-- Uses DO blocks with exception handling for each function
-- ============================================================================

-- Fix validate_option_group_selections
DO $$ BEGIN
  ALTER FUNCTION public.validate_option_group_selections(text, jsonb) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix auto_enroll_core_subjects
DO $$ BEGIN
  ALTER FUNCTION public.auto_enroll_core_subjects(text, text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix is_homeroom_teacher
DO $$ BEGIN
  ALTER FUNCTION public.is_homeroom_teacher(text, text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_class_subjects (p_class_section_id text)
DO $$ BEGIN
  ALTER FUNCTION public.get_class_subjects(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix create_api_key (p_name text, p_scopes text[])
DO $$ BEGIN
  ALTER FUNCTION public.create_api_key(text, text[]) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix validate_username (p_username text)
DO $$ BEGIN
  ALTER FUNCTION public.validate_username(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_effective_roles (p_user_id text)
DO $$ BEGIN
  ALTER FUNCTION public.get_effective_roles(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix username_exists (p_username text)
DO $$ BEGIN
  ALTER FUNCTION public.username_exists(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix increment_pack_downloads (pack_id text)
DO $$ BEGIN
  ALTER FUNCTION public.increment_pack_downloads(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix create_staff_member_atomic (multiple text params)
DO $$ BEGIN
  ALTER FUNCTION public.create_staff_member_atomic(text, text, text, text, text, text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;

-- Fix get_network_analytics (p_tenant_id text)
DO $$ BEGIN
  ALTER FUNCTION public.get_network_analytics(text) SET search_path = public;
EXCEPTION WHEN undefined_function THEN NULL;
END $$;
