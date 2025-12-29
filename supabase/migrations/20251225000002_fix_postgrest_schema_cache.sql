-- =====================================================
-- Fix PostgREST Schema Cache for org_users and class_sections
-- =====================================================
-- PostgREST uses the 'authenticator' role for schema introspection.
-- Tables must have SELECT permission for authenticator to appear in OpenAPI schema.
-- Date: 2025-12-25
-- =====================================================

-- Grant authenticator role access to org_users
GRANT USAGE ON SCHEMA public TO authenticator;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_users TO authenticator;

-- Grant authenticator role access to class_sections  
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_sections TO authenticator;

-- Also ensure anon and authenticated roles have proper access
GRANT SELECT, INSERT, UPDATE, DELETE ON public.org_users TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_sections TO anon, authenticated, service_role;

-- Notify PostgREST to reload its schema cache
NOTIFY pgrst, 'reload schema';
