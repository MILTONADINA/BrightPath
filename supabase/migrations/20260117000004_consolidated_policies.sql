-- Consolidated Migration: RLS Policies and Schema Adjustments
-- Purpose: Apply RLS policies for contract_overrides/policy_templates (adapted to current schema) and add storage_path

-- 1. Contract Overrides Policies

ALTER TABLE "public"."contract_overrides" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Platform admins can manage contract_overrides"
  ON "public"."contract_overrides"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Tenants can read own contract_overrides"
  ON "public"."contract_overrides"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM "public"."users" WHERE id = auth.uid()
    )
  );

-- 2. Contract Overrides Trigger

CREATE OR REPLACE FUNCTION update_contract_overrides_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_contract_overrides_updated_at ON "public"."contract_overrides";
CREATE TRIGGER trigger_update_contract_overrides_updated_at
  BEFORE UPDATE ON "public"."contract_overrides"
  FOR EACH ROW
  EXECUTE FUNCTION update_contract_overrides_updated_at();


-- 3. Policy Templates Policies

ALTER TABLE "public"."policy_templates" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org admins can manage policy_templates"
  ON "public"."policy_templates"
  FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = auth.uid()
      AND ur.role IN ('admin', 'super_admin', 'owner')
    )
  );

DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org members can read policy_templates"
  ON "public"."policy_templates"
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = auth.uid()
    )
  );

-- 4. Policy Templates Trigger

CREATE OR REPLACE FUNCTION update_policy_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_policy_templates_updated_at ON "public"."policy_templates";
CREATE TRIGGER trigger_update_policy_templates_updated_at
  BEFORE UPDATE ON "public"."policy_templates"
  FOR EACH ROW
  EXECUTE FUNCTION update_policy_templates_updated_at();


-- 5. Course Materials Schema Update

ALTER TABLE "public"."course_materials" ADD COLUMN IF NOT EXISTS "storage_path" TEXT;
