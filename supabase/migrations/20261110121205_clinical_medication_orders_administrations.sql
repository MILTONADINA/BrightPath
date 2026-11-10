-- US-07.3 / FR-003 and US-07.4 / FR-004 (BP-HEALTH-MEDICATION-ORDER-001,
-- BP-HEALTH-MEDICATION-ADMINISTER-001). A medication order and a medication
-- administration are distinct, append-only records. An order never counts as an
-- administration. The software stores references only: no numeric dose is
-- stored or defaulted; the dosing statement is an approved reference.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_medication_orders (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id             uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  prescriber_actor_id    uuid NOT NULL,
  intent_id              uuid NOT NULL,
  order_group_id         uuid NOT NULL,
  version_no             integer NOT NULL CHECK (version_no >= 1),
  medication_ref        varchar(64) NOT NULL CHECK (btrim(medication_ref) <> ''),
  dose_instruction_ref   varchar(64) NOT NULL CHECK (btrim(dose_instruction_ref) <> ''),
  safety_review_ref      varchar(64) NOT NULL CHECK (btrim(safety_review_ref) <> ''),
  effect_digest          char(64) NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_medication_orders_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_medication_orders_group_version_key
    UNIQUE (tenant_id, order_group_id, version_no),
  CONSTRAINT clinical_medication_orders_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_medication_orders_scope
  ON public.clinical_medication_orders (tenant_id, organization_id, learner_id, created_at);

CREATE TABLE IF NOT EXISTS public.clinical_medication_administrations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id           uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  order_id             uuid NOT NULL REFERENCES public.clinical_medication_orders(id) ON DELETE CASCADE,
  order_group_id       uuid NOT NULL,
  order_version_no     integer NOT NULL CHECK (order_version_no >= 1),
  administered_by      uuid NOT NULL,
  intent_id            uuid NOT NULL,
  checks               jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(checks) = 'array'),
  effect_digest        char(64) NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_medication_administrations_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_medication_administrations_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_medication_administrations_scope
  ON public.clinical_medication_administrations (tenant_id, order_group_id, created_at);

-- Orders and administrations are attributable history: never edited or deleted.
-- A new order version is a new row; a correction is recorded as a later event.
CREATE OR REPLACE FUNCTION public.clinical_medication_records_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'clinical medication records are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS clinical_medication_orders_immutable ON public.clinical_medication_orders;
CREATE TRIGGER clinical_medication_orders_immutable
  BEFORE UPDATE OR DELETE ON public.clinical_medication_orders
  FOR EACH ROW EXECUTE FUNCTION public.clinical_medication_records_immutable();

DROP TRIGGER IF EXISTS clinical_medication_administrations_immutable ON public.clinical_medication_administrations;
CREATE TRIGGER clinical_medication_administrations_immutable
  BEFORE UPDATE OR DELETE ON public.clinical_medication_administrations
  FOR EACH ROW EXECUTE FUNCTION public.clinical_medication_records_immutable();

ALTER TABLE public.clinical_medication_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_medication_administrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_medication_orders_deny_direct ON public.clinical_medication_orders;
CREATE POLICY clinical_medication_orders_deny_direct ON public.clinical_medication_orders
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS clinical_medication_administrations_deny_direct ON public.clinical_medication_administrations;
CREATE POLICY clinical_medication_administrations_deny_direct ON public.clinical_medication_administrations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
