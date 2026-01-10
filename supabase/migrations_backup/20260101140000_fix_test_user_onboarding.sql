-- Migration: Fix test user onboarding_complete flag
-- Purpose: Ensure test user bypasses setup-required page

DO $$
DECLARE
    v_user_id UUID;
BEGIN
    -- 1. Find the test user
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = 'qatest.fresh001@brightpath.test'
    LIMIT 1;
    
    IF v_user_id IS NULL THEN
        RAISE NOTICE 'Test user not found, skipping';
        RETURN;
    END IF;
    
    RAISE NOTICE 'Found test user: %', v_user_id;
    
    -- 2. Update profile to mark onboarding as complete
    UPDATE profiles
    SET onboarding_complete = true
    WHERE id = v_user_id;
    
    RAISE NOTICE 'Set onboarding_complete = true for user %', v_user_id;
    
    -- 3. Verify the update
    IF EXISTS (SELECT 1 FROM profiles WHERE id = v_user_id AND onboarding_complete = true) THEN
        RAISE NOTICE 'Successfully updated profile';
    ELSE
        RAISE WARNING 'Failed to update profile - check if profile exists';
        
        -- Create profile if it doesn't exist
        INSERT INTO profiles (id, tenant_id, onboarding_complete)
        SELECT v_user_id, 
               (SELECT tenant_id FROM user_roles WHERE user_id = v_user_id LIMIT 1),
               true
        ON CONFLICT (id) DO UPDATE SET onboarding_complete = true;
        
        RAISE NOTICE 'Created/updated profile with onboarding_complete = true';
    END IF;
END $$;
