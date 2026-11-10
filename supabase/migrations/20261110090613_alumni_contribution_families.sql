-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- FR-002 / FR-003 / FR-007 / FR-009 / US-44.2 / US-44.4.
--
-- 1. alumni_contribution_families: one row per contribution record with a
--    family discriminator. Exactly one family reference is non-null for a
--    finance/in_kind/engagement record (database CHECK, FR-003). Legacy rows
--    have no family reference and map to the explicit LEGACY_UNVERIFIED family.
-- 2. alumni_contribution_instants: the five authoritative instants stored
--    separately, each with its school-local value, timezone/calendar version and
--    source (FR-007). Offer time is never copied into accepted or completed time.
-- 3. alumni_contributions_legacy_quarantine: archive of every legacy row with its
--    full payload, written BEFORE the retired tax/receipt columns are dropped.
-- 4. Legacy backfill: rows are mapped to LEGACY_UNVERIFIED (never settled money)
--    and the status default 'received' is replaced (FR-002).
-- 5. Retirement: tax_deductible, tax_receipt_issued and receipt_issued are
--    retired (FR-009, LB-07-FINANCE: BrightPath computes no tax). Their values
--    are preserved in the quarantine payload.

-- ============================================================
-- alumni_contribution_families
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_contribution_families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  alumni_id uuid NOT NULL REFERENCES public.alumni(id) ON DELETE RESTRICT,
  leaf_organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  family text NOT NULL CHECK (
    family IN ('finance', 'in_kind', 'engagement', 'LEGACY_UNVERIFIED')
  ),
  state text NOT NULL,
  relationship_version_id uuid,
  finance_settlement_id uuid,
  in_kind_aggregate_id uuid,
  engagement_aggregate_id uuid,
  legacy_contribution_id uuid UNIQUE REFERENCES public.alumni_contributions(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_contribution_families_one_reference CHECK (
    (
      family = 'LEGACY_UNVERIFIED'
      AND state = 'LEGACY_UNVERIFIED'
      AND num_nonnulls(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id) = 0
    )
    OR (
      family = 'finance'
      AND state IN ('OFFERED', 'RECEIVED_SETTLED', 'ALLOCATED')
      AND finance_settlement_id IS NOT NULL
      AND num_nonnulls(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id) = 1
    )
    OR (
      family = 'in_kind'
      AND state IN ('OFFERED', 'ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED')
      AND in_kind_aggregate_id IS NOT NULL
      AND num_nonnulls(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id) = 1
    )
    OR (
      family = 'engagement'
      AND state IN ('OFFERED', 'SCHEDULED', 'COMPLETED_EVIDENCED')
      AND engagement_aggregate_id IS NOT NULL
      AND num_nonnulls(finance_settlement_id, in_kind_aggregate_id, engagement_aggregate_id) = 1
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_alumni_contribution_families_tenant
  ON public.alumni_contribution_families (tenant_id);
CREATE INDEX IF NOT EXISTS idx_alumni_contribution_families_alumni
  ON public.alumni_contribution_families (tenant_id, alumni_id);

ALTER TABLE public.alumni_contribution_families ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_contribution_families_select_tenant" ON public.alumni_contribution_families;
CREATE POLICY "alumni_contribution_families_select_tenant" ON public.alumni_contribution_families
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contribution_families_insert_tenant" ON public.alumni_contribution_families;
CREATE POLICY "alumni_contribution_families_insert_tenant" ON public.alumni_contribution_families
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contribution_families_update_tenant" ON public.alumni_contribution_families;
CREATE POLICY "alumni_contribution_families_update_tenant" ON public.alumni_contribution_families
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contribution_families_delete_tenant" ON public.alumni_contribution_families;
CREATE POLICY "alumni_contribution_families_delete_tenant" ON public.alumni_contribution_families
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_contribution_instants (FR-007)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_contribution_instants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (
    kind IN ('offer', 'receipt', 'acceptance', 'allocation', 'service_completion')
  ),
  instant_utc timestamptz NOT NULL,
  local_value text NOT NULL,
  timezone_calendar_version text NOT NULL,
  source text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_contribution_instants_one_per_kind UNIQUE (contribution_family_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_alumni_contribution_instants_tenant
  ON public.alumni_contribution_instants (tenant_id);

ALTER TABLE public.alumni_contribution_instants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_contribution_instants_select_tenant" ON public.alumni_contribution_instants;
CREATE POLICY "alumni_contribution_instants_select_tenant" ON public.alumni_contribution_instants
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contribution_instants_insert_tenant" ON public.alumni_contribution_instants;
CREATE POLICY "alumni_contribution_instants_insert_tenant" ON public.alumni_contribution_instants
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "alumni_contribution_instants_delete_tenant" ON public.alumni_contribution_instants;
CREATE POLICY "alumni_contribution_instants_delete_tenant" ON public.alumni_contribution_instants
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- alumni_contributions_legacy_quarantine (archive before retirement)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.alumni_contributions_legacy_quarantine (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  source_contribution_id uuid NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  reason text NOT NULL DEFAULT 'legacy_unverified_tax_and_receipt_columns_retired',
  archived_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.alumni_contributions_legacy_quarantine ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "alumni_contributions_legacy_quarantine_select_tenant" ON public.alumni_contributions_legacy_quarantine;
CREATE POLICY "alumni_contributions_legacy_quarantine_select_tenant" ON public.alumni_contributions_legacy_quarantine
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- Legacy backfill (FR-002): never settled money
-- ============================================================
INSERT INTO public.alumni_contributions_legacy_quarantine (tenant_id, source_contribution_id, payload)
SELECT c.tenant_id, c.id, to_jsonb(c)
FROM public.alumni_contributions c
ON CONFLICT (source_contribution_id) DO NOTHING;

INSERT INTO public.alumni_contribution_families (tenant_id, alumni_id, family, state, legacy_contribution_id)
SELECT c.tenant_id, c.alumni_id, 'LEGACY_UNVERIFIED', 'LEGACY_UNVERIFIED', c.id
FROM public.alumni_contributions c
ON CONFLICT (legacy_contribution_id) DO NOTHING;

UPDATE public.alumni_contributions
SET status = 'LEGACY_UNVERIFIED'
WHERE status IS DISTINCT FROM 'LEGACY_UNVERIFIED';

ALTER TABLE public.alumni_contributions
  ALTER COLUMN status SET DEFAULT 'LEGACY_UNVERIFIED';

-- ============================================================
-- Retire tax and receipt flags (FR-009). Values are in the quarantine payload.
-- ============================================================
ALTER TABLE public.alumni_contributions
  DROP COLUMN IF EXISTS tax_deductible,
  DROP COLUMN IF EXISTS tax_receipt_issued,
  DROP COLUMN IF EXISTS receipt_issued;
