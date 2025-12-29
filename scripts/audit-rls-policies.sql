-- BrightPath RLS Policy Audit Script
-- Run this to analyze all RLS policies and identify issues

-- ============================================
-- 1. Check if RLS is enabled on all tables
-- ============================================
SELECT 
    schemaname,
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- ============================================
-- 2. List all RLS policies
-- ============================================
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd, policyname;

-- ============================================
-- 3. Find duplicate policies (same table + command)
-- ============================================
SELECT 
    tablename,
    cmd,
    COUNT(*) as policy_count,
    array_agg(policyname) as policy_names
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename, cmd
HAVING COUNT(*) > 1
ORDER BY policy_count DESC;

-- ============================================
-- 4. Find tables WITHOUT RLS enabled
-- ============================================
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = false
ORDER BY tablename;

-- ============================================
-- 5. Find tables WITH RLS but NO policies
-- ============================================
SELECT t.tablename
FROM pg_tables t
WHERE t.schemaname = 'public'
  AND t.rowsecurity = true
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = t.schemaname
      AND p.tablename = t.tablename
  )
ORDER BY t.tablename;

-- ============================================
-- 6. Analyze policy patterns
-- ============================================
SELECT 
    CASE 
        WHEN policyname LIKE '%_select_%' THEN 'SELECT'
        WHEN policyname LIKE '%_insert_%' THEN 'INSERT'
        WHEN policyname LIKE '%_update_%' THEN 'UPDATE'
        WHEN policyname LIKE '%_delete_%' THEN 'DELETE'
        ELSE 'OTHER'
    END as policy_type,
    COUNT(*) as count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY policy_type
ORDER BY count DESC;

-- ============================================
-- 7. Check for problematic signup policies
-- ============================================
SELECT 
    tablename,
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('users', 'user_organizations', 'organizations')
  AND (
    policyname LIKE '%signup%' OR
    policyname LIKE '%onboarding%' OR
    policyname LIKE '%public%'
  )
ORDER BY tablename;

-- ============================================
-- 8. Verify tenant isolation policies
-- ============================================
SELECT 
    tablename,
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    qual LIKE '%organization_id%' OR
    qual LIKE '%tenant_id%'
  )
ORDER BY tablename, cmd;

-- ============================================
-- 9. Find policies using auth.uid()
-- ============================================
SELECT 
    tablename,
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    qual LIKE '%auth.uid()%' OR
    with_check LIKE '%auth.uid()%'
  )
ORDER BY tablename;

-- ============================================
-- 10. Summary Statistics
-- ============================================
SELECT 
    'Total Tables' as metric,
    COUNT(DISTINCT tablename)::text as value
FROM pg_tables
WHERE schemaname = 'public'

UNION ALL

SELECT 
    'Tables with RLS Enabled',
    COUNT(DISTINCT tablename)::text
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = true

UNION ALL

SELECT 
    'Total RLS Policies',
    COUNT(*)::text
FROM pg_policies
WHERE schemaname = 'public'

UNION ALL

SELECT 
    'Tables with Duplicate Policies',
    COUNT(DISTINCT tablename)::text
FROM (
    SELECT tablename, cmd
    FROM pg_policies
    WHERE schemaname = 'public'
    GROUP BY tablename, cmd
    HAVING COUNT(*) > 1
) duplicates;
