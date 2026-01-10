-- Migration: Add finance, hod, and platform_admin roles to test user
-- Purpose: Enable testing of Finance, HOD, and Platform Admin dashboards

DO $$
DECLARE
    v_user_id UUID;
    v_school_id UUID;
BEGIN
    -- 1. Find the test user
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = 'qatest.fresh001@brightpath.test'
    LIMIT 1;
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'Test user not found, skipping role assignment';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Found test user: %', v_user_id;
    
    -- 2. Get their school_id from existing roles
    SELECT school_id INTO v_school_id
    FROM user_roles
    WHERE user_id = v_user_id
    AND school_id IS NOT NULL
    LIMIT 1;
    
    RAISE NOTICE 'Found school_id: %', v_school_id;
    
    -- 3. Add finance role
    INSERT INTO user_roles (user_id, role, school_id)
    VALUES (v_user_id, 'finance', v_school_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Added finance role';
    
    -- 4. Add hod role
    INSERT INTO user_roles (user_id, role, school_id)
    VALUES (v_user_id, 'hod', v_school_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Added hod role';
    
    -- 5. Add platform_admin role (no school_id needed)
    INSERT INTO user_roles (user_id, role, school_id)
    VALUES (v_user_id, 'platform_admin', v_school_id)
    ON CONFLICT DO NOTHING;
    RAISE NOTICE 'Added platform_admin role';
    
    -- Log final roles
    RAISE NOTICE 'User now has roles: %', (
        SELECT array_agg(role)
        FROM user_roles
        WHERE user_id = v_user_id
    );
END $$;
