-- Migration: Add Admin role to test user for dashboard testing
-- This adds the 'admin' role to the existing test user so we can verify Admin dashboard
-- Note: This is for testing purposes only

-- Find the test user and add admin role
DO $$
DECLARE
    v_user_id UUID;
    v_org_id UUID;
    v_tenant_id UUID;
    v_existing_count INTEGER;
BEGIN
    -- Get the test user by email pattern
    SELECT id INTO v_user_id 
    FROM auth.users 
    WHERE email LIKE '%qatest%' OR email LIKE '%test%'
    ORDER BY created_at DESC
    LIMIT 1;

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'No test user found, skipping role assignment';
        RETURN;
    END IF;

    -- Get their organization
    SELECT school_id, tenant_id INTO v_org_id, v_tenant_id
    FROM user_roles
    WHERE user_id = v_user_id
    LIMIT 1;

    IF v_org_id IS NULL THEN
        RAISE NOTICE 'User has no organization, skipping role assignment';
        RETURN;
    END IF;

    -- Check if admin role already exists
    SELECT COUNT(*) INTO v_existing_count
    FROM user_roles
    WHERE user_id = v_user_id AND role = 'admin' AND school_id = v_org_id;

    IF v_existing_count = 0 THEN
        INSERT INTO user_roles (user_id, role, school_id, tenant_id)
        VALUES (v_user_id, 'admin', v_org_id, v_tenant_id);
        RAISE NOTICE 'Added admin role to user %', v_user_id;
    END IF;

    -- Check if teacher role already exists
    SELECT COUNT(*) INTO v_existing_count
    FROM user_roles
    WHERE user_id = v_user_id AND role = 'teacher' AND school_id = v_org_id;

    IF v_existing_count = 0 THEN
        INSERT INTO user_roles (user_id, role, school_id, tenant_id)
        VALUES (v_user_id, 'teacher', v_org_id, v_tenant_id);
        RAISE NOTICE 'Added teacher role to user %', v_user_id;
    END IF;

    RAISE NOTICE 'Role assignment complete for user %', v_user_id;
END $$;
