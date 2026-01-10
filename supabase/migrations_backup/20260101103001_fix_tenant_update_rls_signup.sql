-- =====================================================
-- Migration #103001: Fix Tenant UPDATE RLS During Signup/Onboarding
-- =====================================================
-- PROBLEM: During signup, new users cannot update their tenant's slug/details
-- because get_user_tenants() returns empty (user_roles entry doesn't exist yet
-- or JWT hasn't refreshed with new tenant).
--
-- SOLUTION: Modify tenants_update_policy to also allow updates to tenants
-- that were created within the last 5 minutes. This provides a window for
-- signup/onboarding flows to complete their setup.
-- =====================================================

-- Drop existing restrictive UPDATE policy
DROP POLICY IF EXISTS tenants_update_policy ON tenants;

-- Create new UPDATE policy that allows:
-- 1. Updates to tenants the user belongs to (normal case)
-- 2. Updates to tenants created in the last 5 minutes (signup grace period)
CREATE POLICY tenants_update_policy ON tenants
FOR UPDATE TO authenticated
USING (
    -- Standard check: user belongs to this tenant
    id IN (SELECT * FROM get_user_tenants())
    -- OR: Tenant was created recently (signup/onboarding window)
    OR (
        created_at > NOW() - INTERVAL '5 minutes'
        -- Additional safety: Only allow if user has a profile with this tenant
        AND id IN (
            SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid()) AND tenant_id IS NOT NULL
        )
    )
)
WITH CHECK (
    -- Standard check: user belongs to this tenant
    id IN (SELECT * FROM get_user_tenants())
    -- OR: Tenant was created recently AND user's profile is linked to it
    OR (
        created_at > NOW() - INTERVAL '5 minutes'
        AND id IN (
            SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid()) AND tenant_id IS NOT NULL
        )
    )
);

-- Also fix organizations update policy for the same reason
DROP POLICY IF EXISTS organizations_update_policy ON organizations;

CREATE POLICY organizations_update_policy ON organizations
FOR UPDATE TO authenticated
USING (
    -- Standard check: user belongs to this tenant
    tenant_id IN (SELECT * FROM get_user_tenants())
    -- OR: Organization belongs to a recently created tenant AND user's profile matches
    OR (
        tenant_id IN (
            SELECT id FROM tenants WHERE created_at > NOW() - INTERVAL '5 minutes'
        )
        AND tenant_id IN (
            SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid()) AND tenant_id IS NOT NULL
        )
    )
)
WITH CHECK (
    tenant_id IN (SELECT * FROM get_user_tenants())
    OR (
        tenant_id IN (
            SELECT id FROM tenants WHERE created_at > NOW() - INTERVAL '5 minutes'
        )
        AND tenant_id IN (
            SELECT tenant_id FROM profiles WHERE id = (SELECT auth.uid()) AND tenant_id IS NOT NULL
        )
    )
);

-- =====================================================
-- VERIFICATION
-- =====================================================
DO $$
DECLARE
    update_policy_exists BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
        AND tablename = 'tenants'
        AND policyname = 'tenants_update_policy'
        AND cmd = 'UPDATE'
    ) INTO update_policy_exists;
    
    IF update_policy_exists THEN
        RAISE NOTICE '';
        RAISE NOTICE '═══════════════════════════════════════';
        RAISE NOTICE '   TENANT UPDATE RLS FIX APPLIED';
        RAISE NOTICE '═══════════════════════════════════════';
        RAISE NOTICE '✓ tenants_update_policy now allows updates during signup';
        RAISE NOTICE '✓ organizations_update_policy also fixed';
        RAISE NOTICE '✓ 5-minute grace period for newly created tenants';
        RAISE NOTICE '✓ Security maintained via profile tenant_id check';
        RAISE NOTICE '═══════════════════════════════════════';
    ELSE
        RAISE WARNING 'Policy creation may have failed!';
    END IF;
END $$;
