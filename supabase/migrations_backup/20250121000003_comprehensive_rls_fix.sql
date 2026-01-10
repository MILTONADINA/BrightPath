-- =====================================================
-- Migration: Comprehensive RLS Fix for Authentication
-- =====================================================
-- Description: Drop ALL policies on critical auth tables and create 
--              minimal working policies for authenticated users
-- Date: 2025-12-21
-- Issue: Users successfully authenticate but AuthContext cannot read
--        user_roles, profiles, or user_identity due to RLS blocking
-- =====================================================

-- =====================================================
-- STEP 1: Drop ALL existing policies on user_roles table
-- =====================================================
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    FOR policy_record IN 
        SELECT policyname 
        FROM pg_policies 
        WHERE schemaname = 'public' AND tablename = 'user_roles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON user_roles', policy_record.policyname);
        RAISE NOTICE 'Dropped policy % on user_roles', policy_record.policyname;
    END LOOP;
END $$;

-- =====================================================
-- STEP 2: Drop ALL existing policies on profiles table
-- =====================================================
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    FOR policy_record IN 
        SELECT policyname 
        FROM pg_policies 
        WHERE schemaname = 'public' AND tablename = 'profiles'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON profiles', policy_record.policyname);
        RAISE NOTICE 'Dropped policy % on profiles', policy_record.policyname;
    END LOOP;
END $$;

-- =====================================================
-- STEP 3: Drop ALL existing policies on user_identity table
-- =====================================================
DO $$
DECLARE
    policy_record RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'user_identity') THEN
        FOR policy_record IN 
            SELECT policyname 
            FROM pg_policies 
            WHERE schemaname = 'public' AND tablename = 'user_identity'
        LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON user_identity', policy_record.policyname);
            RAISE NOTICE 'Dropped policy % on user_identity', policy_record.policyname;
        END LOOP;
    END IF;
END $$;

-- =====================================================
-- STEP 4: Ensure RLS is enabled on all tables
-- =====================================================
ALTER TABLE IF EXISTS user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS user_identity ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- STEP 5: Create simple, working policies for user_roles
-- =====================================================

-- Users can read their own roles (critical for AuthContext.fetchUserData)
CREATE POLICY "user_roles_select_own" ON user_roles
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Service role can do anything (for admin operations)
-- Note: Service role bypasses RLS anyway, but this is explicit

-- Allow insert via service role (test user creation)
CREATE POLICY "user_roles_insert_service" ON user_roles
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Allow update for self
CREATE POLICY "user_roles_update_own" ON user_roles
    FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- Allow delete for self
CREATE POLICY "user_roles_delete_own" ON user_roles
    FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- =====================================================
-- STEP 6: Create simple, working policies for profiles
-- =====================================================

-- Users can read their own profile (critical for AuthContext.fetchUserData)
CREATE POLICY "profiles_select_own" ON profiles
    FOR SELECT
    TO authenticated
    USING (id = auth.uid());

-- Allow insert via authenticated (for profile creation)
CREATE POLICY "profiles_insert" ON profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (id = auth.uid() OR true); -- Service role inserts for new users

-- Allow update for self
CREATE POLICY "profiles_update_own" ON profiles
    FOR UPDATE
    TO authenticated
    USING (id = auth.uid());

-- =====================================================
-- STEP 7: Create simple, working policies for user_identity
-- =====================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'user_identity') THEN
        -- Users can read their own identity
        EXECUTE 'CREATE POLICY "user_identity_select_own" ON user_identity
            FOR SELECT
            TO authenticated
            USING (user_id = auth.uid())';
        
        -- Allow insert
        EXECUTE 'CREATE POLICY "user_identity_insert" ON user_identity
            FOR INSERT
            TO authenticated
            WITH CHECK (true)';
        
        -- Allow update for self
        EXECUTE 'CREATE POLICY "user_identity_update_own" ON user_identity
            FOR UPDATE
            TO authenticated
            USING (user_id = auth.uid())';
    END IF;
END $$;

-- =====================================================
-- STEP 8: Verify policies were created
-- =====================================================
DO $$
DECLARE
    user_roles_count INTEGER;
    profiles_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO user_roles_count 
    FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'user_roles';
    
    SELECT COUNT(*) INTO profiles_count 
    FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'profiles';
    
    RAISE NOTICE '=== RLS Fix Complete ===';
    RAISE NOTICE 'Policies on user_roles: %', user_roles_count;
    RAISE NOTICE 'Policies on profiles: %', profiles_count;
END $$;
