-- =====================================================
-- Migration #31: Create Permanent Audit View
-- =====================================================

-- Create a view that shows all database health issues
CREATE OR REPLACE VIEW database_health_audit AS

-- Tables without RLS
SELECT 
  'SECURITY' as category,
  'HIGH' as severity,
  'Tables without RLS' as issue,
  tablename as affected_object,
  'Enable RLS: ALTER TABLE ' || tablename || ' ENABLE ROW LEVEL SECURITY;' as fix
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false

UNION ALL

-- Tables with RLS but no policies
SELECT 
  'SECURITY',
  'HIGH',
  'RLS enabled but no policies',
  tablename,
  'Add RLS policy for table: ' || tablename
FROM pg_tables t
WHERE schemaname = 'public'
  AND rowsecurity = true
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename)

UNION ALL

-- Tables without primary keys
SELECT 
  'DATA_INTEGRITY',
  'MEDIUM',
  'No primary key',
  table_name,
  'Add primary key to: ' || table_name
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    WHERE tc.table_name = t.table_name AND tc.constraint_type = 'PRIMARY KEY'
  )

UNION ALL

-- Missing updated_at triggers
SELECT 
  'PERFORMANCE',
  'LOW',
  'Missing updated_at trigger',
  t.table_name,
  'Add trigger: CREATE TRIGGER update_' || t.table_name || '_updated_at...'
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

-- Query the view and show summary
SELECT 
  category,
  severity,
  issue,
  COUNT(*) as affected_count,
  string_agg(affected_object, ', ') as objects
FROM database_health_audit
GROUP BY category, severity, issue
ORDER BY 
  CASE category
    WHEN 'SECURITY' THEN 1
    WHEN 'DATA_INTEGRITY' THEN 2
    WHEN 'PERFORMANCE' THEN 3
  END,
  CASE severity
    WHEN 'HIGH' THEN 1
    WHEN 'MEDIUM' THEN 2
    WHEN 'LOW' THEN 3
  END;


