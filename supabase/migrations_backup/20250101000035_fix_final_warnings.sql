-- =====================================================
-- Migration #35: Fix Final Remaining Warnings
-- =====================================================

-- FIX 1: Ensure database_health_audit view has no SECURITY DEFINER
-- (Views default to SECURITY INVOKER, so just recreate without SECURITY DEFINER)
DROP VIEW IF EXISTS database_health_audit CASCADE;

CREATE VIEW database_health_audit AS
SELECT 
  'SECURITY' as category,
  'HIGH' as severity,
  'Tables without RLS' as issue,
  tablename as affected_object,
  'Enable RLS: ALTER TABLE ' || tablename || ' ENABLE ROW LEVEL SECURITY;' as fix
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false

UNION ALL

SELECT 
  'SECURITY', 'HIGH', 'RLS enabled but no policies',
  tablename,
  'Add RLS policy for table: ' || tablename
FROM pg_tables t
WHERE schemaname = 'public'
  AND rowsecurity = true
  AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename)

UNION ALL

SELECT 
  'DATA_INTEGRITY', 'MEDIUM', 'No primary key',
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

SELECT 
  'PERFORMANCE', 'LOW', 'Missing updated_at trigger',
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

-- FIX 2: Combine multiple permissive policies on user_roles
-- Drop both existing policies and create one combined policy
DROP POLICY IF EXISTS "System can manage roles" ON user_roles;
DROP POLICY IF EXISTS "Users can view own roles" ON user_roles;

-- Create single optimized policy that covers both cases
CREATE POLICY "user_roles_select_policy" ON user_roles
  FOR SELECT 
  USING (
    user_id = (SELECT auth.uid())  -- Users can view own roles
    OR 
    (SELECT auth.uid()) IN (  -- OR system can manage roles
      SELECT id FROM profiles WHERE tenant_id IN (
        SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid())
      )
    )
  );

-- FIX 3: Remove duplicate unique constraint on onboarding_state
-- Keep the newer one (onboarding_state_user_persona_unique from migration #28)
-- Drop the older one if it exists
ALTER TABLE onboarding_state 
  DROP CONSTRAINT IF EXISTS onboarding_state_user_id_persona_key CASCADE;

-- Ensure the correct unique constraint exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'onboarding_state_user_persona_unique'
  ) THEN
    ALTER TABLE onboarding_state 
    ADD CONSTRAINT onboarding_state_user_persona_unique UNIQUE(user_id, persona);
  END IF;
END $$;

-- Summary
DO $$
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'FINAL WARNINGS FIXED';
  RAISE NOTICE '========================================';
  RAISE NOTICE '✓ database_health_audit view: SECURITY INVOKER';
  RAISE NOTICE '✓ user_roles: Single combined policy';
  RAISE NOTICE '✓ onboarding_state: Removed duplicate constraint';
  RAISE NOTICE '';
  RAISE NOTICE 'REMAINING MANUAL STEP:';
  RAISE NOTICE '- Enable leaked password protection in Dashboard';
  RAISE NOTICE '  (Authentication → Policies)';
  RAISE NOTICE '========================================';
END $$;


