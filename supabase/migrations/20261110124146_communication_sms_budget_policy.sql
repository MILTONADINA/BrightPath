-- BP-COMMS-SMS-DISCLOSURE-AC-001 / BP-COMMS-SMS-BUDGET-001 (features/feature-09 FR-017).
-- A tenant's SMS segment budget is a versioned, append-only policy value. There is
-- no default: while no version exists for a tenant, every SMS send for that tenant is
-- refused before any provider effect (fail closed). OWNER-PROVIDER-001 has not
-- approved any cost or limit, so this table starts empty in every environment.
BEGIN;

CREATE TABLE IF NOT EXISTS public.communication_sms_budget_policies (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  version                  integer NOT NULL CHECK (version >= 1),
  max_segments_per_send    integer NOT NULL CHECK (max_segments_per_send BETWEEN 1 AND 100000),
  intent_id                uuid NOT NULL,
  request_digest           text NOT NULL CHECK (char_length(request_digest) = 64),
  actor_id                 uuid NOT NULL,
  effective_from           timestamptz NOT NULL DEFAULT now(),
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_sms_budget_policies_version_key UNIQUE (tenant_id, version),
  CONSTRAINT communication_sms_budget_policies_intent_key UNIQUE (tenant_id, intent_id)
);

-- Append-only: a budget version is evidence for the sends it admitted.
CREATE OR REPLACE FUNCTION public.communication_sms_budget_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS communication_sms_budget_policies_guard ON public.communication_sms_budget_policies;
CREATE TRIGGER communication_sms_budget_policies_guard
  BEFORE UPDATE OR DELETE ON public.communication_sms_budget_policies
  FOR EACH ROW EXECUTE FUNCTION public.communication_sms_budget_append_only_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.communication_sms_budget_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_sms_budget_policies_deny_direct ON public.communication_sms_budget_policies;
CREATE POLICY communication_sms_budget_policies_deny_direct ON public.communication_sms_budget_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
