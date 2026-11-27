-- BPA-COUNSELING (features/feature-10-counseling.md, FR-003, LB-08): authorized
-- counseling disclosure. Two new partitions:
--
--   counseling_policy_versions   school counseling policy values (lawful bases and
--                                whether requester and authorizer must differ),
--                                versioned and append-only. There is NO default and
--                                no seed row: until a competent authority publishes
--                                a version, every disclosure operation is refused
--                                with COUNSELING.POLICY.ABSENT (LB-08).
--   counseling_disclosures       one request per intent; PENDING until decided, then
--                                APPROVED or REJECTED. A decided row is immutable.
--
-- Every table carries tenant_id and organization_id with composite same-scope keys.
-- RLS is enabled and denies anon/authenticated; service_role is granted only what
-- the backend uses. Earlier tables come from 20261110145311 and 20261110151134.
BEGIN;

CREATE TABLE public.counseling_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  version INTEGER NOT NULL,
  lawful_bases TEXT[] NOT NULL,
  separation_of_duty_required BOOLEAN NOT NULL,
  published_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_policy_versions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_policy_versions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT counseling_policy_versions_version_check
    CHECK (version >= 1),
  CONSTRAINT counseling_policy_versions_bases_check
    CHECK (cardinality(lawful_bases) > 0)
);

CREATE TABLE public.counseling_disclosures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  reason TEXT NOT NULL,
  recipient TEXT NOT NULL,
  lawful_basis_code VARCHAR(40) NOT NULL,
  fields TEXT[] NOT NULL,
  urgency VARCHAR(20) NOT NULL,
  state VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  policy_version INTEGER NOT NULL,
  requested_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  decided_by UUID,
  decision_reason_code VARCHAR(40),
  decision_intent_id UUID,
  decision_digest VARCHAR(64),
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_disclosures_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_disclosures_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_disclosures_scope_key
    UNIQUE (tenant_id, organization_id, case_id, id),
  CONSTRAINT counseling_disclosures_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_disclosures_decision_intent_key
    UNIQUE (tenant_id, decision_intent_id),
  CONSTRAINT counseling_disclosures_reason_check
    CHECK (btrim(reason) <> ''),
  CONSTRAINT counseling_disclosures_recipient_check
    CHECK (btrim(recipient) <> ''),
  CONSTRAINT counseling_disclosures_fields_check
    CHECK (cardinality(fields) > 0),
  CONSTRAINT counseling_disclosures_urgency_check
    CHECK (urgency IN ('EMERGENCY', 'ROUTINE')),
  CONSTRAINT counseling_disclosures_state_check
    CHECK (state IN ('PENDING', 'APPROVED', 'REJECTED')),
  CONSTRAINT counseling_disclosures_decided_check
    CHECK ((state = 'PENDING') = (decided_at IS NULL)),
  CONSTRAINT counseling_disclosures_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

-- Policy versions are append-only (reuses the counseling rejection function).
CREATE TRIGGER counseling_policy_versions_append_only
BEFORE UPDATE OR DELETE ON public.counseling_policy_versions
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_reject_change();

-- A decided disclosure is immutable: only PENDING may move, once, and no row is
-- ever deleted. The decision route also updates only PENDING rows.
CREATE OR REPLACE FUNCTION public.bpa_counseling_disclosure_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'counseling_disclosures is append-only' USING ERRCODE = '23514';
  END IF;
  IF OLD.state <> 'PENDING' THEN
    RAISE EXCEPTION 'counseling disclosure already decided' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_counseling_disclosure_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER counseling_disclosures_decided_guard
BEFORE UPDATE OR DELETE ON public.counseling_disclosures
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_disclosure_guard();

-- Literal DDL (one block per table) so the RLS lint can replay it.
ALTER TABLE public.counseling_policy_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_policy_versions FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_policy_versions_deny_direct ON public.counseling_policy_versions;
CREATE POLICY counseling_policy_versions_deny_direct ON public.counseling_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_disclosures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_disclosures FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_disclosures_deny_direct ON public.counseling_disclosures;
CREATE POLICY counseling_disclosures_deny_direct ON public.counseling_disclosures
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.counseling_policy_versions FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_policy_versions TO service_role;

REVOKE ALL ON TABLE public.counseling_disclosures FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.counseling_disclosures TO service_role;

COMMIT;
