-- BP-EMPLOYMENT-DECIDE-001 (feature-16 FR-006, FR-020, FR-021, FR-022, US-16.3).
--
-- 1. Widens the policy vocabulary with `employment_decision`: the human decision
--    process policy (waiver step, required reviews) a school must publish. The product
--    supplies no value; with none the decision path refuses (FR-022).
-- 2. Same-scope keys on findings, redundancy proposals and policy versions so the new
--    rows can reference them by (id, tenant, school[, staff]) and never across scope.
-- 3. employment_responses: the employee's own response or accommodation request on one
--    matter (a finding or a redundancy proposal). Append-only, opaque reference only.
-- 4. employment_response_waivers: a human-recorded waiver of the response step, bound to
--    the policy version that defines that step. Silence is never a waiver: a waiver is
--    an explicit row with a recorder and a reason reference.
-- 5. employment_decisions: a high-impact decision (sanction, dismissal, redundancy)
--    whose kind is chosen by the human decider. It cannot exist without its matter, its
--    response or waiver row and its policy version (composite FKs), and its `gates`
--    checklist is closed JSON (only the named keys). A decision ends no employment:
--    there is no transition column and no payroll or staff write.
-- All tables: tenant_id + organization_id NOT NULL, RLS on, deny-direct for client
-- roles (service_role only; the backend adds explicit tenant and school predicates).
BEGIN;

ALTER TABLE public.employment_policy_versions
  DROP CONSTRAINT IF EXISTS employment_policy_versions_policy_kind_check;
ALTER TABLE public.employment_policy_versions
  ADD CONSTRAINT employment_policy_versions_policy_kind_check CHECK (
    policy_kind IN (
      'resignation', 'contract_end', 'retirement', 'death_closure',
      'redundancy_selection', 'employment_decision'
    )
  );

ALTER TABLE public.employment_policy_versions
  DROP CONSTRAINT IF EXISTS employment_policy_versions_scope_key;
ALTER TABLE public.employment_policy_versions
  ADD CONSTRAINT employment_policy_versions_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.employment_findings
  DROP CONSTRAINT IF EXISTS employment_findings_scope_key;
ALTER TABLE public.employment_findings
  ADD CONSTRAINT employment_findings_scope_key UNIQUE (id, tenant_id, organization_id, staff_id);

ALTER TABLE public.employment_complaints
  DROP CONSTRAINT IF EXISTS employment_complaints_scope_key;
ALTER TABLE public.employment_complaints
  ADD CONSTRAINT employment_complaints_scope_key UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.employment_redundancy_proposals
  DROP CONSTRAINT IF EXISTS employment_redundancy_proposals_scope_key;
ALTER TABLE public.employment_redundancy_proposals
  ADD CONSTRAINT employment_redundancy_proposals_scope_key UNIQUE (id, tenant_id, organization_id, staff_id);

CREATE TABLE IF NOT EXISTS public.employment_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  finding_id uuid NULL,
  redundancy_proposal_id uuid NULL,
  intent_id uuid NOT NULL,
  response_kind text NOT NULL CHECK (response_kind IN ('response', 'accommodation_request')),
  response_ref text NOT NULL CHECK (char_length(btrim(response_ref)) BETWEEN 1 AND 200),
  submitted_by uuid NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_responses_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_responses_scope_key UNIQUE (id, tenant_id, organization_id, staff_id),
  CONSTRAINT employment_responses_one_matter CHECK (num_nonnulls(finding_id, redundancy_proposal_id) = 1),
  CONSTRAINT employment_responses_finding_fk FOREIGN KEY (finding_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_findings (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_responses_proposal_fk FOREIGN KEY (redundancy_proposal_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_redundancy_proposals (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_responses_staff
  ON public.employment_responses (tenant_id, organization_id, staff_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.employment_response_waivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  finding_id uuid NULL,
  redundancy_proposal_id uuid NULL,
  intent_id uuid NOT NULL,
  policy_version_id uuid NOT NULL,
  reason_ref text NOT NULL CHECK (char_length(btrim(reason_ref)) BETWEEN 1 AND 200),
  waived_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_response_waivers_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_response_waivers_scope_key UNIQUE (id, tenant_id, organization_id, staff_id),
  CONSTRAINT employment_response_waivers_one_matter CHECK (num_nonnulls(finding_id, redundancy_proposal_id) = 1),
  CONSTRAINT employment_response_waivers_finding_fk FOREIGN KEY (finding_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_findings (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_response_waivers_proposal_fk FOREIGN KEY (redundancy_proposal_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_redundancy_proposals (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_response_waivers_policy_fk FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.employment_policy_versions (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_response_waivers_staff
  ON public.employment_response_waivers (tenant_id, organization_id, staff_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.employment_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  complaint_id uuid NULL,
  finding_id uuid NULL,
  redundancy_proposal_id uuid NULL,
  response_id uuid NULL,
  waiver_id uuid NULL,
  intent_id uuid NOT NULL,
  decision_kind text NOT NULL CHECK (decision_kind IN ('sanction', 'dismissal', 'redundancy')),
  gates jsonb NOT NULL,
  reasons_ref text NOT NULL CHECK (char_length(btrim(reasons_ref)) BETWEEN 1 AND 200),
  policy_version_id uuid NOT NULL,
  effective_at timestamptz NOT NULL,
  decided_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_decisions_scope_key UNIQUE (id, tenant_id, organization_id, staff_id),
  -- A redundancy is decided on a redundancy proposal; a sanction or dismissal on a finding.
  CONSTRAINT employment_decisions_one_matter CHECK (
    num_nonnulls(finding_id, redundancy_proposal_id) = 1
    AND ((decision_kind = 'redundancy') = (redundancy_proposal_id IS NOT NULL))
  ),
  -- The employee response gate: exactly one response row or one recorded waiver.
  CONSTRAINT employment_decisions_response_gate CHECK (num_nonnulls(response_id, waiver_id) = 1),
  -- Closed checklist schema: an object holding only the named gate keys.
  CONSTRAINT employment_decisions_gates_closed CHECK (
    jsonb_typeof(gates) = 'object'
    AND (gates - ARRAY[
      'policy_version_id', 'finding_id', 'redundancy_proposal_id', 'response_id',
      'waiver_id', 'reviews', 'authority_checked_at'
    ]) = '{}'::jsonb
    AND gates ? 'policy_version_id'
    AND gates ? 'authority_checked_at'
    AND (NOT gates ? 'reviews' OR jsonb_typeof(gates -> 'reviews') = 'array')
  ),
  CONSTRAINT employment_decisions_complaint_fk FOREIGN KEY (complaint_id, tenant_id, organization_id)
    REFERENCES public.employment_complaints (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT employment_decisions_finding_fk FOREIGN KEY (finding_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_findings (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_decisions_proposal_fk FOREIGN KEY (redundancy_proposal_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_redundancy_proposals (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_decisions_response_fk FOREIGN KEY (response_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_responses (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_decisions_waiver_fk FOREIGN KEY (waiver_id, tenant_id, organization_id, staff_id)
    REFERENCES public.employment_response_waivers (id, tenant_id, organization_id, staff_id) ON DELETE RESTRICT,
  CONSTRAINT employment_decisions_policy_fk FOREIGN KEY (policy_version_id, tenant_id, organization_id)
    REFERENCES public.employment_policy_versions (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_decisions_staff
  ON public.employment_decisions (tenant_id, organization_id, staff_id, created_at DESC);

DROP TRIGGER IF EXISTS employment_responses_append_only ON public.employment_responses;
CREATE TRIGGER employment_responses_append_only
  BEFORE UPDATE OR DELETE ON public.employment_responses
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_response_waivers_append_only ON public.employment_response_waivers;
CREATE TRIGGER employment_response_waivers_append_only
  BEFORE UPDATE OR DELETE ON public.employment_response_waivers
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_decisions_append_only ON public.employment_decisions;
CREATE TRIGGER employment_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.employment_decisions
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_response_waivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_responses_deny_direct ON public.employment_responses;
CREATE POLICY employment_responses_deny_direct ON public.employment_responses
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_response_waivers_deny_direct ON public.employment_response_waivers;
CREATE POLICY employment_response_waivers_deny_direct ON public.employment_response_waivers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_decisions_deny_direct ON public.employment_decisions;
CREATE POLICY employment_decisions_deny_direct ON public.employment_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
