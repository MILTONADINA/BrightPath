-- BP-ADMISSION-CAPACITY-RESERVE-001 / FR-005 (features/feature-04-admissions.md).
-- Exact admission capacity from authoritative reservations, never a mutable
-- counter. A school publishes an append-only capacity version per programme and
-- period (no default: until one exists the reserve operation refuses with a coded
-- error). Each active reservation holds one slot_no in 1..capacity, and a partial
-- unique index refuses a second holder of the same slot, so two candidates cannot
-- take the last place even when both pass the service check.
--
-- A reservation belongs to one ISSUED offer, stores the capacity version it was
-- made under (a later capacity change never invalidates or over-admits it), and
-- leaves RESERVED exactly once: RELEASED (offer superseded) or EXPIRED (offer
-- expired). Reserving creates no acceptance, enrolment, payment or guardian link.

CREATE TABLE IF NOT EXISTS public.admission_capacity_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  programme_id uuid NOT NULL,
  period_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  capacity integer NOT NULL CHECK (capacity BETWEEN 0 AND 100000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, programme_id, period_id, version),
  UNIQUE (tenant_id, organization_id, id)
);

CREATE OR REPLACE FUNCTION public.admission_capacity_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission capacity versions are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_capacity_versions_append_only ON public.admission_capacity_versions;
CREATE TRIGGER admission_capacity_versions_append_only
  BEFORE UPDATE OR DELETE ON public.admission_capacity_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_capacity_versions_guard();

ALTER TABLE public.admission_capacity_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_capacity_versions_select_tenant" ON public.admission_capacity_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_capacity_versions_insert_tenant" ON public.admission_capacity_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- A composite same-scope key so a reservation can only point at an offer of its
-- own tenant and school.
ALTER TABLE public.admission_offers
  ADD CONSTRAINT admission_offers_scope_id_key UNIQUE (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.admission_capacity_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offer_id uuid NOT NULL,
  application_id uuid NOT NULL,
  programme_id uuid NOT NULL,
  period_id uuid NOT NULL,
  capacity_version_id uuid NOT NULL,
  slot_no integer NOT NULL CHECK (slot_no >= 1),
  state varchar(20) NOT NULL DEFAULT 'RESERVED'
    CHECK (state IN ('RESERVED', 'RELEASED', 'EXPIRED')),
  expires_at timestamptz NOT NULL,
  released_at timestamptz,
  reserved_by uuid NOT NULL,
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state = 'RESERVED') = (released_at IS NULL)),
  UNIQUE (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, offer_id)
    REFERENCES public.admission_offers (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, capacity_version_id)
    REFERENCES public.admission_capacity_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- The database refuses a second active holder of one slot, and a second active
-- reservation for one offer.
CREATE UNIQUE INDEX IF NOT EXISTS admission_capacity_reservations_one_slot
  ON public.admission_capacity_reservations
  (tenant_id, organization_id, programme_id, period_id, slot_no)
  WHERE state = 'RESERVED';

CREATE UNIQUE INDEX IF NOT EXISTS admission_capacity_reservations_one_per_offer
  ON public.admission_capacity_reservations (tenant_id, organization_id, offer_id)
  WHERE state = 'RESERVED';

CREATE OR REPLACE FUNCTION public.admission_capacity_reservations_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  version_row public.admission_capacity_versions%ROWTYPE;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission capacity reservations are retained and cannot be deleted';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO version_row FROM public.admission_capacity_versions
      WHERE id = NEW.capacity_version_id
        AND tenant_id = NEW.tenant_id
        AND organization_id = NEW.organization_id;
    IF NOT FOUND
       OR version_row.programme_id <> NEW.programme_id
       OR version_row.period_id <> NEW.period_id THEN
      RAISE EXCEPTION 'reservation does not match its capacity version';
    END IF;
    IF NEW.slot_no > version_row.capacity THEN
      RAISE EXCEPTION 'reservation slot exceeds the capacity of its version';
    END IF;
    IF NEW.state <> 'RESERVED' THEN
      RAISE EXCEPTION 'a reservation starts RESERVED';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.offer_id, NEW.application_id,
      NEW.programme_id, NEW.period_id, NEW.capacity_version_id, NEW.slot_no,
      NEW.expires_at, NEW.reserved_by, NEW.intent_id, NEW.created_at)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.offer_id, OLD.application_id,
      OLD.programme_id, OLD.period_id, OLD.capacity_version_id, OLD.slot_no,
      OLD.expires_at, OLD.reserved_by, OLD.intent_id, OLD.created_at) THEN
    RAISE EXCEPTION 'admission capacity reservation fields are immutable';
  END IF;
  IF OLD.state <> 'RESERVED' AND NEW.state IS DISTINCT FROM OLD.state THEN
    RAISE EXCEPTION 'a released or expired reservation cannot change state';
  END IF;
  IF OLD.state <> 'RESERVED' AND NEW.released_at IS DISTINCT FROM OLD.released_at THEN
    RAISE EXCEPTION 'a released or expired reservation keeps its release time';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admission_capacity_reservations_guard ON public.admission_capacity_reservations;
CREATE TRIGGER admission_capacity_reservations_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.admission_capacity_reservations
  FOR EACH ROW EXECUTE FUNCTION public.admission_capacity_reservations_guard();

CREATE INDEX IF NOT EXISTS idx_admission_capacity_reservations_offer
  ON public.admission_capacity_reservations (tenant_id, organization_id, offer_id);

ALTER TABLE public.admission_capacity_reservations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_capacity_reservations_select_tenant" ON public.admission_capacity_reservations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_capacity_reservations_insert_tenant" ON public.admission_capacity_reservations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
