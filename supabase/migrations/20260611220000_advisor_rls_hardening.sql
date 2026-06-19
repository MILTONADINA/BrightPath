-- Advisor regression hardening (security refinement after PR #161).
-- The Supabase advisor WARN count drifted 40 -> 59 since the 2026-05-05
-- baseline; every new finding sits on 7 recently-added tables. This migration
-- returns the database to 0 WARN and closes one real exposure:
--
--   1. auth_rls_initplan x5 — bare auth.uid() in policy expressions is
--      re-evaluated per row; wrap in (SELECT auth.uid()) (evaluated once).
--   2. multiple_permissive_policies x54 — FOR ALL admin policies overlap the
--      per-command policies for every role+action; split ALL into explicit
--      INSERT/UPDATE/DELETE and merge duplicate same-command pairs with OR.
--   3. SECURITY: signup_intents_read_auth let ANY authenticated user SELECT
--      all signup intents — including resume tokens (credentials) — straight
--      through PostgREST. Reads are now platform-admin only; the backend
--      reaches the table over its own connection (bypasses RLS), and no
--      client queries it directly (verified: zero from('signup_intents')
--      references in apps/ or supabase/functions/).
--   4. unindexed_foreign_keys x5 — covering indexes.
--
-- No client reads any of these tables directly via supabase-js (verified by
-- grep across apps/ and supabase/functions/), so the only consumers are the
-- backend (RLS-exempt) and platform admins.

-- ---------------------------------------------------------------------------
-- 1+2. Plan catalogs (x4): single wrapped read policy + per-command admin
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS plan_addon_catalog_admin ON public.plan_addon_catalog;
DROP POLICY IF EXISTS plan_addon_catalog_read_auth ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_read_auth ON public.plan_addon_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_addon_catalog_admin_insert ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_insert ON public.plan_addon_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_addon_catalog_admin_update ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_update ON public.plan_addon_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_addon_catalog_admin_delete ON public.plan_addon_catalog;
CREATE POLICY plan_addon_catalog_admin_delete ON public.plan_addon_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_feature_catalog_admin ON public.plan_feature_catalog;
DROP POLICY IF EXISTS plan_feature_catalog_read_auth ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_read_auth ON public.plan_feature_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_feature_catalog_admin_insert ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_insert ON public.plan_feature_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_feature_catalog_admin_update ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_update ON public.plan_feature_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_feature_catalog_admin_delete ON public.plan_feature_catalog;
CREATE POLICY plan_feature_catalog_admin_delete ON public.plan_feature_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_parameter_catalog_admin ON public.plan_parameter_catalog;
DROP POLICY IF EXISTS plan_parameter_catalog_read_auth ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_read_auth ON public.plan_parameter_catalog
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_parameter_catalog_admin_insert ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_insert ON public.plan_parameter_catalog
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_parameter_catalog_admin_update ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_update ON public.plan_parameter_catalog
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_parameter_catalog_admin_delete ON public.plan_parameter_catalog;
CREATE POLICY plan_parameter_catalog_admin_delete ON public.plan_parameter_catalog
  FOR DELETE USING (is_platform_admin());

DROP POLICY IF EXISTS plan_pricing_rules_admin ON public.plan_pricing_rules;
DROP POLICY IF EXISTS plan_pricing_rules_read_auth ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_read_auth ON public.plan_pricing_rules
  FOR SELECT USING ((SELECT auth.uid()) IS NOT NULL);
DROP POLICY IF EXISTS plan_pricing_rules_admin_insert ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_insert ON public.plan_pricing_rules
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_pricing_rules_admin_update ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_update ON public.plan_pricing_rules
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS plan_pricing_rules_admin_delete ON public.plan_pricing_rules;
CREATE POLICY plan_pricing_rules_admin_delete ON public.plan_pricing_rules
  FOR DELETE USING (is_platform_admin());

-- ---------------------------------------------------------------------------
-- 3. signup_intents: credential table — platform-admin-only, per command
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS signup_intents_admin ON public.signup_intents;
DROP POLICY IF EXISTS signup_intents_read_auth ON public.signup_intents;
DROP POLICY IF EXISTS signup_intents_admin_select ON public.signup_intents;
CREATE POLICY signup_intents_admin_select ON public.signup_intents
  FOR SELECT USING (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_insert ON public.signup_intents;
CREATE POLICY signup_intents_admin_insert ON public.signup_intents
  FOR INSERT WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_update ON public.signup_intents;
CREATE POLICY signup_intents_admin_update ON public.signup_intents
  FOR UPDATE USING (is_platform_admin()) WITH CHECK (is_platform_admin());
DROP POLICY IF EXISTS signup_intents_admin_delete ON public.signup_intents;
CREATE POLICY signup_intents_admin_delete ON public.signup_intents
  FOR DELETE USING (is_platform_admin());

-- ---------------------------------------------------------------------------
-- 2. org_users: merge the two SELECT policies (member-self OR org-admin OR
--    platform-admin); write policies were already single per command.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_users_admin_select ON public.org_users;
DROP POLICY IF EXISTS org_users_member ON public.org_users;
DROP POLICY IF EXISTS org_users_select ON public.org_users;
CREATE POLICY org_users_select ON public.org_users
  FOR SELECT USING (
    (user_id = (SELECT auth.uid()))
    OR (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- 2. policy_templates: merge the platform-admin and org-admin write pairs.
--    Semantics preserved exactly: platform admin OR (member org AND
--    admin/super_admin/owner role).
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS policy_templates_admin_write_insert ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_insert ON public.policy_templates;
CREATE POLICY policy_templates_insert ON public.policy_templates
  FOR INSERT WITH CHECK (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

DROP POLICY IF EXISTS policy_templates_admin_write_update ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_update ON public.policy_templates;
CREATE POLICY policy_templates_update ON public.policy_templates
  FOR UPDATE USING (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  )
  WITH CHECK (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

DROP POLICY IF EXISTS policy_templates_admin_write_delete ON public.policy_templates;
DROP POLICY IF EXISTS policy_templates_delete ON public.policy_templates;
CREATE POLICY policy_templates_delete ON public.policy_templates
  FOR DELETE USING (
    is_platform_admin()
    OR (
      organization_id IN (
        SELECT org_users.organization_id FROM public.org_users
        WHERE org_users.user_id = (SELECT auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role::text IN ('admin', 'super_admin', 'owner')
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Covering indexes for the 5 unindexed foreign keys
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_invigilator_id
  ON public.exam_timetable_slots (invigilator_id);
CREATE INDEX IF NOT EXISTS idx_message_read_receipts_last_read_message_id
  ON public.message_read_receipts (last_read_message_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_exam_venue_id
  ON public.university_exam_invigilators (exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_course_offering_id
  ON public.university_exam_timetable (course_offering_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_venue_id
  ON public.university_exam_timetable (exam_venue_id);
