-- =====================================================
-- Migration #32: Fix All Security & Performance Issues
-- =====================================================
-- Fixes identified by database_health_audit view
-- =====================================================

-- =====================================================
-- PART 1: ENABLE RLS ON ALL PUBLIC TABLES
-- =====================================================

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT tablename 
    FROM pg_tables 
    WHERE schemaname = 'public' 
      AND rowsecurity = false
      AND tablename NOT LIKE 'pg_%'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.tablename);
    RAISE NOTICE 'Enabled RLS on: %', r.tablename;
  END LOOP;
END $$;

-- =====================================================
-- PART 2: ADD MISSING RLS POLICIES
-- =====================================================

-- Helper function to create tenant isolation policies
CREATE OR REPLACE FUNCTION create_tenant_isolation_policy(p_table_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
  -- Check if table has tenant_id column
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = p_table_name
      AND column_name = 'tenant_id'
  ) THEN
    -- Create tenant isolation policy
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()))',
      p_table_name || '_tenant_isolation',
      p_table_name
    );
    RAISE NOTICE 'Created tenant isolation policy for: %', p_table_name;
  
  -- Check if table has user_id column (user-specific data)
  ELSIF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = p_table_name
      AND column_name = 'user_id'
  ) THEN
    -- Create user isolation policy
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL USING (user_id = auth.uid())',
      p_table_name || '_user_isolation',
      p_table_name
    );
    RAISE NOTICE 'Created user isolation policy for: %', p_table_name;
  
  ELSE
    -- Generic public read policy for lookup tables
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT USING (true)',
      p_table_name || '_public_read',
      p_table_name
    );
    RAISE NOTICE 'Created public read policy for: %', p_table_name;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN
    RAISE NOTICE 'Policy already exists for: %', p_table_name;
  WHEN OTHERS THEN
    RAISE WARNING 'Could not create policy for %: %', p_table_name, SQLERRM;
END;
$$;

-- Apply policies to all tables missing them
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT tablename
    FROM pg_tables t
    WHERE schemaname = 'public'
      AND rowsecurity = true
      AND NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = t.tablename)
  LOOP
    PERFORM create_tenant_isolation_policy(r.tablename);
  END LOOP;
END $$;

-- =====================================================
-- PART 3: ADD UPDATED_AT TRIGGERS
-- =====================================================

-- Ensure trigger function exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers to all tables with updated_at column
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT t.table_name
    FROM information_schema.tables t
    WHERE t.table_schema = 'public'
      AND t.table_type = 'BASE TABLE'
      AND EXISTS (
        SELECT 1 FROM information_schema.columns c
        WHERE c.table_schema = t.table_schema
          AND c.table_name = t.table_name
          AND c.column_name = 'updated_at'
      )
      AND NOT EXISTS (
        SELECT 1 FROM pg_trigger tr
        WHERE tr.tgrelid = ('public.' || t.table_name)::regclass
          AND tr.tgname LIKE '%updated_at%'
      )
  LOOP
    EXECUTE format(
      'CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()',
      r.table_name,
      r.table_name
    );
    RAISE NOTICE 'Created updated_at trigger for: %', r.table_name;
  END LOOP;
END $$;

-- =====================================================
-- PART 4: ADD PERFORMANCE INDEXES
-- =====================================================

-- Index on tenant_id for all tables (critical for multi-tenancy)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'tenant_id'
      AND NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = table_name
          AND indexname LIKE '%tenant_id%'
      )
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_tenant_id ON %I(tenant_id)', r.table_name, r.table_name);
    RAISE NOTICE 'Created tenant_id index on: %', r.table_name;
  END LOOP;
END $$;

-- Index on user_id for user-specific tables
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'user_id'
      AND NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = table_name
          AND indexname LIKE '%user_id%'
      )
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_user_id ON %I(user_id)', r.table_name, r.table_name);
    RAISE NOTICE 'Created user_id index on: %', r.table_name;
  END LOOP;
END $$;

-- Index on created_at for time-based queries
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT table_name
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'created_at'
      AND NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename = table_name
          AND indexname LIKE '%created_at%'
      )
  LOOP
    EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_created_at ON %I(created_at DESC)', r.table_name, r.table_name);
    RAISE NOTICE 'Created created_at index on: %', r.table_name;
  END LOOP;
END $$;

-- =====================================================
-- PART 5: CLEANUP
-- =====================================================

-- Drop the helper function (no longer needed)
DROP FUNCTION IF EXISTS create_tenant_isolation_policy(TEXT);

-- Final summary
DO $$
DECLARE
  rls_count INTEGER;
  policy_count INTEGER;
  trigger_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO rls_count FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true;
  SELECT COUNT(DISTINCT tablename) INTO policy_count FROM pg_policies WHERE schemaname = 'public';
  SELECT COUNT(*) INTO trigger_count FROM pg_trigger WHERE tgname LIKE '%updated_at%';
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'SECURITY & PERFORMANCE FIX COMPLETE';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Tables with RLS enabled: %', rls_count;
  RAISE NOTICE 'Tables with RLS policies: %', policy_count;
  RAISE NOTICE 'Updated_at triggers: %', trigger_count;
  RAISE NOTICE '========================================';
END $$;


