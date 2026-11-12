-- FR-002, FR-013 (BP-BLUEPRINT-0750-001, BP-BLUEPRINT-0756-001, feature 59):
--
-- FR-002: a category's unit, currency, maintenance, data-class and effective
-- window are IMMUTABLE VERSIONS, not columns an update can change. A version is
-- published for one category at one school leaf, windows never overlap, and a
-- version is never updated or deleted. The mutable asset_categories columns and
-- depreciation_rate stay as legacy, read-only-by-convention fields; nothing
-- values an asset from them. accounting_policy_ref is an opaque reference to the
-- school-supplied accounting policy (spec open question 1: not modelled here).
--
-- FR-013: the approval workflow is DECLARED per asset class (actors, statuses,
-- separation of duties, offline, safety and accounting semantics) as an
-- immutable version. A declaration whose recipe is identical to another class's
-- declared recipe in the same school is refused by the backend (generic reuse);
-- recipe_digest makes that comparison exact.
--
-- Both tables: RLS on, tenant_id + school leaf organization_id, service_role
-- only, append-only (BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers; no
-- UPDATE/DELETE/TRUNCATE for service_role).

CREATE TABLE IF NOT EXISTS public.asset_class_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  category_id UUID NOT NULL REFERENCES public.asset_categories(id) ON DELETE RESTRICT,
  class_code TEXT NOT NULL,
  version_no INTEGER NOT NULL,
  measure_unit TEXT NOT NULL,
  valuation_currency CHAR(3) NOT NULL,
  maintenance_rule TEXT NOT NULL,
  data_class TEXT NOT NULL,
  accounting_policy_ref TEXT NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  published_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_class_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, category_id, version_no),
  CONSTRAINT asset_class_policy_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_class_policy_versions_window_check
    CHECK (effective_to IS NULL OR effective_from < effective_to),
  CONSTRAINT asset_class_policy_versions_complete_check CHECK (
    btrim(measure_unit) <> '' AND btrim(maintenance_rule) <> ''
    AND btrim(data_class) <> '' AND btrim(accounting_policy_ref) <> ''
  )
);
CREATE INDEX IF NOT EXISTS idx_asset_class_policy_versions_category
  ON public.asset_class_policy_versions (tenant_id, organization_id, category_id, effective_from);

CREATE TABLE IF NOT EXISTS public.asset_class_approval_declarations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  class_code TEXT NOT NULL,
  version_no INTEGER NOT NULL,
  approver_actors TEXT[] NOT NULL,
  statuses TEXT[] NOT NULL,
  separation_of_duties BOOLEAN NOT NULL,
  offline_semantics TEXT NOT NULL,
  safety_semantics TEXT NOT NULL,
  accounting_semantics TEXT NOT NULL,
  recipe_digest TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  declared_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_class_approval_declarations_class_check CHECK (class_code IN
    ('ORDINARY_FURNITURE', 'MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS')),
  CONSTRAINT asset_class_approval_declarations_version_key
    UNIQUE (tenant_id, organization_id, class_code, version_no),
  CONSTRAINT asset_class_approval_declarations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_class_approval_declarations_complete_check CHECK (
    cardinality(approver_actors) > 0 AND cardinality(statuses) > 0
    AND btrim(offline_semantics) <> '' AND btrim(safety_semantics) <> ''
    AND btrim(accounting_semantics) <> ''
  )
);
CREATE INDEX IF NOT EXISTS idx_asset_class_approval_declarations_class
  ON public.asset_class_approval_declarations (tenant_id, organization_id, class_code, version_no);

ALTER TABLE public.asset_class_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_class_approval_declarations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.asset_class_policy_versions FROM anon, authenticated;
REVOKE ALL ON public.asset_class_approval_declarations FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_class_policy_versions FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_class_approval_declarations FROM service_role;

CREATE POLICY asset_class_policy_versions_deny_direct ON public.asset_class_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY asset_class_approval_declarations_deny_direct ON public.asset_class_approval_declarations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.asset_policy_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ASSET.POLICY.APPEND_ONLY: % rows are immutable versions', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS asset_class_policy_versions_no_update_delete ON public.asset_class_policy_versions;
CREATE TRIGGER asset_class_policy_versions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_class_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.asset_policy_versions_append_only();
DROP TRIGGER IF EXISTS asset_class_policy_versions_no_truncate ON public.asset_class_policy_versions;
CREATE TRIGGER asset_class_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.asset_class_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_policy_versions_append_only();

DROP TRIGGER IF EXISTS asset_class_approval_declarations_no_update_delete ON public.asset_class_approval_declarations;
CREATE TRIGGER asset_class_approval_declarations_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_class_approval_declarations
  FOR EACH ROW EXECUTE FUNCTION public.asset_policy_versions_append_only();
DROP TRIGGER IF EXISTS asset_class_approval_declarations_no_truncate ON public.asset_class_approval_declarations;
CREATE TRIGGER asset_class_approval_declarations_no_truncate
  BEFORE TRUNCATE ON public.asset_class_approval_declarations
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_policy_versions_append_only();

-- A version's category must sit in the version's tenant and (when the category is
-- school-scoped) school, its class is copied from the category, and its window
-- may not overlap another version of the same category at the same school.
-- The advisory lock serialises concurrent publishes for one category.
CREATE OR REPLACE FUNCTION public.asset_class_policy_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  cat_tenant UUID;
  cat_org UUID;
  cat_class TEXT;
BEGIN
  SELECT c.tenant_id, c.organization_id, c.asset_class_code
    INTO cat_tenant, cat_org, cat_class
    FROM public.asset_categories c WHERE c.id = NEW.category_id;
  IF NOT FOUND OR cat_tenant IS DISTINCT FROM NEW.tenant_id
     OR (cat_org IS NOT NULL AND cat_org IS DISTINCT FROM NEW.organization_id) THEN
    RAISE EXCEPTION 'ASSET.POLICY.SCOPE: the category is not in this tenant and school'
      USING ERRCODE = 'check_violation';
  END IF;
  IF cat_class IS DISTINCT FROM NEW.class_code THEN
    RAISE EXCEPTION 'ASSET.POLICY.CLASS_MISMATCH: the version class must be the category class'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(NEW.category_id::text || NEW.organization_id::text));
  IF EXISTS (
    SELECT 1 FROM public.asset_class_policy_versions v
     WHERE v.tenant_id = NEW.tenant_id
       AND v.organization_id = NEW.organization_id
       AND v.category_id = NEW.category_id
       AND daterange(v.effective_from, v.effective_to, '[)')
           && daterange(NEW.effective_from, NEW.effective_to, '[)')
  ) THEN
    RAISE EXCEPTION 'ASSET.POLICY.OVERLAP: another version already covers part of this window'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS asset_class_policy_versions_guard ON public.asset_class_policy_versions;
CREATE TRIGGER asset_class_policy_versions_guard
  BEFORE INSERT ON public.asset_class_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.asset_class_policy_versions_guard();
