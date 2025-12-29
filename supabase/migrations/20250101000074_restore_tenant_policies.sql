-- =====================================================
-- Migration #74: Restore All Tenant-Based RLS Policies
-- =====================================================
-- Cleanup was too aggressive - restore all tenant policies

-- Ensure helper function exists
CREATE OR REPLACE FUNCTION get_user_tenants()
RETURNS SETOF UUID AS $$
BEGIN
    -- Simply return distinct tenant_ids from user_roles
    -- This works regardless of role_id vs role column, assuming tenant_id exists on user_roles (which it does)
    RETURN QUERY
    SELECT DISTINCT tenant_id
    FROM user_roles
    WHERE user_id = (SELECT auth.uid()) AND tenant_id IS NOT NULL;
    
    -- Fallback/Append from users table if needed (legacy)?
    RETURN QUERY
    SELECT DISTINCT tenant_id
    FROM users
    WHERE id = (SELECT auth.uid()) AND tenant_id IS NOT NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- Core identity tables with custom policies
CREATE POLICY tenants_policy ON tenants FOR ALL 
  USING (id IN (SELECT * FROM get_user_tenants()));

CREATE POLICY organizations_policy ON organizations FOR ALL 
  USING (tenant_id IN (SELECT * FROM get_user_tenants()));

CREATE POLICY users_policy ON users FOR ALL 
  USING (id = (SELECT auth.uid()) OR tenant_id IN (SELECT * FROM get_user_tenants()));

CREATE POLICY role_permissions_policy ON role_permissions FOR SELECT USING (true);

CREATE POLICY permissions_policy ON permissions FOR SELECT USING (true);

-- Standard tenant policy for all tables with tenant_id
DO $$
DECLARE
    tbl text;
    has_tenant_col boolean;
    special_tables text[] := ARRAY[
        'tenants', 'organizations', 'users', 'roles', 'permissions', 
        'user_roles', 'role_permissions', 'subscription_plans', 
        'notifications', 'message_recipients', 'onboarding_state',
        'profiles', 'user_identity', 'user_invitations_v2'
    ];
BEGIN
    FOR tbl IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename NOT LIKE 'pg_%'
        AND tablename != 'schema_migrations'
        AND NOT (tablename = ANY(special_tables))
    LOOP
        SELECT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = tbl 
            AND column_name = 'tenant_id'
        ) INTO has_tenant_col;
        
        IF has_tenant_col THEN
            -- Drop if exists first
            EXECUTE format('DROP POLICY IF EXISTS %I_tenant_policy ON %I', tbl, tbl);
            EXECUTE format('
                CREATE POLICY %I_tenant_policy ON %I
                FOR ALL
                USING (tenant_id IN (SELECT * FROM get_user_tenants()))
                WITH CHECK (tenant_id IN (SELECT * FROM get_user_tenants()))
            ', tbl, tbl);
            RAISE NOTICE 'Created tenant policy for: %', tbl;
        ELSE
            -- Drop if exists first
            EXECUTE format('DROP POLICY IF EXISTS %I_authenticated_policy ON %I', tbl, tbl);
            EXECUTE format('
                CREATE POLICY %I_authenticated_policy ON %I
                FOR ALL TO authenticated
                USING (true) WITH CHECK (true)
            ', tbl, tbl);
            RAISE NOTICE 'Created authenticated policy for: % (no tenant_id)', tbl;
        END IF;
    END LOOP;
END $$;

-- Special tables that already have custom policies (skip them)
-- notifications, user_roles, onboarding_state, profiles, user_identity, user_invitations_v2

-- Final status
DO $$
DECLARE
    total_tables INTEGER;
    tables_with_policies INTEGER;
    tables_without_policies INTEGER;
BEGIN    
    SELECT COUNT(*) INTO total_tables
    FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename NOT LIKE 'pg_%'
    AND tablename != 'schema_migrations';
    
    SELECT COUNT(DISTINCT tablename) INTO tables_with_policies
    FROM pg_policies
    WHERE schemaname = 'public';
    
    tables_without_policies := total_tables - tables_with_policies;
    
    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '    RLS POLICIES RESTORED';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE 'Total tables: %', total_tables;
    RAISE NOTICE 'Tables with policies: %', tables_with_policies;
    RAISE NOTICE 'Tables without policies: %', tables_without_policies;
    RAISE NOTICE '═══════════════════════════════════════';
    
    IF tables_without_policies = 0 THEN
        RAISE NOTICE '✓✓✓ SUCCESS! All tables have RLS policies!';
    ELSE
        RAISE WARNING 'Still missing policies on % tables', tables_without_policies;
    END IF;
END $$;


