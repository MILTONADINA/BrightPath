-- BP-APPLICATION-EXPIRE-001 / FR-010 (features/feature-04-admissions.md).
-- Explicit offer expiry under an approved, versioned deadline policy. The
-- policy has no default: until a school publishes an EXPIRY policy version the
-- service refuses to expire anything (ADMISSIONS.POLICY.NOT_CONFIGURED). The
-- expiry instant is evaluated on the server clock in the tenant's timezone; no
-- client or device clock is stored or accepted here.
--
-- Also extends admission_offers with the EXPIRED terminal state and expired_at.
-- Only ISSUED may leave ISSUED; SUPERSEDED and EXPIRED are terminal.

CREATE TABLE IF NOT EXISTS public.admission_expiry_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  deadline_policy_ref varchar(120) NOT NULL CHECK (length(btrim(deadline_policy_ref)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, version),
  UNIQUE (tenant_id, organization_id, id)
);

CREATE OR REPLACE FUNCTION public.admission_expiry_policy_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission expiry policy versions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_expiry_policy_versions_append_only ON public.admission_expiry_policy_versions;
CREATE TRIGGER admission_expiry_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.admission_expiry_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_expiry_policy_versions_guard();

ALTER TABLE public.admission_expiry_policy_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_expiry_policy_versions_select_tenant" ON public.admission_expiry_policy_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_expiry_policy_versions_insert_tenant" ON public.admission_expiry_policy_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

ALTER TABLE public.admission_offers DROP CONSTRAINT IF EXISTS admission_offers_offer_state_check;
ALTER TABLE public.admission_offers ADD COLUMN IF NOT EXISTS expired_at timestamptz;
ALTER TABLE public.admission_offers
  ADD CONSTRAINT admission_offers_offer_state_check
  CHECK (offer_state IN ('ISSUED', 'SUPERSEDED', 'EXPIRED'));
ALTER TABLE public.admission_offers DROP CONSTRAINT IF EXISTS admission_offers_expired_at_check;
ALTER TABLE public.admission_offers
  ADD CONSTRAINT admission_offers_expired_at_check
  CHECK ((offer_state = 'EXPIRED') = (expired_at IS NOT NULL));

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
  IF OLD.offer_state <> 'ISSUED' AND NEW.offer_state IS DISTINCT FROM OLD.offer_state THEN
    RAISE EXCEPTION 'a % offer cannot change state', OLD.offer_state;
  END IF;
  RETURN NEW;
END;
$$;
