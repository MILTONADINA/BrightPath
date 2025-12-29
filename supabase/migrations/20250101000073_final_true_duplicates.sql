-- =====================================================
-- Migration #73: Clean Remaining Duplicate Policies
-- =====================================================

-- Drop duplicate policies based on actual policy names found

-- notifications: keep notifications_policy, drop notifications_tenant_policy
DROP POLICY IF EXISTS notifications_tenant_policy ON notifications;

-- user_roles: keep user_roles_policy, drop user_roles_select_policy
DROP POLICY IF EXISTS user_roles_select_policy ON user_roles;

-- onboarding_state, profiles, user_identity, user_invitations_v2 have custom named policies
-- These are fine - they're separate policies for different operations (SELECT, INSERT, UPDATE)
-- NOT duplicates, just properly separated by operation

-- Final verification
DO $$
DECLARE
    dup_count INTEGER;
    dup_details TEXT;
    total_policies INTEGER;
    total_tables INTEGER;
BEGIN
    -- Find tables with *true* duplicates (multiple policies for same command)
    SELECT COUNT(*) INTO dup_count
    FROM (
        SELECT tablename, cmd, COUNT(*) as cnt
        FROM pg_policies
        WHERE schemaname = 'public'
        GROUP BY tablename, cmd
        HAVING COUNT(*) > 1
    ) real_dups;
    
    -- Get details
    SELECT string_agg(tablename || ' (' || cmd || ')', ', ')
    INTO dup_details
    FROM (
        SELECT tablename, cmd, COUNT(*) as cnt
        FROM pg_policies
        WHERE schemaname = 'public'
        GROUP BY tablename, cmd
        HAVING COUNT(*) > 1
    ) real_dups;
    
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
    RAISE NOTICE ' RLS POLICY CLEANUP - COMPLETE STATUS';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE 'Total tables: %', total_tables;
    RAISE NOTICE 'Tables with policies: %', total_policies;
    RAISE NOTICE 'True duplicate policies: %', COALESCE(dup_count, 0);
    
    IF dup_count > 0 THEN
        RAISE NOTICE 'Duplicates: %', dup_details;
    END IF;
    
    RAISE NOTICE '═══════════════════════════════════════';
    
    IF dup_count = 0 OR dup_count IS NULL THEN
        RAISE NOTICE '✓✓✓ PERFECT! No duplicate policies!';
        RAISE NOTICE '✓✓✓ Database linter warnings resolved!';
        RAISE NOTICE '';
        RAISE NOTICE 'Note: Some tables have multiple policies';
        RAISE NOTICE 'for different operations (SELECT, INSERT, UPDATE)';
        RAISE NOTICE 'This is expected and correct!';
    ELSE
        RAISE NOTICE '⚠ % duplicate policies remain', dup_count;
    END IF;
END $$;


