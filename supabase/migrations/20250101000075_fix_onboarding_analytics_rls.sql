-- =====================================================
-- Migration #75: Fix RLS for Onboarding & Analytics
-- =====================================================
-- Allow inserts to onboarding_state and analytics_events

-- Fix onboarding_state policies
-- This table needs to allow users to insert their own onboarding state
DROP POLICY IF EXISTS "System can insert onboarding" ON onboarding_state;
DROP POLICY IF EXISTS "Users can view own onboarding" ON onboarding_state;
DROP POLICY IF EXISTS "Users can update own onboarding" ON onboarding_state;
DROP POLICY IF EXISTS onboarding_state_authenticated_policy ON onboarding_state;
DROP POLICY IF EXISTS onboarding_state_tenant_policy ON onboarding_state;

CREATE POLICY onboarding_state_user_policy ON onboarding_state
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

-- Fix analytics_events policies
-- This table needs to allow inserts without strict tenant checks
-- since analytics happen before tenant is fully set up
DROP POLICY IF EXISTS analytics_events_tenant_policy ON analytics_events;
DROP POLICY IF EXISTS analytics_events_authenticated_policy ON analytics_events;

CREATE POLICY analytics_events_insert_policy ON analytics_events
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY analytics_events_select_policy ON analytics_events
FOR SELECT TO authenticated
USING (
    user_id = (SELECT auth.uid()) 
    OR tenant_id IN (SELECT * FROM get_user_tenants())
);

-- Verification
DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE '   RLS FIXES APPLIED';
    RAISE NOTICE '═══════════════════════════════════════';
    RAISE NOTICE 'onboarding_state: User-specific policy';
    RAISE NOTICE 'analytics_events: Open insert, scoped select';
    RAISE NOTICE '═══════════════════════════════════════';
END $$;


