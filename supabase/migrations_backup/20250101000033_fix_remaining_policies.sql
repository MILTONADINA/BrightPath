-- =====================================================
-- Migration #33: Fix Remaining Security Issues
-- =====================================================
-- Add RLS policies to all tables that still need them
-- =====================================================

-- Get list of tables with RLS but no policies and create appropriate policies
DO $$
DECLARE
  r RECORD;
  v_has_tenant_id BOOLEAN;
  v_has_user_id BOOLEAN;
BEGIN
  FOR r IN
    SELECT t.tablename
    FROM pg_tables t
    WHERE t.schemaname = 'public'
      AND t.rowsecurity = true
      AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename)
  LOOP
    -- Check which columns exist
    SELECT 
      EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = r.tablename AND column_name = 'tenant_id'),
      EXISTS(SELECT 1 FROM information_schema.columns WHERE table_name = r.tablename AND column_name = 'user_id')
    INTO v_has_tenant_id, v_has_user_id;
    
    BEGIN
      IF v_has_tenant_id THEN
        -- Tenant isolation policy
        EXECUTE format(
          'CREATE POLICY %I ON %I FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()))',
          r.tablename || '_tenant_policy',
          r.tablename
        );
        RAISE NOTICE 'Created tenant policy for: %', r.tablename;
        
      ELSIF v_has_user_id THEN
        -- User isolation policy
        EXECUTE format(
          'CREATE POLICY %I ON %I FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
          r.tablename || '_user_policy',
          r.tablename
        );
        RAISE NOTICE 'Created user policy for: %', r.tablename;
        
      ELSE
        -- Public access (for lookup/reference tables)
        EXECUTE format(
          'CREATE POLICY %I ON %I FOR SELECT USING (true)',
          r.tablename || '_public_policy',
          r.tablename
        );
        RAISE NOTICE 'Created public read policy for: %', r.tablename;
      END IF;
    EXCEPTION
      WHEN duplicate_object THEN
        RAISE NOTICE 'Policy already exists for: %', r.tablename;
      WHEN OTHERS THEN
        RAISE WARNING 'Failed to create policy for %: %', r.tablename, SQLERRM;
    END;
  END LOOP;
END $$;

-- Summary
DO $$
DECLARE
  tables_with_rls INTEGER;
  tables_with_policies INTEGER;
  tables_without_policies INTEGER;
BEGIN
  SELECT COUNT(*) INTO tables_with_rls FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true;
  SELECT COUNT(DISTINCT tablename) INTO tables_with_policies FROM pg_policies WHERE schemaname = 'public';
  tables_without_policies := tables_with_rls - tables_with_policies;
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Tables with RLS: %', tables_with_rls;
  RAISE NOTICE 'Tables with policies: %', tables_with_policies;
  RAISE NOTICE 'Tables still needing policies: %', tables_without_policies;
  RAISE NOTICE '========================================';
END $$;


