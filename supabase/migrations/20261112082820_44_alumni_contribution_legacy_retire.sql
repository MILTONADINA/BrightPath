-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- FR-002 / FR-003 / FR-005 / FR-006 / US-44.3.
--
-- Timestamp taken from `date -u +%Y%m%d%H%M%S` at authoring.
--
-- 1. FR-002: retire the remaining legacy money columns of alumni_contributions
--    (amount, receipt_number, receipt_url, public_acknowledgment default true,
--    anonymous, transaction_reference). Every row's full payload is copied
--    into alumni_contributions_legacy_quarantine first (idempotent re-run for
--    rows added since 20261110090613), and every row keeps its
--    LEGACY_UNVERIFIED family, so no typed amount can raise a total again.
-- 2. FR-003: a non-legacy family record must name its leaf school and the
--    relationship version it was created under.
-- 3. FR-003: the instant, acceptance-version and custody-completion children
--    carry organization_id (backfilled from the parent family; required for
--    new rows) and a composite same-scope FK to the family's scope key.
-- 4. FR-003: every transition records the relationship version it re-checked
--    (required for new rows; the log is append-only, so existing rows keep
--    NULL and are not rewritten).
--
-- Static statements only. RLS stays enabled on every table touched here.

-- ============================================================
-- 1. Quarantine re-run, legacy family backfill, then retire columns (FR-002)
-- ============================================================
INSERT INTO public.alumni_contributions_legacy_quarantine (tenant_id, source_contribution_id, payload, reason)
SELECT c.tenant_id, c.id, to_jsonb(c), 'legacy_unverified_money_columns_retired'
FROM public.alumni_contributions c
ON CONFLICT (source_contribution_id) DO NOTHING;

-- A row archived by the first migration lacks nothing: to_jsonb(c) captured
-- every column then, including the ones dropped below.

INSERT INTO public.alumni_contribution_families (tenant_id, alumni_id, family, state, legacy_contribution_id)
SELECT c.tenant_id, c.alumni_id, 'LEGACY_UNVERIFIED', 'LEGACY_UNVERIFIED', c.id
FROM public.alumni_contributions c
ON CONFLICT (legacy_contribution_id) DO NOTHING;

UPDATE public.alumni_contributions
SET status = 'LEGACY_UNVERIFIED'
WHERE status IS DISTINCT FROM 'LEGACY_UNVERIFIED';

DROP INDEX IF EXISTS public.idx_alumni_contributions_amount;

ALTER TABLE public.alumni_contributions
  DROP COLUMN IF EXISTS amount,
  DROP COLUMN IF EXISTS receipt_number,
  DROP COLUMN IF EXISTS receipt_url,
  DROP COLUMN IF EXISTS public_acknowledgment,
  DROP COLUMN IF EXISTS anonymous,
  DROP COLUMN IF EXISTS transaction_reference;

ALTER TABLE public.alumni_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_contributions_legacy_quarantine ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 2. Non-legacy records bind leaf school and relationship version (FR-003)
-- ============================================================
ALTER TABLE public.alumni_contribution_families
  DROP CONSTRAINT IF EXISTS alumni_contribution_families_scope_bound;
ALTER TABLE public.alumni_contribution_families
  ADD CONSTRAINT alumni_contribution_families_scope_bound CHECK (
    family = 'LEGACY_UNVERIFIED'
    OR (leaf_organization_id IS NOT NULL AND relationship_version_id IS NOT NULL)
  );

ALTER TABLE public.alumni_contribution_families ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. Same-scope children (FR-003)
-- ============================================================

-- alumni_contribution_instants
ALTER TABLE public.alumni_contribution_instants
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT;

UPDATE public.alumni_contribution_instants AS child
SET organization_id = parent.leaf_organization_id
FROM public.alumni_contribution_families AS parent
WHERE child.contribution_family_id = parent.id
  AND child.tenant_id = parent.tenant_id
  AND child.organization_id IS NULL
  AND parent.leaf_organization_id IS NOT NULL;

ALTER TABLE public.alumni_contribution_instants
  DROP CONSTRAINT IF EXISTS alumni_contribution_instants_organization_required;
ALTER TABLE public.alumni_contribution_instants
  ADD CONSTRAINT alumni_contribution_instants_organization_required
  CHECK (organization_id IS NOT NULL) NOT VALID;

ALTER TABLE public.alumni_contribution_instants
  DROP CONSTRAINT IF EXISTS alumni_contribution_instants_family_scope_fk;
ALTER TABLE public.alumni_contribution_instants
  ADD CONSTRAINT alumni_contribution_instants_family_scope_fk
  FOREIGN KEY (contribution_family_id, tenant_id, organization_id)
  REFERENCES public.alumni_contribution_families (id, tenant_id, leaf_organization_id)
  ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_alumni_contribution_instants_scope
  ON public.alumni_contribution_instants (tenant_id, organization_id);

ALTER TABLE public.alumni_contribution_instants ENABLE ROW LEVEL SECURITY;

-- in_kind_acceptance_versions
ALTER TABLE public.in_kind_acceptance_versions
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT;

UPDATE public.in_kind_acceptance_versions AS child
SET organization_id = parent.leaf_organization_id
FROM public.alumni_contribution_families AS parent
WHERE child.contribution_family_id = parent.id
  AND child.tenant_id = parent.tenant_id
  AND child.organization_id IS NULL
  AND parent.leaf_organization_id IS NOT NULL;

ALTER TABLE public.in_kind_acceptance_versions
  DROP CONSTRAINT IF EXISTS in_kind_acceptance_versions_organization_required;
ALTER TABLE public.in_kind_acceptance_versions
  ADD CONSTRAINT in_kind_acceptance_versions_organization_required
  CHECK (organization_id IS NOT NULL) NOT VALID;

ALTER TABLE public.in_kind_acceptance_versions
  DROP CONSTRAINT IF EXISTS in_kind_acceptance_versions_family_scope_fk;
ALTER TABLE public.in_kind_acceptance_versions
  ADD CONSTRAINT in_kind_acceptance_versions_family_scope_fk
  FOREIGN KEY (contribution_family_id, tenant_id, organization_id)
  REFERENCES public.alumni_contribution_families (id, tenant_id, leaf_organization_id)
  ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_in_kind_acceptance_versions_scope
  ON public.in_kind_acceptance_versions (tenant_id, organization_id);

ALTER TABLE public.in_kind_acceptance_versions ENABLE ROW LEVEL SECURITY;

-- in_kind_custody_completions
ALTER TABLE public.in_kind_custody_completions
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT;

UPDATE public.in_kind_custody_completions AS child
SET organization_id = parent.leaf_organization_id
FROM public.alumni_contribution_families AS parent
WHERE child.contribution_family_id = parent.id
  AND child.tenant_id = parent.tenant_id
  AND child.organization_id IS NULL
  AND parent.leaf_organization_id IS NOT NULL;

ALTER TABLE public.in_kind_custody_completions
  DROP CONSTRAINT IF EXISTS in_kind_custody_completions_organization_required;
ALTER TABLE public.in_kind_custody_completions
  ADD CONSTRAINT in_kind_custody_completions_organization_required
  CHECK (organization_id IS NOT NULL) NOT VALID;

ALTER TABLE public.in_kind_custody_completions
  DROP CONSTRAINT IF EXISTS in_kind_custody_completions_family_scope_fk;
ALTER TABLE public.in_kind_custody_completions
  ADD CONSTRAINT in_kind_custody_completions_family_scope_fk
  FOREIGN KEY (contribution_family_id, tenant_id, organization_id)
  REFERENCES public.alumni_contribution_families (id, tenant_id, leaf_organization_id)
  ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_in_kind_custody_completions_scope
  ON public.in_kind_custody_completions (tenant_id, organization_id);

ALTER TABLE public.in_kind_custody_completions ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 4. Transitions record the re-checked relationship version (FR-003)
-- ============================================================
-- The table is append-only (UPDATE is refused by trigger), so existing rows
-- keep NULL; the NOT VALID check requires the column on every new row.
ALTER TABLE public.alumni_contribution_transitions
  ADD COLUMN IF NOT EXISTS relationship_version_id uuid;

ALTER TABLE public.alumni_contribution_transitions
  DROP CONSTRAINT IF EXISTS alumni_contribution_transitions_relationship_required;
ALTER TABLE public.alumni_contribution_transitions
  ADD CONSTRAINT alumni_contribution_transitions_relationship_required
  CHECK (relationship_version_id IS NOT NULL) NOT VALID;

ALTER TABLE public.alumni_contribution_transitions ENABLE ROW LEVEL SECURITY;

-- Down (manual). The retired column VALUES are recoverable only from
-- alumni_contributions_legacy_quarantine.payload; restore them from there.
--   ALTER TABLE public.alumni_contribution_transitions
--     DROP CONSTRAINT alumni_contribution_transitions_relationship_required,
--     DROP COLUMN relationship_version_id;
--   ALTER TABLE public.in_kind_custody_completions
--     DROP CONSTRAINT in_kind_custody_completions_family_scope_fk,
--     DROP CONSTRAINT in_kind_custody_completions_organization_required,
--     DROP COLUMN organization_id;
--   DROP INDEX IF EXISTS public.idx_in_kind_custody_completions_scope;
--   ALTER TABLE public.in_kind_acceptance_versions
--     DROP CONSTRAINT in_kind_acceptance_versions_family_scope_fk,
--     DROP CONSTRAINT in_kind_acceptance_versions_organization_required,
--     DROP COLUMN organization_id;
--   DROP INDEX IF EXISTS public.idx_in_kind_acceptance_versions_scope;
--   ALTER TABLE public.alumni_contribution_instants
--     DROP CONSTRAINT alumni_contribution_instants_family_scope_fk,
--     DROP CONSTRAINT alumni_contribution_instants_organization_required,
--     DROP COLUMN organization_id;
--   DROP INDEX IF EXISTS public.idx_alumni_contribution_instants_scope;
--   ALTER TABLE public.alumni_contribution_families
--     DROP CONSTRAINT alumni_contribution_families_scope_bound;
--   ALTER TABLE public.alumni_contributions
--     ADD COLUMN amount numeric(12,2),
--     ADD COLUMN receipt_number varchar(100),
--     ADD COLUMN receipt_url text,
--     ADD COLUMN public_acknowledgment boolean DEFAULT true,
--     ADD COLUMN anonymous boolean DEFAULT false,
--     ADD COLUMN transaction_reference varchar(255);
--   UPDATE public.alumni_contributions c
--   SET amount = (q.payload->>'amount')::numeric,
--       receipt_number = q.payload->>'receipt_number',
--       receipt_url = q.payload->>'receipt_url',
--       public_acknowledgment = (q.payload->>'public_acknowledgment')::boolean,
--       anonymous = (q.payload->>'anonymous')::boolean,
--       transaction_reference = q.payload->>'transaction_reference'
--   FROM public.alumni_contributions_legacy_quarantine q
--   WHERE q.source_contribution_id = c.id AND q.tenant_id = c.tenant_id;
--   CREATE INDEX idx_alumni_contributions_amount
--     ON public.alumni_contributions (tenant_id, amount DESC);
