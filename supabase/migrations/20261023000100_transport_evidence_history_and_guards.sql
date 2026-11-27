-- BPA-TRANSPORT follow-up: make the retained transport records append-only or
-- forward-only below the application, give vehicle evidence a durable client
-- intent, and close the remaining scope/uniqueness gaps in 20261020000100.
--
-- Expand-only on the tables the previous migrations created on this branch:
-- one new table, new columns with defaults, new constraints and triggers. No
-- existing column is changed or removed.
BEGIN;

-- ---------------------------------------------------------------------------
-- Vehicle evidence: every write carries a client intent and is recorded, in
-- full, in an append-only history. A late replay of an older intent finds its
-- history row and changes nothing, so it can never revert newer evidence.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_vehicle_evidence
  ADD COLUMN intent_id UUID NOT NULL DEFAULT gen_random_uuid();

CREATE TABLE public.transport_vehicle_evidence_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  vehicle_id UUID NOT NULL,
  kind VARCHAR(40) NOT NULL,
  expires_at TIMESTAMPTZ,
  reference VARCHAR(255) NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_vehicle_evidence_history_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_vehicle_evidence_history_vehicle_fkey
    FOREIGN KEY (tenant_id, organization_id, vehicle_id)
    REFERENCES public.transport_vehicles(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_vehicle_evidence_history_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_vehicle_evidence_history_kind_check
    CHECK (kind ~ '^[a-z][a-z0-9_]{0,39}$'),
  CONSTRAINT transport_vehicle_evidence_history_reference_check
    CHECK (btrim(reference) <> ''),
  CONSTRAINT transport_vehicle_evidence_history_intent_key
    UNIQUE (tenant_id, intent_id)
);
CREATE INDEX transport_vehicle_evidence_history_vehicle_idx
  ON public.transport_vehicle_evidence_history
  (tenant_id, organization_id, vehicle_id, kind, recorded_at DESC);

-- Evidence that already exists keeps its place in the history.
INSERT INTO public.transport_vehicle_evidence_history
  (tenant_id, organization_id, vehicle_id, kind, expires_at, reference,
   recorded_by, intent_id, recorded_at)
SELECT tenant_id, organization_id, vehicle_id, kind, expires_at, reference,
       recorded_by, intent_id, updated_at
FROM public.transport_vehicle_evidence;

CREATE TRIGGER transport_vehicle_evidence_history_immutable
BEFORE UPDATE OR DELETE ON public.transport_vehicle_evidence_history
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();

-- The live row is the CURRENT value of one (vehicle, kind). It may only move
-- forward under a NEW intent and may never be deleted. Validation runs BEFORE
-- the write; the history row is appended AFTER it, from a separate row trigger.
-- The split matters: Prisma's upsert is INSERT ... ON CONFLICT DO UPDATE, which
-- fires BEFORE INSERT and then BEFORE UPDATE for ONE write, while only the
-- operation that actually happened fires AFTER. Recording from BEFORE would
-- append two rows under one (tenant_id, intent_id) and violate its unique key.
CREATE OR REPLACE FUNCTION public.bpa_transport_guard_evidence_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION '% is a retained record (DELETE)', TG_TABLE_NAME
      USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.intent_id = OLD.intent_id
       OR (to_jsonb(NEW) - ARRAY['expires_at', 'reference', 'recorded_by', 'intent_id', 'updated_at'])
          <> (to_jsonb(OLD) - ARRAY['expires_at', 'reference', 'recorded_by', 'intent_id', 'updated_at'])
    THEN
      RAISE EXCEPTION 'transport_vehicle_evidence changes only under a new intent'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_guard_evidence_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER transport_vehicle_evidence_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.transport_vehicle_evidence
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_guard_evidence_change();

-- SECURITY DEFINER so the history row is written by the function's owner:
-- service_role holds no INSERT on the history table (see the grants below) and
-- cannot forge rows. A reused intent violates the history's unique key.
CREATE OR REPLACE FUNCTION public.bpa_transport_record_evidence_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.transport_vehicle_evidence_history
    (tenant_id, organization_id, vehicle_id, kind, expires_at, reference,
     recorded_by, intent_id)
  VALUES
    (NEW.tenant_id, NEW.organization_id, NEW.vehicle_id, NEW.kind,
     NEW.expires_at, NEW.reference, NEW.recorded_by, NEW.intent_id);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_record_evidence_history() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER transport_vehicle_evidence_history_record
AFTER INSERT OR UPDATE ON public.transport_vehicle_evidence
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_record_evidence_history();

-- ---------------------------------------------------------------------------
-- Vehicle writes: every create or update carries a client intent, recorded once
-- (append-only) with a digest of the request that carried it. A replay of an
-- intent that was applied changes nothing, so a stale PATCH can never overwrite
-- newer values, whether or not it carried evidence.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_vehicle_write_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  vehicle_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  operation VARCHAR(10) NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_vehicle_write_intents_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_vehicle_write_intents_vehicle_fkey
    FOREIGN KEY (tenant_id, organization_id, vehicle_id)
    REFERENCES public.transport_vehicles(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_vehicle_write_intents_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_vehicle_write_intents_operation_check
    CHECK (operation IN ('create', 'update')),
  CONSTRAINT transport_vehicle_write_intents_intent_key
    UNIQUE (tenant_id, intent_id)
);
CREATE INDEX transport_vehicle_write_intents_vehicle_idx
  ON public.transport_vehicle_write_intents (tenant_id, organization_id, vehicle_id);
CREATE TRIGGER transport_vehicle_write_intents_immutable
BEFORE UPDATE OR DELETE ON public.transport_vehicle_write_intents
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();

-- ---------------------------------------------------------------------------
-- Handover authorities: the only source of release authority. A grant is
-- unique per recipient and start, carries a client intent, and the only change
-- it admits is revocation (revoked_at NULL -> a time), never an edit.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_handover_authorities
  ADD COLUMN intent_id UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD CONSTRAINT transport_handover_authorities_intent_key
    UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT transport_handover_authorities_grant_key
    UNIQUE (tenant_id, organization_id, student_id, recipient_ref, valid_from);

CREATE OR REPLACE FUNCTION public.bpa_transport_guard_authority_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION '% is append-only (DELETE)', TG_TABLE_NAME
      USING ERRCODE = '23514';
  END IF;
  IF OLD.revoked_at IS NULL
     AND NEW.revoked_at IS NOT NULL
     AND (to_jsonb(NEW) - 'revoked_at') = (to_jsonb(OLD) - 'revoked_at')
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'transport_handover_authorities can only be revoked, not edited'
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_guard_authority_update() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER transport_handover_authorities_guard
BEFORE UPDATE OR DELETE ON public.transport_handover_authorities
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_guard_authority_update();

-- ---------------------------------------------------------------------------
-- Trip assignments: a seat is open exactly while it has no end time, and its
-- identity (who, which trip, which intent) never changes.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_trip_assignments
  ADD CONSTRAINT transport_trip_assignments_ended_check
    CHECK ((status = 'assigned') = (ended_at IS NULL));

CREATE OR REPLACE FUNCTION public.bpa_transport_guard_assignment_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'transport_trip_assignments is a retained record (DELETE)'
      USING ERRCODE = '23514';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['status', 'consent_ref', 'ended_at', 'updated_at'])
     <> (to_jsonb(OLD) - ARRAY['status', 'consent_ref', 'ended_at', 'updated_at'])
  THEN
    RAISE EXCEPTION 'transport_trip_assignments identity cannot change'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_guard_assignment_update() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER transport_trip_assignments_guard
BEFORE UPDATE OR DELETE ON public.transport_trip_assignments
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_guard_assignment_update();

-- ---------------------------------------------------------------------------
-- A vehicle with trips cannot change school: its trips derive their school from
-- it, so the move would leave them on the old school.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bpa_transport_guard_vehicle_school()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id
     AND EXISTS (
       SELECT 1 FROM public.transport_trips AS trip
       WHERE trip.vehicle_id = OLD.id AND trip.tenant_id = OLD.tenant_id
     )
  THEN
    RAISE EXCEPTION 'a transport vehicle with trips cannot change school'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_guard_vehicle_school() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER bpa_transport_guard_vehicle_school
BEFORE UPDATE OF organization_id ON public.transport_vehicles
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_guard_vehicle_school();

-- ---------------------------------------------------------------------------
-- Assignment intents: a consent reference is never blank or NULL for a new
-- row (NOT VALID: pre-existing legacy receipts that lack one are immutable and
-- stay readable, and fail closed as intent conflicts), the row names its
-- school's organization like every sibling, and the foreign keys on
-- (tenant_id, organization_id) have covering indexes.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_trip_assignment_intents
  ADD CONSTRAINT transport_trip_assignment_intents_consent_check
    CHECK (consent_ref IS NOT NULL AND btrim(consent_ref) <> '') NOT VALID,
  ADD CONSTRAINT transport_trip_assignment_intents_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION;

CREATE INDEX IF NOT EXISTS transport_trips_route_version_idx
  ON public.transport_trips (tenant_id, organization_id, route_version_id);

CREATE INDEX IF NOT EXISTS transport_route_versions_scope_idx
  ON public.transport_route_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS transport_trip_assignment_intents_scope_idx
  ON public.transport_trip_assignment_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS transport_incident_escalations_scope_idx
  ON public.transport_incident_escalations (tenant_id, organization_id);

-- ---------------------------------------------------------------------------
-- RLS on, no policy for anon/authenticated, service_role only.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_vehicle_evidence_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.transport_vehicle_evidence_history FROM anon, authenticated;
-- Supabase's default privileges give service_role ALL on every new table. The
-- history is written only by the SECURITY DEFINER trigger above, so the backend
-- role keeps SELECT and nothing else: no forged INSERT, no TRUNCATE.
REVOKE ALL ON TABLE public.transport_vehicle_evidence_history FROM service_role;
GRANT SELECT ON TABLE public.transport_vehicle_evidence_history TO service_role;

ALTER TABLE public.transport_vehicle_write_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.transport_vehicle_write_intents FROM anon, authenticated;
-- Default ALL would also leave REFERENCES and TRIGGER (and the unused UPDATE/
-- DELETE the row triggers block): strip it, then grant only what the backend uses.
REVOKE ALL ON TABLE public.transport_vehicle_write_intents FROM service_role;
GRANT SELECT, INSERT ON TABLE public.transport_vehicle_write_intents TO service_role;

-- ---------------------------------------------------------------------------
-- Append-only means immune to TRUNCATE and to forged INSERT, not only to row
-- UPDATE/DELETE: row triggers do not fire on TRUNCATE, and service_role holds
-- Supabase's default ALL. Two layers, so each fails closed on its own:
--   1. service_role loses TRUNCATE on every retained transport table (the
--      backend never truncates), and
--   2. a statement-level BEFORE TRUNCATE trigger raises for every other role,
--      the table owner included.
-- (The 20260904220000 boundary migration asserts service_role holds TRUNCATE
-- on every public table only as a postcondition of THAT migration; it runs
-- before these tables exist.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bpa_transport_reject_truncate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained record (TRUNCATE)', TG_TABLE_NAME
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_reject_truncate() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE
  retained_table text;
BEGIN
  FOREACH retained_table IN ARRAY ARRAY[
    'transport_route_versions',
    'transport_vehicle_evidence',
    'transport_vehicle_evidence_history',
    'transport_vehicle_write_intents',
    'transport_trip_assignments',
    'transport_trip_assignment_intents',
    'transport_handover_authorities',
    'transport_custody_events',
    'transport_incidents',
    'transport_incident_escalations'
  ]
  LOOP
    EXECUTE format('REVOKE TRUNCATE ON TABLE public.%I FROM service_role', retained_table);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_transport_reject_truncate()',
      retained_table || '_no_truncate', retained_table
    );
  END LOOP;
END;
$$;

COMMIT;
