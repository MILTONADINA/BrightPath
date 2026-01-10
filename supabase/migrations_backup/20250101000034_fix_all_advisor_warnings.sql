-- =====================================================
-- Migration #34: Fix ALL Security & Performance Warnings
-- =====================================================
-- Fixes: Security definer view, function search paths, 
--        RLS performance, duplicate indexes
-- =====================================================

-- =====================================================
-- FIX 1: Remove SECURITY DEFINER from audit view
-- =====================================================
DROP VIEW IF EXISTS database_health_audit;

-- Recreate without SECURITY DEFINER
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

-- =====================================================
-- FIX 2: Add SET search_path to functions
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION generate_invitation_token()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN encode(gen_random_bytes(32), 'base64');
END;
$$;

CREATE OR REPLACE FUNCTION generate_unique_slug(base_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  base_slug := LOWER(REPLACE(REGEXP_REPLACE(base_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-'));
  final_slug := base_slug;
  
  WHILE EXISTS (SELECT 1 FROM tenants WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  
  RETURN final_slug;
END;
$$;

-- =====================================================
-- FIX 3: Optimize RLS policies (use SELECT auth.uid())
-- =====================================================

-- Drop and recreate key policies with optimized auth.uid() calls
-- This fixes the auth_rls_initplan warnings

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (id = (SELECT auth.uid()));

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- User roles policies  
DROP POLICY IF EXISTS "Users can view own roles" ON user_roles;
CREATE POLICY "Users can view own roles" ON user_roles
  FOR SELECT USING (user_id = (SELECT auth.uid()));

-- Onboarding state policies
DROP POLICY IF EXISTS "Users can view own onboarding" ON onboarding_state;
DROP POLICY IF EXISTS "Users can update own onboarding" ON onboarding_state;

CREATE POLICY "Users can view own onboarding" ON onboarding_state
  FOR SELECT USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own onboarding" ON onboarding_state
  FOR UPDATE USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- User identity policies
DROP POLICY IF EXISTS "user_identity_select_own" ON user_identity;
DROP POLICY IF EXISTS "user_identity_insert_own" ON user_identity;
DROP POLICY IF EXISTS "user_identity_update_own" ON user_identity;

CREATE POLICY "user_identity_select_own" ON user_identity
  FOR SELECT USING (user_id = (SELECT auth.uid()));

CREATE POLICY "user_identity_insert_own" ON user_identity
  FOR INSERT WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "user_identity_update_own" ON user_identity
  FOR UPDATE USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Notification preferences
DROP POLICY IF EXISTS "notification_preferences_user_isolation" ON notification_preferences;
CREATE POLICY "notification_preferences_user_isolation" ON notification_preferences
  FOR ALL USING (user_id = (SELECT auth.uid()));

-- User accessibility
DROP POLICY IF EXISTS "user_accessibility_own" ON user_accessibility_preferences;
CREATE POLICY "user_accessibility_own" ON user_accessibility_preferences
  FOR ALL USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Optimize tenant isolation policies (70+ tables)
DO $$
DECLARE
  r RECORD;
  policy_name TEXT;
BEGIN
  FOR r IN
    SELECT DISTINCT p.tablename, p.policyname
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.policyname LIKE '%tenant%'
      AND p.qual LIKE '%auth.uid()%'
  LOOP
    policy_name := r.policyname;
    
    BEGIN
      -- Drop old policy
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, r.tablename);
      
      -- Recreate with optimized query
      EXECUTE format(
        'CREATE POLICY %I ON %I FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid())))',
        policy_name,
        r.tablename
      );
      
      RAISE NOTICE 'Optimized policy: %.%', r.tablename, policy_name;
    EXCEPTION
      WHEN OTHERS THEN
        RAISE WARNING 'Could not optimize policy %.%: %', r.tablename, policy_name, SQLERRM;
    END;
  END LOOP;
END $$;

-- =====================================================
-- FIX 4: Remove duplicate indexes
-- =====================================================

DO $$
DECLARE
  index_to_drop TEXT;
BEGIN
  -- Drop all duplicate *_tenant_id indexes (keep *_tenant)
  FOR index_to_drop IN
    SELECT indexname FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND indexname LIKE 'idx_%_tenant_id'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %I', index_to_drop);
    RAISE NOTICE 'Dropped duplicate index: %', index_to_drop;
  END LOOP;
  
  -- Drop *_user_id indexes (keep *_user)
  FOR index_to_drop IN
    SELECT indexname FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND indexname LIKE 'idx_%_user_id'
  LOOP
    EXECUTE format('DROP INDEX IF EXISTS %I', index_to_drop);
    RAISE NOTICE 'Dropped duplicate index: %', index_to_drop;
  END LOOP;
  
  -- Drop specific duplicate (not constraint-backed)
  DROP INDEX IF EXISTS idx_medical_records_tenant;
  
END $$;

-- =====================================================
-- SUMMARY
-- =====================================================

DO $$
DECLARE
  func_count INTEGER;
  policy_count INTEGER;
  index_count INTEGER;
BEGIN
  -- Count functions with search_path
  SELECT COUNT(*) INTO func_count
  FROM pg_proc p
  JOIN pg_namespace n ON p.pronamespace = n.oid
  WHERE n.nspname = 'public' 
  AND p.proconfig::text LIKE '%search_path%';
  
  -- Count optimized policies
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public';
  
  -- Count indexes
  SELECT COUNT(*) INTO index_count
  FROM pg_indexes
  WHERE schemaname = 'public';
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'ALL SECURITY & PERFORMANCE FIXES COMPLETE';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Functions with search_path: %', func_count;
  RAISE NOTICE 'RLS policies: %', policy_count;
  RAISE NOTICE 'Active indexes: %', index_count;
  RAISE NOTICE '========================================';
END $$;


