-- BP-ADMISSION-OFFER-ISSUE-001 / FR-006 (features/feature-04-admissions.md).
-- A versioned admission offer issued from an ADMIT decision and the current
-- OFFER_TERMS policy. Issuing an offer creates no enrolment: the offer is a
-- proposal, and only a later response (FR-007) can accept it. Versions are
-- kept; a new version supersedes the current ISSUED one and never rewrites
-- its terms. Terms, expiry, school-local deadline and the response identity
-- (offer id) are retained through replay and supersession.
--
-- Mutability: an offer row may change only offer_state (ISSUED -> SUPERSEDED)
-- and superseded_at, enforced by a trigger.

CREATE TABLE IF NOT EXISTS public.admission_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  policy_version_id uuid NOT NULL,
  offer_version integer NOT NULL CHECK (offer_version >= 1),
  terms_version varchar(60) NOT NULL CHECK (length(terms_version) > 0),
  expires_at timestamptz NOT NULL,
  local_deadline date NOT NULL,
  offer_state varchar(20) NOT NULL DEFAULT 'ISSUED'
    CHECK (offer_state IN ('ISSUED', 'SUPERSEDED')),
  superseded_at timestamptz,
  issued_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((offer_state = 'SUPERSEDED') = (superseded_at IS NOT NULL)),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (tenant_id, organization_id, application_id, offer_version),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_decisions (tenant_id, organization_id, application_id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.admission_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- At most one ISSUED offer per application: the database refuses a second
-- current offer even when two issuers race past the service check.
CREATE UNIQUE INDEX IF NOT EXISTS admission_offers_one_issued
  ON public.admission_offers (tenant_id, organization_id, application_id)
  WHERE offer_state = 'ISSUED';

CREATE OR REPLACE FUNCTION public.admission_offers_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission offers are retained and cannot be deleted';
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.application_id, NEW.decision_id,
      NEW.policy_version_id, NEW.offer_version, NEW.terms_version, NEW.expires_at,
      NEW.local_deadline, NEW.issued_by, NEW.intent_id, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.application_id, OLD.decision_id,
      OLD.policy_version_id, OLD.offer_version, OLD.terms_version, OLD.expires_at,
      OLD.local_deadline, OLD.issued_by, OLD.intent_id, OLD.created_at) THEN
    RAISE EXCEPTION 'admission offer terms are immutable; supersede with a new version';
  END IF;
  IF OLD.offer_state = 'SUPERSEDED' AND NEW.offer_state <> 'SUPERSEDED' THEN
    RAISE EXCEPTION 'a superseded offer cannot return to ISSUED';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_offers_immutable ON public.admission_offers;
CREATE TRIGGER admission_offers_immutable
  BEFORE UPDATE OR DELETE ON public.admission_offers
  FOR EACH ROW EXECUTE FUNCTION public.admission_offers_guard();

CREATE INDEX IF NOT EXISTS idx_admission_offers_application
  ON public.admission_offers (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_offers_select_tenant" ON public.admission_offers
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_offers_insert_tenant" ON public.admission_offers
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
