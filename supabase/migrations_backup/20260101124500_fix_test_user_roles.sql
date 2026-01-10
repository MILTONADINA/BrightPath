-- Migration: Add Admin and Teacher roles to current test user
-- Previous migration added roles to wrong user ID
-- This migration explicitly adds roles to user with email qatest.fresh001@brightpath.test

DO $$
DECLARE
    v_user_id UUID;
    v_school_id UUID;
    v_tenant_id UUID;
BEGIN
    -- Get the specific test user
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = 'qatest.fresh001@brightpath.test'
    LIMIT 1;

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'Test user not found, trying fallback pattern';
        SELECT id INTO v_user_id
        FROM auth.users
        WHERE email LIKE '%qatest%'
        ORDER BY created_at DESC
        LIMIT 1;
    END IF;

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'No test user found';
        RETURN;
    END IF;

    RAISE NOTICE 'Found user: %', v_user_id;

    -- Get their existing role context (school_id, tenant_id)
    SELECT school_id, tenant_id INTO v_school_id, v_tenant_id
    FROM public.user_roles
    WHERE user_id = v_user_id
    AND role = 'owner'
    LIMIT 1;

    IF v_school_id IS NULL THEN
        RAISE NOTICE 'User has no owner role with school context, aborting';
        RETURN;
    END IF;

    RAISE NOTICE 'Using school: %, tenant: %', v_school_id, v_tenant_id;

    -- Add admin role
    INSERT INTO public.user_roles (user_id, role, school_id, tenant_id)
    VALUES (v_user_id, 'admin', v_school_id, v_tenant_id)
    ON CONFLICT DO NOTHING;
    
    -- Add teacher role
    INSERT INTO public.user_roles (user_id, role, school_id, tenant_id)
    VALUES (v_user_id, 'teacher', v_school_id, v_tenant_id)
    ON CONFLICT DO NOTHING;

    RAISE NOTICE 'Added admin and teacher roles to user %', v_user_id;
END $$;
