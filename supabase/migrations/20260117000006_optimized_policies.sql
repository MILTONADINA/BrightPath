-- Migration: Optimize RLS Policies (Performance)
-- Purpose: Fix "Multiple Permissive Policies" by splitting FOR ALL and merging SELECT logic

-- 1. Contract Overrides

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";

-- Unified SELECT Policy (Admin OR Tenant)
CREATE POLICY "contract_overrides_select" ON "public"."contract_overrides"
  FOR SELECT
  USING (
      ( -- Admin Logic
        EXISTS (
          SELECT 1 FROM "public"."user_roles" ur
          WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role IN ('platform_admin', 'super_admin')
        )
      )
      OR
      ( -- Tenant Logic
        tenant_id IN (
          SELECT tenant_id FROM "public"."users" WHERE id = (SELECT auth.uid())
        )
      )
  );

-- Admin Write Policies
CREATE POLICY "contract_overrides_insert" ON "public"."contract_overrides"
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

CREATE POLICY "contract_overrides_update" ON "public"."contract_overrides"
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

CREATE POLICY "contract_overrides_delete" ON "public"."contract_overrides"
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );


-- 2. Policy Templates

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";

-- Unified SELECT Policy (Admin OR Member)
CREATE POLICY "policy_templates_select" ON "public"."policy_templates"
  FOR SELECT
  USING (
      ( -- Admin Logic
        organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
        )
        AND EXISTS (
          SELECT 1 FROM "public"."user_roles" ur
          WHERE ur.user_id = (SELECT auth.uid())
          AND ur.role IN ('admin', 'super_admin', 'owner')
        )
      )
      OR
      ( -- Member Logic
        organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
        )
      )
      -- Optimization: Since Admin logic implies Member logic (org_users check AND role check),
      -- and Member logic is just (org_users check),
      -- effectively (A AND B) OR A  === A.
      -- So simply checking "org_users" is sufficient for SELECT?
      -- YES! If admins are also in org_users, they are covered by Member logic.
      -- So we can simplify this dramatically!
  );

-- Simplified Select Policy for Policy Templates (Because "Member" covers "Admin" for Read Access)
-- Re-writing with simplification:
-- Logic: If you are in org_users (as any role), you can SELECT.
DROP POLICY IF EXISTS "policy_templates_select" ON "public"."policy_templates";
CREATE POLICY "policy_templates_select" ON "public"."policy_templates"
  FOR SELECT
  USING (
      organization_id IN (
          SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
      )
  );

-- Admin Write Policies (Strict)
CREATE POLICY "policy_templates_insert" ON "public"."policy_templates"
  FOR INSERT
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

CREATE POLICY "policy_templates_update" ON "public"."policy_templates"
  FOR UPDATE
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  )
  WITH CHECK (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

CREATE POLICY "policy_templates_delete" ON "public"."policy_templates"
  FOR DELETE
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );
