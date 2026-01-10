-- =====================================================
-- Migration #30: Create Database Audit Report
-- =====================================================
-- This will execute all audit queries and store results
-- =====================================================

-- Create temporary audit results table
CREATE TEMP TABLE IF NOT EXISTS audit_results (
  category TEXT,
  issue_type TEXT,
  details JSONB
);

-- 1. Tables without RLS
INSERT INTO audit_results
SELECT 
  'SECURITY' as category,
  'Tables without RLS' as issue_type,
  jsonb_agg(jsonb_build_object('table', tablename))
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = false;

-- 2. Tables with RLS but no policies  
INSERT INTO audit_results
SELECT 
  'SECURITY' as category,
  'RLS enabled but no policies' as issue_type,
  jsonb_agg(jsonb_build_object('table', tablename))
FROM pg_tables t
WHERE schemaname = 'public'
  AND rowsecurity = true
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename);

-- 3. Tables without primary keys
INSERT INTO audit_results
SELECT 
  'DATA_INTEGRITY' as category,
  'No primary key' as issue_type,
  jsonb_agg(jsonb_build_object('table', table_name))
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    WHERE tc.table_name = t.table_name
      AND tc.constraint_type = 'PRIMARY KEY'
  );

-- 4. Tables with updated_at but no trigger
INSERT INTO audit_results
SELECT 
  'PERFORMANCE' as category,
  'Missing updated_at trigger' as issue_type,
  jsonb_agg(jsonb_build_object('table', t.table_name))
FROM information_schema.tables t
WHERE t.table_schema = 'public'
  AND EXISTS (
    SELECT 1 FROM information_schema.columns c
    WHERE c.table_name = t.table_name AND c.column_name = 'updated_at'
  )
  AND NOT EXISTS (
    SELECT 1 FROM pg_trigger tr
    WHERE tr.tgrelid = ('public.' || t.table_name)::regclass
      AND tr.tgname LIKE '%updated_at%'
  );

-- 5. Security Definer functions count
INSERT INTO audit_results
SELECT 
  'SECURITY' as category,
  'Security Definer functions' as issue_type,
  jsonb_build_object(
    'count', COUNT(*),
    'functions', jsonb_agg(proname)
  )
FROM pg_proc p
JOIN pg_namespace n ON p.pronamespace = n.oid
WHERE n.nspname = 'public' AND prosecdef = true;

-- 6. Database size summary
INSERT INTO audit_results
SELECT 
  'SUMMARY' as category,
  'Database size' as issue_type,
  jsonb_build_object(
    'total_tables', COUNT(*),
    'total_size', pg_size_pretty(SUM(pg_total_relation_size('public.'||tablename))::bigint)
  )
FROM pg_tables
WHERE schemaname = 'public';

-- Output all results
SELECT 
  category,
  issue_type,
  CASE 
    WHEN details IS NULL THEN '✅ No issues found'
    ELSE details::text
  END as details
FROM audit_results
ORDER BY category, issue_type;

-- Cleanup
DROP TABLE audit_results;

-- Summary message
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'DATABASE AUDIT COMPLETE';
  RAISE NOTICE 'Review the query results above';
  RAISE NOTICE '========================================';
END $$;


