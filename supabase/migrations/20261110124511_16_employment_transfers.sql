-- BP-EMPLOYMENT-TRANSFER-001 (feature-16 FR-018, FR-020, FR-022, FR-023, US-16.5).
--
-- 1. Widens the policy vocabulary with `transfer`. The product supplies no value; with
--    no published transfer policy for the source and the destination school, the
--    transfer path refuses (FR-022).
-- 2. employment_transfers: an attributable transfer record, separate from the exit
--    transitions and from the staff row. It names the source school (organization_id),
--    the destination school, the effective terms reference, the verified consent or
--    the legal-requirement reference, the two policy versions it was recorded under,
--    the prior transfer of the same staff member and the recording actor. A change of
--    department or school identifier on the staff row is never a transfer and never
--    moves terms or compensation; this table carries no salary, grade or bank column.
-- Append-only, tenant_id + organization_id NOT NULL, composite same-scope FKs, RLS on,
-- deny-direct for client roles (service_role only).
BEGIN;

ALTER TABLE public.employment_policy_versions
  DROP CONSTRAINT IF EXISTS employment_policy_versions_policy_kind_check;
ALTER TABLE public.employment_policy_versions
  ADD CONSTRAINT employment_policy_versions_policy_kind_check CHECK (
    policy_kind IN (
      'resignation', 'contract_end', 'retirement', 'death_closure',
      'redundancy_selection', 'employment_decision', 'transfer'
    )
  );

CREATE TABLE IF NOT EXISTS public.employment_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  destination_organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  effective_date date NOT NULL,
  effective_terms_ref text NOT NULL CHECK (char_length(btrim(effective_terms_ref)) BETWEEN 1 AND 200),
  consent_ref text NULL CHECK (consent_ref IS NULL OR char_length(btrim(consent_ref)) BETWEEN 1 AND 200),
  consent_verified boolean NOT NULL DEFAULT false,
  legal_requirement_ref text NULL CHECK (
    legal_requirement_ref IS NULL OR char_length(btrim(legal_requirement_ref)) BETWEEN 1 AND 200
  ),
  source_policy_version_id uuid NOT NULL,
  destination_policy_version_id uuid NOT NULL,
  prior_transfer_id uuid NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_transfers_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_transfers_staff_key UNIQUE (id, tenant_id, staff_id),
  CONSTRAINT employment_transfers_distinct_schools CHECK (destination_organization_id <> organization_id),
  -- Verified consent, or a legal-requirement reference, is required (FR-018).
  CONSTRAINT employment_transfers_basis CHECK (
    (consent_ref IS NOT NULL AND consent_verified) OR legal_requirement_ref IS NOT NULL
  ),
  CONSTRAINT employment_transfers_source_policy_fk FOREIGN KEY (source_policy_version_id, tenant_id, organization_id)
    REFERENCES public.employment_policy_versions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT employment_transfers_destination_policy_fk
    FOREIGN KEY (destination_policy_version_id, tenant_id, destination_organization_id)
    REFERENCES public.employment_policy_versions (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT employment_transfers_prior_fk FOREIGN KEY (prior_transfer_id, tenant_id, staff_id)
    REFERENCES public.employment_transfers (id, tenant_id, staff_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_transfers_staff
  ON public.employment_transfers (tenant_id, organization_id, staff_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_employment_transfers_destination
  ON public.employment_transfers (tenant_id, destination_organization_id, created_at DESC);

DROP TRIGGER IF EXISTS employment_transfers_append_only ON public.employment_transfers;
CREATE TRIGGER employment_transfers_append_only
  BEFORE UPDATE OR DELETE ON public.employment_transfers
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_transfers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_transfers_deny_direct ON public.employment_transfers;
CREATE POLICY employment_transfers_deny_direct ON public.employment_transfers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
