-- BP-EMPLOYMENT-REDUNDANCY-001 (feature-16 FR-012, FR-022, US-16.3).
--
-- 1. Widens the policy vocabulary with the redundancy selection/consultation policy. The
--    product still supplies no value: a school must publish this policy version, and
--    with none the proposal path refuses (FR-022).
-- 2. employment_redundancy_proposals: a redundancy PROPOSAL recorded only once the
--    configured gates are attached: the bound policy version, a consultation reference,
--    the evidence version, the employee response, the reasons and the appeal window.
--    It is not a decision and writes no employment, payroll or custody effect; the
--    transition path stays refused in this build (FR-012). Append-only, opaque
--    references only (FR-023), RLS on, backend-only.
BEGIN;

ALTER TABLE public.employment_policy_versions
  DROP CONSTRAINT IF EXISTS employment_policy_versions_policy_kind_check;
ALTER TABLE public.employment_policy_versions
  ADD CONSTRAINT employment_policy_versions_policy_kind_check CHECK (
    policy_kind IN (
      'resignation', 'contract_end', 'retirement', 'death_closure', 'redundancy_selection'
    )
  );

CREATE TABLE IF NOT EXISTS public.employment_redundancy_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  policy_version_id uuid NOT NULL,
  consultation_ref text NOT NULL
    CHECK (char_length(btrim(consultation_ref)) BETWEEN 1 AND 200),
  evidence_version_ref text NOT NULL
    CHECK (char_length(btrim(evidence_version_ref)) BETWEEN 1 AND 200),
  employee_response_ref text NOT NULL
    CHECK (char_length(btrim(employee_response_ref)) BETWEEN 1 AND 200),
  reasons_ref text NOT NULL
    CHECK (char_length(btrim(reasons_ref)) BETWEEN 1 AND 200),
  appeal_window_ref text NOT NULL
    CHECK (char_length(btrim(appeal_window_ref)) BETWEEN 1 AND 200),
  proposed_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_redundancy_proposals_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_redundancy_proposals_policy_fk FOREIGN KEY (policy_version_id, tenant_id)
    REFERENCES public.employment_policy_versions (id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_redundancy_proposals_staff
  ON public.employment_redundancy_proposals (tenant_id, staff_id, created_at DESC);

DROP TRIGGER IF EXISTS employment_redundancy_proposals_append_only ON public.employment_redundancy_proposals;
CREATE TRIGGER employment_redundancy_proposals_append_only
  BEFORE UPDATE OR DELETE ON public.employment_redundancy_proposals
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_redundancy_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_redundancy_proposals_deny_direct ON public.employment_redundancy_proposals;
CREATE POLICY employment_redundancy_proposals_deny_direct ON public.employment_redundancy_proposals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
