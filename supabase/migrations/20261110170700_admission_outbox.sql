-- BP-CAND-0200 / FR-021 (features/feature-04-admissions.md). Every authoritative
-- admissions transition commits its state, its idempotency result, its audit fact
-- and one outbox fact in the SAME transaction; a failed outbox write rolls the
-- transition back, so no state exists without its fact.
--
-- The outbox row is an intent to tell another component (notice, delivery,
-- projection) that a transition happened. It carries identifiers and state names
-- only, never applicant identity, contact data or evidence content (FR-020).
-- Delivery is external work: a row is PENDING until a relay confirms it, and an
-- unconfirmed delivery is INDETERMINATE, never an admission outcome. A row may
-- change only delivery_state, attempts and delivered_at, and never leaves DELIVERED.
--
-- One fact per (aggregate, event): the unique key is what makes a replayed or
-- recovered transition write its fact exactly once.

CREATE TABLE IF NOT EXISTS public.admission_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  event_type varchar(60) NOT NULL CHECK (length(event_type) > 0),
  aggregate_type varchar(60) NOT NULL CHECK (length(aggregate_type) > 0),
  aggregate_id uuid NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  delivery_state varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (delivery_state IN ('PENDING', 'DELIVERED', 'INDETERMINATE', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((delivery_state = 'DELIVERED') = (delivered_at IS NOT NULL)),
  UNIQUE (tenant_id, aggregate_type, aggregate_id, event_type)
);

CREATE OR REPLACE FUNCTION public.admission_outbox_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission outbox facts are retained and cannot be deleted';
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.event_type, NEW.aggregate_type,
      NEW.aggregate_id, NEW.payload, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.event_type, OLD.aggregate_type,
      OLD.aggregate_id, OLD.payload, OLD.created_at) THEN
    RAISE EXCEPTION 'admission outbox facts are immutable; only delivery state changes';
  END IF;
  IF OLD.delivery_state = 'DELIVERED' AND NEW.delivery_state <> 'DELIVERED' THEN
    RAISE EXCEPTION 'a delivered outbox fact cannot be reopened';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_outbox_guard ON public.admission_outbox;
CREATE TRIGGER admission_outbox_guard
  BEFORE UPDATE OR DELETE ON public.admission_outbox
  FOR EACH ROW EXECUTE FUNCTION public.admission_outbox_guard();

CREATE INDEX IF NOT EXISTS idx_admission_outbox_undelivered
  ON public.admission_outbox (tenant_id, created_at)
  WHERE delivery_state <> 'DELIVERED';

ALTER TABLE public.admission_outbox ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_outbox_select_tenant" ON public.admission_outbox
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_outbox_insert_tenant" ON public.admission_outbox
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
