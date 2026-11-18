-- BPA-COUNSELING (features/feature-10-counseling.md, FR-005): safeguarding
-- evidence is its own partition, separate from ordinary case notes. A hold keeps
-- evidence under a restricted purpose and a retention authority reference. It
-- can be released only by an authority reference, and never while a legal hold is
-- set. Note versions stay append-only (20261110145311), so editing an ordinary
-- note cannot reach a held row.
--
-- Legal-hold lifting has no route in this migration; that authority is an open
-- question for the owner (see the PR notes).
BEGIN;

CREATE TABLE public.counseling_safeguarding_holds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  purpose VARCHAR(80) NOT NULL,
  retention_authority_ref VARCHAR(120) NOT NULL,
  legal_hold BOOLEAN NOT NULL,
  state VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  placed_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  released_by UUID,
  release_authority_ref VARCHAR(120),
  released_at TIMESTAMPTZ,
  CONSTRAINT counseling_safeguarding_holds_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_safeguarding_holds_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_safeguarding_holds_scope_key
    UNIQUE (tenant_id, organization_id, case_id, id),
  CONSTRAINT counseling_safeguarding_holds_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_safeguarding_holds_purpose_check
    CHECK (btrim(purpose) <> ''),
  CONSTRAINT counseling_safeguarding_holds_authority_check
    CHECK (btrim(retention_authority_ref) <> ''),
  CONSTRAINT counseling_safeguarding_holds_state_check
    CHECK (state IN ('ACTIVE', 'RELEASED')),
  CONSTRAINT counseling_safeguarding_holds_release_check
    CHECK ((state = 'RELEASED') = (released_at IS NOT NULL)
      AND (state = 'RELEASED') = (release_authority_ref IS NOT NULL)),
  CONSTRAINT counseling_safeguarding_holds_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

-- A hold is never deleted. Only an ACTIVE hold without a legal hold may move to
-- RELEASED, once. The service enforces the same rules; this is the second layer.
CREATE OR REPLACE FUNCTION public.bpa_counseling_hold_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'counseling_safeguarding_holds is append-only' USING ERRCODE = '23514';
  END IF;
  IF OLD.state <> 'ACTIVE' THEN
    RAISE EXCEPTION 'safeguarding hold already released' USING ERRCODE = '23514';
  END IF;
  IF OLD.legal_hold THEN
    RAISE EXCEPTION 'safeguarding hold is under legal hold' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_counseling_hold_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER counseling_safeguarding_holds_guard
BEFORE UPDATE OR DELETE ON public.counseling_safeguarding_holds
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_hold_guard();

ALTER TABLE public.counseling_safeguarding_holds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_safeguarding_holds FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_safeguarding_holds_deny_direct ON public.counseling_safeguarding_holds;
CREATE POLICY counseling_safeguarding_holds_deny_direct ON public.counseling_safeguarding_holds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.counseling_safeguarding_holds FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.counseling_safeguarding_holds TO service_role;

COMMIT;
