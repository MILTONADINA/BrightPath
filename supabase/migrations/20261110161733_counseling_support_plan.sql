-- BPA-COUNSELING (features/feature-10-counseling.md FR-006, BP-COUNSEL-SUPPORT-PLAN-001):
-- the support plan and its shared actions, plus the safety actions that the
-- share withdrawal must never suppress. Three partitions, each with its own
-- capability:
--
--   counseling_support_plans     one row per saved plan version; append-only.
--   counseling_support_actions   one recipient-specific action per share. The text
--                                is encrypted and never copies note content. The row
--                                is withdrawn at most once: only revoked_at may be
--                                set, and only from NULL.
--   counseling_safety_actions    authorized safety actions; append-only. Nothing here
--                                reads the share rows, so withdrawing a share cannot
--                                suppress a safety action.
--
-- Every table carries tenant_id and organization_id with a composite same-scope
-- key onto counseling_cases, and an intent unique per tenant. RLS is enabled and
-- denies anon/authenticated. Earlier tables come from 20261110145311 and
-- 20261110160937.
BEGIN;

CREATE TABLE public.counseling_support_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  version INTEGER NOT NULL,
  goals_encrypted TEXT NOT NULL,
  authored_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_support_plans_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_support_plans_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_support_plans_version_key UNIQUE (tenant_id, case_id, version),
  CONSTRAINT counseling_support_plans_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_support_plans_version_check CHECK (version >= 1),
  CONSTRAINT counseling_support_plans_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

CREATE TABLE public.counseling_support_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  recipient_principal_id UUID NOT NULL,
  action_text_encrypted TEXT NOT NULL,
  consent_ref VARCHAR(120) NOT NULL,
  shared_by UUID NOT NULL,
  shared_until TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_support_actions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_support_actions_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_support_actions_scope_key
    UNIQUE (tenant_id, organization_id, case_id, id),
  CONSTRAINT counseling_support_actions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_support_actions_consent_check CHECK (btrim(consent_ref) <> ''),
  CONSTRAINT counseling_support_actions_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

CREATE TABLE public.counseling_safety_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  action_code VARCHAR(40) NOT NULL,
  recipient_principal_id UUID NOT NULL,
  performed_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_safety_actions_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_safety_actions_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_safety_actions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_safety_actions_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

-- Plan versions and safety actions are append-only (the counseling rejection
-- function is reused).
CREATE TRIGGER counseling_support_plans_append_only
BEFORE UPDATE OR DELETE ON public.counseling_support_plans
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_reject_change();

CREATE TRIGGER counseling_safety_actions_append_only
BEFORE UPDATE OR DELETE ON public.counseling_safety_actions
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_reject_change();

-- A share is never deleted, and only its withdrawal may change: revoked_at may be
-- set once, from NULL; every other column is frozen.
CREATE OR REPLACE FUNCTION public.bpa_counseling_support_action_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'counseling_support_actions is append-only' USING ERRCODE = '23514';
  END IF;
  IF OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'counseling support action already withdrawn' USING ERRCODE = '23514';
  END IF;
  IF NEW.revoked_at IS NULL THEN
    RAISE EXCEPTION 'counseling support action may only be withdrawn' USING ERRCODE = '23514';
  END IF;
  IF ROW(NEW.id, NEW.tenant_id, NEW.organization_id, NEW.case_id,
         NEW.recipient_principal_id, NEW.action_text_encrypted, NEW.consent_ref,
         NEW.shared_by, NEW.shared_until, NEW.intent_id, NEW.request_digest, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.tenant_id, OLD.organization_id, OLD.case_id,
         OLD.recipient_principal_id, OLD.action_text_encrypted, OLD.consent_ref,
         OLD.shared_by, OLD.shared_until, OLD.intent_id, OLD.request_digest, OLD.created_at) THEN
    RAISE EXCEPTION 'counseling support action is frozen except its withdrawal' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_counseling_support_action_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER counseling_support_actions_guard
BEFORE UPDATE OR DELETE ON public.counseling_support_actions
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_support_action_guard();

-- RLS: literal DDL per table (replayable by the migration gate).
ALTER TABLE public.counseling_support_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_support_plans FROM anon, authenticated;
CREATE POLICY counseling_support_plans_deny_direct ON public.counseling_support_plans
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_support_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_support_actions FROM anon, authenticated;
CREATE POLICY counseling_support_actions_deny_direct ON public.counseling_support_actions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_safety_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_safety_actions FROM anon, authenticated;
CREATE POLICY counseling_safety_actions_deny_direct ON public.counseling_safety_actions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.counseling_support_plans FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_support_plans TO service_role;

REVOKE ALL ON TABLE public.counseling_support_actions FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_support_actions TO service_role;
GRANT UPDATE (revoked_at) ON TABLE public.counseling_support_actions TO service_role;

REVOKE ALL ON TABLE public.counseling_safety_actions FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_safety_actions TO service_role;

COMMIT;
