-- Migration: Fix Database Lints (Search Path, RLS Performance, Duplicate Indexes)
-- Purpose: Address security and performance warnings from Supabase Linter

-- 1. Fix: Function Search Path Mutable (Security)
-- Setting explicit search_path prevents malicious code execution via path manipulation

ALTER FUNCTION "public"."update_contract_overrides_updated_at"() SET search_path = '';
ALTER FUNCTION "public"."update_policy_templates_updated_at"() SET search_path = '';


-- 2. Fix: Duplicate Indexes (Performance)
-- Dropping redundant indexes identified by linter

DROP INDEX IF EXISTS "public"."idx_academic_programs_dept";
DROP INDEX IF EXISTS "public"."idx_visitor_logs_checkin";


-- 3. Fix: Auth RLS Initialization Plan (Performance)
-- Replacing auth.uid() with (SELECT auth.uid()) to avoid per-row re-evaluation

-- Contract Overrides Policies

DROP POLICY IF EXISTS "Platform admins can manage contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Platform admins can manage contract_overrides"
  ON "public"."contract_overrides"
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM "public"."user_roles" ur
      WHERE ur.user_id = (SELECT auth.uid())
      AND ur.role IN ('platform_admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Tenants can read own contract_overrides" ON "public"."contract_overrides";
CREATE POLICY "Tenants can read own contract_overrides"
  ON "public"."contract_overrides"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM "public"."users" WHERE id = (SELECT auth.uid())
    )
  );

-- Policy Templates Policies

DROP POLICY IF EXISTS "Org admins can manage policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org admins can manage policy_templates"
  ON "public"."policy_templates"
  FOR ALL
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

DROP POLICY IF EXISTS "Org members can read policy_templates" ON "public"."policy_templates";
CREATE POLICY "Org members can read policy_templates"
  ON "public"."policy_templates"
  FOR SELECT
  USING (
    organization_id IN (
      SELECT organization_id FROM "public"."org_users" WHERE user_id = (SELECT auth.uid())
    )
  );
