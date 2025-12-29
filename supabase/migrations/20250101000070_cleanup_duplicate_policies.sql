-- =====================================================
-- Migration #70: Cleanup Duplicate RLS Policies
-- =====================================================
-- Removes old permissive policies that conflict with new tenant policies
-- Fixes performance warnings from Supabase linter

-- Drop all old authenticated policies from migration #64
DO $$
DECLARE
    tbl text;
    policy_name text;
BEGIN
    RAISE NOTICE 'Cleaning up duplicate RLS policies...';
    
    -- Drop *_authenticated_policy for tables that have *_tenant_policy
    FOR tbl IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public'
        AND tablename NOT LIKE 'pg_%'
    LOOP
        -- Drop old authenticated policy if it exists
        policy_name := tbl || '_authenticated_policy';
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, tbl);
        
        -- Drop old public policy if it exists  
        policy_name := tbl || '_public_policy';
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, tbl);
        
        -- Drop old bypass policies
        policy_name := 'bypass_rls_' || substring(tbl from 1 for 20);
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, tbl);
        
        -- Drop old tenant_isolation policies
        policy_name := tbl || '_tenant_isolation';
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', policy_name, tbl);
    END LOOP;
    
    RAISE NOTICE 'Dropped duplicate permissive policies';
END $$;

-- Optimize auth function calls - wrap in SELECT for better performance
-- Fix message_recipients policy
DROP POLICY IF EXISTS message_recipients_policy ON message_recipients;
CREATE POLICY message_recipients_policy ON message_recipients 
  FOR ALL 
  USING (recipient_id = (SELECT auth.uid()));

-- Optimize notifications policy
DROP POLICY IF EXISTS notifications_policy ON notifications;
CREATE POLICY notifications_policy ON notifications 
  FOR ALL 
  USING (user_id = (SELECT auth.uid())) 
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Optimize user_roles policy
DROP POLICY IF EXISTS user_roles_policy ON user_roles;
CREATE POLICY user_roles_policy ON user_roles 
  FOR ALL 
  USING (user_id = (SELECT auth.uid()));

-- Verify cleanup
DO $$
DECLARE
    duplicate_count INTEGER;
    total_policies INTEGER;
    total_tables INTEGER;
BEGIN
    -- Count policies per table
    SELECT COUNT(*) INTO duplicate_count
    FROM (
        SELECT tablename, COUNT(*) as policy_count
        FROM pg_policies
        WHERE schemaname = 'public'
        GROUP BY tablename
        HAVING COUNT(*) > 1
    ) duplicates;
    
    SELECT COUNT(DISTINCT tablename) INTO total_policies
    FROM pg_policies
    WHERE schemaname = 'public';
    
    SELECT COUNT(*) INTO total_tables
    FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename NOT LIKE 'pg_%'
    AND tablename != 'schema_migrations';
    
    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '      RLS POLICY CLEANUP COMPLETE      ';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE 'Total tables: %', total_tables;
    RAISE NOTICE 'Tables with policies: %', total_policies;
    RAISE NOTICE 'Tables with multiple policies: %', duplicate_count;
    RAISE NOTICE '═══════════════════════════════════════';
    
    IF duplicate_count = 0 THEN
        RAISE NOTICE '✓ No duplicate policies detected!';
    ELSE
        RAISE NOTICE '⚠ % tables still have multiple policies', duplicate_count;
    END IF;
END $$;


