-- ============================================================================
-- RLS Coverage Verification Migration
-- ============================================================================
-- This migration verifies that all tenant-scoped tables have RLS enabled
-- and proper tenant isolation policies.
--
-- Run this migration to audit RLS coverage across all tables.
-- ============================================================================

-- Create a function to check RLS status
CREATE OR REPLACE FUNCTION public.verify_rls_coverage()
RETURNS TABLE(
  table_name text,
  rls_enabled boolean,
  has_tenant_id boolean,
  has_tenant_policy boolean,
  policy_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    t.table_name::text,
    COALESCE(t.row_security, false) as rls_enabled,
    EXISTS(
      SELECT 1
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = t.table_name
        AND c.column_name = 'tenant_id'
    ) as has_tenant_id,
    EXISTS(
      SELECT 1
      FROM pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = t.table_name
        AND p.policyname LIKE '%tenant%'
    ) as has_tenant_policy,
    (
      SELECT COUNT(*)
      FROM pg_policies p
      WHERE p.schemaname = 'public'
        AND p.tablename = t.table_name
    ) as policy_count
  FROM information_schema.tables t
  WHERE t.table_schema = 'public'
    AND t.table_type = 'BASE TABLE'
    AND t.table_name NOT IN (
      -- Exclude system tables and non-tenant tables
      'schema_migrations',
      'supabase_migrations',
      'spatial_ref_sys',
      'geography_columns',
      'geometry_columns'
    )
  ORDER BY t.table_name;
END;
$$;

-- Grant execute to authenticated users (for admins to check)
GRANT EXECUTE ON FUNCTION public.verify_rls_coverage() TO authenticated;

-- Run the verification and log results
DO $$
DECLARE
  rls_issue_count integer := 0;
  rec record;
BEGIN
  RAISE NOTICE '============================================================================';
  RAISE NOTICE 'RLS Coverage Verification Report';
  RAISE NOTICE '============================================================================';
  RAISE NOTICE '';

  FOR rec IN
    SELECT * FROM public.verify_rls_coverage()
    ORDER BY table_name
  LOOP
    -- Check for issues
    IF NOT rec.rls_enabled THEN
      RAISE WARNING '⚠️  Table "%" does NOT have RLS enabled', rec.table_name;
      rls_issue_count := rls_issue_count + 1;
    ELSIF rec.has_tenant_id AND NOT rec.has_tenant_policy THEN
      RAISE WARNING '⚠️  Table "%" has tenant_id but NO tenant isolation policy', rec.table_name;
      rls_issue_count := rls_issue_count + 1;
    ELSIF rec.has_tenant_id AND rec.policy_count = 0 THEN
      RAISE WARNING '⚠️  Table "%" has tenant_id but NO RLS policies at all', rec.table_name;
      rls_issue_count := rls_issue_count + 1;
    ELSE
      RAISE NOTICE '✓  Table "%" - RLS: %, Tenant ID: %, Tenant Policy: %, Policies: %',
        rec.table_name,
        rec.rls_enabled,
        rec.has_tenant_id,
        rec.has_tenant_policy,
        rec.policy_count;
    END IF;
  END LOOP;

  RAISE NOTICE '';
  RAISE NOTICE '============================================================================';
  IF rls_issue_count = 0 THEN
    RAISE NOTICE '✅ All tables have proper RLS coverage!';
  ELSE
    RAISE WARNING '⚠️  Found % table(s) with RLS issues. Please review and fix.', rls_issue_count;
  END IF;
  RAISE NOTICE '============================================================================';
END;
$$;

-- Create a view for easy querying
CREATE OR REPLACE VIEW public.rls_coverage_report AS
SELECT * FROM public.verify_rls_coverage();

COMMENT ON VIEW public.rls_coverage_report IS
'RLS coverage report showing RLS status, tenant_id presence, and tenant isolation policies for all tables';

-- Grant select to authenticated users
GRANT SELECT ON public.rls_coverage_report TO authenticated;

