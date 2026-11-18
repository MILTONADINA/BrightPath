-- US-07.8 / FR-008 (BP-HEALTH-BILLING-001): a financial obligation created from an
-- approved clinical service. The row holds only the minimum financial fields
-- (item reference, currency, amount, payer reference). It never holds a diagnosis,
-- treatment or any clinical free text, and it is never proof of clinical outcome.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_service_obligations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  encounter_id      uuid NOT NULL REFERENCES public.clinic_visits(id) ON DELETE CASCADE,
  creator_actor_id  uuid NOT NULL,
  intent_id         uuid NOT NULL,
  service_item_ref  varchar(64) NOT NULL CHECK (btrim(service_item_ref) <> ''),
  currency_code     char(3) NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  amount            numeric(12, 2) NOT NULL CHECK (amount > 0),
  payer_ref         varchar(64) NOT NULL CHECK (btrim(payer_ref) <> ''),
  -- Financial state only. There is no value that says the clinical service was
  -- delivered or effective.
  obligation_state  text NOT NULL DEFAULT 'open'
                    CHECK (obligation_state IN ('open', 'cancelled')),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_service_obligations_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_service_obligations_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_service_obligations_scope
  ON public.clinical_service_obligations (tenant_id, organization_id, learner_id, created_at);

ALTER TABLE public.clinical_service_obligations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_service_obligations_deny_direct ON public.clinical_service_obligations;
CREATE POLICY clinical_service_obligations_deny_direct ON public.clinical_service_obligations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
