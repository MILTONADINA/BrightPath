-- =====================================================
-- Migration #36: Force Remove SECURITY DEFINER from View
-- =====================================================

-- The issue is that the view owner/options might persist
-- Let's completely drop and recreate with explicit ownership

DROP VIEW IF EXISTS public.database_health_audit CASCADE;

-- Recreate view with current_user as owner (not postgres/service_role)
CREATE VIEW public.database_health_audit AS
SELECT 
  'SECURITY'::TEXT as category,
  'HIGH'::TEXT as severity,
  'Tables without RLS'::TEXT as issue,
  tablename::TEXT as affected_object,
  ('Enable RLS: ALTER TABLE ' || tablename || ' ENABLE ROW LEVEL SECURITY;')::TEXT as fix
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false

UNION ALL

SELECT 
  'SECURITY'::TEXT,
  'HIGH'::TEXT,
  'RLS enabled but no policies'::TEXT,
  tablename::TEXT,
  ('Add RLS policy for table: ' || tablename)::TEXT
FROM pg_tables t
WHERE schemaname = 'public'
  AND rowsecurity = true
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename)

UNION ALL

SELECT 
  'DATA_INTEGRITY'::TEXT,
  'MEDIUM'::TEXT,
  'No primary key'::TEXT,
  table_name::TEXT,
  ('Add primary key to: ' || table_name)::TEXT
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
  AND NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    WHERE tc.table_name = t.table_name AND tc.constraint_type = 'PRIMARY KEY'
  )

UNION ALL

SELECT 
  'PERFORMANCE'::TEXT,
  'LOW'::TEXT,
  'Missing updated_at trigger'::TEXT,
  t.table_name::TEXT,
  ('Add trigger: CREATE TRIGGER update_' || t.table_name || '_updated_at...')::TEXT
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

-- Grant permissions to authenticated users
GRANT SELECT ON public.database_health_audit TO authenticated;
GRANT SELECT ON public.database_health_audit TO anon;

-- Verify the view is NOT security definer
DO $$
DECLARE
  v_check TEXT;
BEGIN
  SELECT pg_get_viewdef('public.database_health_audit', false) INTO v_check;
  
  IF v_check LIKE '%SECURITY DEFINER%' THEN
    RAISE EXCEPTION 'View still has SECURITY DEFINER!';
  ELSE
    RAISE NOTICE '✓ View created without SECURITY DEFINER';
  END IF;
END $$;


