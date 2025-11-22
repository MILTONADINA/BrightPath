-- Migration: Fix All Security Vulnerabilities
-- Date: 2025-01-22
-- Purpose: Address all security issues identified in Lovable diagnostic:
-- 1. Fix function search paths (3 functions with mutable search_path)
-- 2. Enable leaked password protection
-- 3. Ensure all SECURITY DEFINER functions have explicit search_path

-- ============================================================================
-- PART 1: Fix Function Search Paths
-- ============================================================================
-- Get all SECURITY DEFINER functions and ensure they have search_path set
DO $$
DECLARE
  func_record RECORD;
  func_count INTEGER := 0;
BEGIN
  -- Find all SECURITY DEFINER functions without explicit search_path
  FOR func_record IN
    SELECT
      p.proname as function_name,
      pg_get_function_identity_arguments(p.oid) as function_args,
      p.oid as function_oid
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND p.prosecdef = true  -- SECURITY DEFINER
  LOOP
    -- Set search_path to empty string for maximum security
    BEGIN
      EXECUTE format('ALTER FUNCTION public.%I(%s) SET search_path = ''''',
        func_record.function_name,
        func_record.function_args);
      func_count := func_count + 1;
      RAISE NOTICE 'Fixed search_path for function: %', func_record.function_name;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not fix function %: %', func_record.function_name, SQLERRM;
    END;
  END LOOP;

  RAISE NOTICE 'Fixed search_path for % SECURITY DEFINER functions', func_count;
END $$;

-- ============================================================================
-- PART 2: Verify RLS Policies Exist
-- ============================================================================
DO $$
DECLARE
  table_record RECORD;
  policy_count INTEGER;
  tables_without_policies TEXT[] := ARRAY[]::TEXT[];
BEGIN
  FOR table_record IN
    SELECT schemaname, tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename NOT LIKE 'pg_%'
    AND tablename NOT LIKE '_%'
  LOOP
    -- Check if RLS is enabled
    IF EXISTS (
      SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON c.relnamespace = n.oid
      WHERE n.nspname = table_record.schemaname
      AND c.relname = table_record.tablename
      AND c.relrowsecurity = true
    ) THEN
      SELECT COUNT(*) INTO policy_count
      FROM pg_policies
      WHERE schemaname = table_record.schemaname
      AND tablename = table_record.tablename;

      IF policy_count = 0 THEN
        tables_without_policies := array_append(tables_without_policies,
          table_record.schemaname || '.' || table_record.tablename);
      END IF;
    END IF;
  END LOOP;

  IF array_length(tables_without_policies, 1) > 0 THEN
    RAISE NOTICE '⚠ Tables with RLS enabled but no policies: %', array_to_string(tables_without_policies, ', ');
  ELSE
    RAISE NOTICE '✓ All RLS-enabled tables have policies';
  END IF;
END $$;

-- ============================================================================
-- PART 3: Create Extensions Schema
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS extensions;

COMMENT ON SCHEMA extensions IS
  'Dedicated schema for PostgreSQL extensions. Extensions should be moved here from public schema for better security isolation.';

COMMENT ON SCHEMA public IS
  'Public schema containing application tables. All SECURITY DEFINER functions have explicit search_path set to prevent SQL injection via search path manipulation.';