-- FR-002 (BP-BLUEPRINT-0750-001, feature 59): depreciation method, rate and
-- useful life are read only from the approved accounting-policy version in
-- force on the valuation date, never from a mutable category column.
--
-- 1. public.accounting_policy_versions: an immutable version of one named
--    accounting policy (policy_ref) at one school leaf: method, rate, useful
--    life in months, rounding and currency, with an effective window.
--    * tenant_id + school-leaf organization_id (the school must be in the
--      tenant; trigger), unique (id, tenant_id, organization_id) for
--      composite same-scope FKs;
--    * currency is an ISO-4217 code (CHECK); rate is exact numeric;
--    * effective_from < effective_to (CHECK); versions of the same policy at
--      the same school never overlap (trigger, serialised by an advisory lock);
--    * intent_id unique per tenant (idempotent publish);
--    * append-only: BEFORE UPDATE OR DELETE and BEFORE TRUNCATE triggers raise,
--      no UPDATE/DELETE/TRUNCATE privilege for service_role, nothing for
--      anon/authenticated (FR-017).
--    The method vocabulary is undecided (LB-07-FINANCE), so method and rounding
--    are opaque non-empty codes here; the backend computes nothing from them.
-- 2. asset_class_policy_versions.accounting_policy_version_id (nullable): the
--    accounting version a class policy uses, composite same-scope FK. The
--    existing accounting_policy_ref is kept. Adding a column rewrites no row.
--
-- RLS on, deny-direct policy for client roles. Static statements only.
--
-- Reverse script (manual, owner-run; destroys the versions recorded here):
--   ALTER TABLE public.asset_class_policy_versions
--     DROP CONSTRAINT IF EXISTS asset_class_policy_versions_accounting_version_fkey,
--     DROP COLUMN IF EXISTS accounting_policy_version_id;
--   DROP TRIGGER IF EXISTS accounting_policy_versions_guard ON public.accounting_policy_versions;
--   DROP FUNCTION IF EXISTS public.accounting_policy_versions_guard();
--   DROP TABLE IF EXISTS public.accounting_policy_versions;

CREATE TABLE IF NOT EXISTS public.accounting_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  policy_ref TEXT NOT NULL,
  version_no INTEGER NOT NULL CHECK (version_no >= 1),
  method TEXT NOT NULL,
  rate NUMERIC(12, 6) NOT NULL,
  useful_life_months INTEGER NOT NULL,
  rounding TEXT NOT NULL,
  currency CHAR(3) NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  published_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT accounting_policy_versions_scope_key
    UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT accounting_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, policy_ref, version_no),
  CONSTRAINT accounting_policy_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT accounting_policy_versions_currency_check
    CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT accounting_policy_versions_window_check
    CHECK (effective_to IS NULL OR effective_from < effective_to),
  CONSTRAINT accounting_policy_versions_rate_check CHECK (rate >= 0),
  CONSTRAINT accounting_policy_versions_life_check CHECK (useful_life_months > 0),
  CONSTRAINT accounting_policy_versions_complete_check CHECK (
    btrim(policy_ref) <> '' AND btrim(method) <> '' AND btrim(rounding) <> ''
  )
);

CREATE INDEX IF NOT EXISTS idx_accounting_policy_versions_window
  ON public.accounting_policy_versions (tenant_id, organization_id, policy_ref, effective_from);

ALTER TABLE public.accounting_policy_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.accounting_policy_versions FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.accounting_policy_versions FROM service_role;

CREATE POLICY accounting_policy_versions_deny_direct ON public.accounting_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Append-only, reusing the policy-version function (raises ASSET.POLICY.APPEND_ONLY).
DROP TRIGGER IF EXISTS accounting_policy_versions_no_update_delete ON public.accounting_policy_versions;
CREATE TRIGGER accounting_policy_versions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.accounting_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.asset_policy_versions_append_only();
DROP TRIGGER IF EXISTS accounting_policy_versions_no_truncate ON public.accounting_policy_versions;
CREATE TRIGGER accounting_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.accounting_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_policy_versions_append_only();

-- The school must be in the version's tenant, and versions of one policy at one
-- school never overlap. The advisory lock serialises concurrent publishes.
CREATE OR REPLACE FUNCTION public.accounting_policy_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.organizations o
     WHERE o.id = NEW.organization_id AND o.tenant_id = NEW.tenant_id
  ) THEN
    RAISE EXCEPTION 'ASSET.POLICY.SCOPE: the school is not in this tenant'
      USING ERRCODE = 'check_violation';
  END IF;
  -- An unordered window is the window_check violation, not an overlap. Building
  -- a daterange from it here would raise a raw "range lower bound" error before
  -- the CHECK constraint can name the defect.
  IF NEW.effective_to IS NOT NULL AND NEW.effective_from >= NEW.effective_to THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(
    hashtext('accounting_policy:' || NEW.organization_id::text || ':' || NEW.policy_ref)
  );
  IF EXISTS (
    SELECT 1 FROM public.accounting_policy_versions v
     WHERE v.tenant_id = NEW.tenant_id
       AND v.organization_id = NEW.organization_id
       AND v.policy_ref = NEW.policy_ref
       AND daterange(v.effective_from, v.effective_to, '[)')
           && daterange(NEW.effective_from, NEW.effective_to, '[)')
  ) THEN
    RAISE EXCEPTION 'ASSET.POLICY.OVERLAP: another accounting-policy version already covers part of this window'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS accounting_policy_versions_guard ON public.accounting_policy_versions;
CREATE TRIGGER accounting_policy_versions_guard
  BEFORE INSERT ON public.accounting_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.accounting_policy_versions_guard();

-- 2. Class policy -> accounting version, same tenant and school.
ALTER TABLE public.asset_class_policy_versions
  ADD COLUMN IF NOT EXISTS accounting_policy_version_id UUID;

ALTER TABLE public.asset_class_policy_versions
  ADD CONSTRAINT asset_class_policy_versions_accounting_version_fkey
    FOREIGN KEY (accounting_policy_version_id, tenant_id, organization_id)
    REFERENCES public.accounting_policy_versions (id, tenant_id, organization_id)
    ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_asset_class_policy_versions_accounting
  ON public.asset_class_policy_versions (tenant_id, organization_id, accounting_policy_version_id);
