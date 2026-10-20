-- BPA-TRANSPORT (feature 38): custody-grade school transport records.
--
-- Expand-only. Adds the tables the backend needs to treat boarding, alighting,
-- handover authority and incidents as authorized child-custody transitions
-- with minimum location data. Nothing here enables an operation: every
-- transport row stays disabled and denied at the server until a signed release
-- profile admits it (ADR-007), and the manual procedure is independent.
--
-- Scope: every table carries tenant_id and the ADR-006 leaf organization_id
-- with composite same-scope foreign keys. A NULL organization_id is never a
-- wildcard. RLS is enabled with no policy for anon/authenticated and every
-- grant to those roles is revoked: the backend (service_role, which bypasses
-- RLS) is the only reader/writer and predicates tenant + school explicitly.
--
-- Data minimisation (SC-004): there is no address, coordinate, trail, photo,
-- phone number or outbound-contact column anywhere in this migration.
--
-- Reversible until contract: a rollback drops the new tables, the four new
-- transport_trips columns, their trigger and the helper functions; no existing
-- column is changed or removed.

BEGIN;

-- ---------------------------------------------------------------------------
-- Composite same-scope identity keys on the parents this feature references.
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_students_tenant_org_identity
  ON public.students (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_vehicles_tenant_org_identity
  ON public.transport_vehicles (tenant_id, organization_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_routes_tenant_org_identity
  ON public.transport_routes (tenant_id, organization_id, id);

-- ---------------------------------------------------------------------------
-- Immutable route versions: a trip keeps the version it was scheduled on.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_route_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  route_id UUID NOT NULL,
  version INTEGER NOT NULL,
  -- Minimum projection only: [{order,label,pickupTime,dropoffTime}]. Never a
  -- learner, an address or a free-text location description.
  stops JSONB NOT NULL,
  published_by UUID NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  CONSTRAINT transport_route_versions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_route_versions_route_fkey
    FOREIGN KEY (tenant_id, organization_id, route_id)
    REFERENCES public.transport_routes(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_route_versions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_route_versions_version_check CHECK (version >= 1),
  CONSTRAINT transport_route_versions_stops_check
    CHECK (jsonb_typeof(stops) = 'array' AND jsonb_array_length(stops) >= 1),
  CONSTRAINT transport_route_versions_route_version_key
    UNIQUE (tenant_id, route_id, version),
  CONSTRAINT transport_route_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT transport_route_versions_scope_key
    UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX transport_route_versions_route_idx
  ON public.transport_route_versions (tenant_id, route_id, version DESC);

-- ---------------------------------------------------------------------------
-- Trips: add the leaf school, the route version they were scheduled on and the
-- client intent id that makes creating a trip durably idempotent.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_trips
  ADD COLUMN IF NOT EXISTS organization_id UUID,
  ADD COLUMN IF NOT EXISTS route_version_id UUID,
  ADD COLUMN IF NOT EXISTS intent_id UUID,
  ADD COLUMN IF NOT EXISTS intent_digest TEXT;

-- One trip per (tenant, intent). Trips created before this migration carry no
-- intent (NULL), and NULLs never collide, so the index is safe on existing data.
-- The digest binds the creation payload to its intent: trips are editable, so a
-- replay is judged against what was requested, not against the current row.
CREATE UNIQUE INDEX IF NOT EXISTS transport_trips_intent_key
  ON public.transport_trips (tenant_id, intent_id);

ALTER TABLE public.transport_trips
  ADD CONSTRAINT transport_trips_intent_digest_check
    CHECK ((intent_id IS NULL) = (intent_digest IS NULL));

-- A vehicle belongs to exactly one school, so the backfill is unambiguous.
UPDATE public.transport_trips AS trip
SET organization_id = vehicle.organization_id
FROM public.transport_vehicles AS vehicle
WHERE trip.organization_id IS NULL
  AND vehicle.id = trip.vehicle_id
  AND vehicle.tenant_id = trip.tenant_id;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.transport_trips WHERE organization_id IS NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23502',
      MESSAGE = 'transport trip organization ownership is ambiguous',
      HINT = 'Every trip must reference a vehicle of its own tenant.';
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_trips_tenant_org_identity
  ON public.transport_trips (tenant_id, organization_id, id);

ALTER TABLE public.transport_trips
  ADD CONSTRAINT transport_trips_route_version_fkey
    FOREIGN KEY (tenant_id, organization_id, route_version_id)
    REFERENCES public.transport_route_versions(tenant_id, organization_id, id)
    ON DELETE NO ACTION;

-- Expand/contract: the previous application writes trips without these columns.
-- Derive the canonical school from the vehicle and keep the route version
-- consistent so an application-first or migration-first rollout both leave a
-- scoped row. organization_id stays nullable until a later contract migration.
CREATE OR REPLACE FUNCTION public.bpa_transport_set_trip_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  vehicle_organization_id uuid;
  version_route_id uuid;
BEGIN
  SELECT vehicle.organization_id INTO vehicle_organization_id
  FROM public.transport_vehicles AS vehicle
  WHERE vehicle.id = NEW.vehicle_id AND vehicle.tenant_id = NEW.tenant_id;
  IF vehicle_organization_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23503',
      MESSAGE = 'transport trip vehicle does not belong to tenant';
  END IF;
  IF NEW.organization_id IS NOT NULL
     AND NEW.organization_id <> vehicle_organization_id THEN
    RAISE EXCEPTION USING ERRCODE = '23514',
      MESSAGE = 'transport trip school differs from its vehicle school';
  END IF;
  NEW.organization_id := vehicle_organization_id;
  IF NEW.route_version_id IS NOT NULL THEN
    SELECT version.route_id INTO version_route_id
    FROM public.transport_route_versions AS version
    WHERE version.id = NEW.route_version_id
      AND version.tenant_id = NEW.tenant_id
      AND version.organization_id = vehicle_organization_id;
    IF version_route_id IS DISTINCT FROM NEW.route_id THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'transport trip route version does not belong to its route';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_set_trip_scope() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS bpa_transport_set_trip_scope ON public.transport_trips;
CREATE TRIGGER bpa_transport_set_trip_scope
BEFORE INSERT OR UPDATE OF tenant_id, vehicle_id, organization_id,
  route_id, route_version_id
  ON public.transport_trips
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_set_trip_scope();

-- ---------------------------------------------------------------------------
-- Vehicle safety evidence. records_complete is COMPUTED by the backend from
-- these rows and the school policy; "safe" is never stored or claimed.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_vehicle_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  vehicle_id UUID NOT NULL,
  kind VARCHAR(40) NOT NULL,
  expires_at TIMESTAMPTZ,
  reference VARCHAR(255) NOT NULL,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_vehicle_evidence_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_vehicle_evidence_vehicle_fkey
    FOREIGN KEY (tenant_id, organization_id, vehicle_id)
    REFERENCES public.transport_vehicles(tenant_id, organization_id, id)
    ON DELETE CASCADE,
  CONSTRAINT transport_vehicle_evidence_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_vehicle_evidence_kind_check
    CHECK (kind ~ '^[a-z][a-z0-9_]{0,39}$'),
  CONSTRAINT transport_vehicle_evidence_reference_check
    CHECK (btrim(reference) <> ''),
  CONSTRAINT transport_vehicle_evidence_vehicle_kind_key
    UNIQUE (tenant_id, vehicle_id, kind)
);
CREATE INDEX transport_vehicle_evidence_vehicle_idx
  ON public.transport_vehicle_evidence (tenant_id, organization_id, vehicle_id);

-- ---------------------------------------------------------------------------
-- Trip assignments: one learner on one trip. Capacity is enforced by the
-- backend inside a serializable transaction against the trip's vehicle.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_trip_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  trip_id UUID NOT NULL,
  student_id UUID NOT NULL,
  consent_ref VARCHAR(100) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'assigned',
  intent_id UUID NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  CONSTRAINT transport_trip_assignments_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_trip_assignments_trip_fkey
    FOREIGN KEY (tenant_id, organization_id, trip_id)
    REFERENCES public.transport_trips(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_trip_assignments_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_trip_assignments_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_trip_assignments_status_check
    CHECK (status IN ('assigned', 'ended', 'cancelled')),
  CONSTRAINT transport_trip_assignments_consent_check
    CHECK (btrim(consent_ref) <> ''),
  CONSTRAINT transport_trip_assignments_trip_student_key
    UNIQUE (tenant_id, trip_id, student_id),
  CONSTRAINT transport_trip_assignments_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT transport_trip_assignments_scope_key
    UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX transport_trip_assignments_trip_idx
  ON public.transport_trip_assignments (tenant_id, organization_id, trip_id, status);
CREATE INDEX transport_trip_assignments_student_idx
  ON public.transport_trip_assignments (tenant_id, organization_id, student_id);

-- Every client intent that created or re-seated an assignment, append-only. The
-- assignment row keeps the intent it was CREATED under; a later re-seat of an
-- ended seat records its own intent here, so a replay of ANY earlier intent is
-- still recognised as that seat's request instead of being taken for a new one.
CREATE TABLE public.transport_trip_assignment_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  assignment_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_trip_assignment_intents_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_trip_assignment_intents_assignment_fkey
    FOREIGN KEY (tenant_id, organization_id, assignment_id)
    REFERENCES public.transport_trip_assignments(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_trip_assignment_intents_intent_key
    UNIQUE (tenant_id, intent_id)
);
CREATE INDEX transport_trip_assignment_intents_assignment_idx
  ON public.transport_trip_assignment_intents (tenant_id, assignment_id);

-- ---------------------------------------------------------------------------
-- Handover authorities: the ONLY source of release authority. A legacy
-- student_guardians.can_pickup flag or a stored phone number grants nothing.
-- OPEN: the specification names no operation that creates or revokes a row;
-- the endpoint, its capability and the guardian custody/consent model (LB-08)
-- are an owner decision, so none is invented here.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_handover_authorities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL,
  recipient_ref VARCHAR(100) NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transport_handover_authorities_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_handover_authorities_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_handover_authorities_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_handover_authorities_recipient_check
    CHECK (btrim(recipient_ref) <> ''),
  CONSTRAINT transport_handover_authorities_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from)
);
CREATE INDEX transport_handover_authorities_student_idx
  ON public.transport_handover_authorities
  (tenant_id, organization_id, student_id, recipient_ref);

-- ---------------------------------------------------------------------------
-- Custody events: append-only. `uncertain` is a state, never deleted; a human
-- clears it by APPENDING an uncertain_resolved event.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_custody_events (
  id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  trip_id UUID NOT NULL,
  student_id UUID NOT NULL,
  kind VARCHAR(24) NOT NULL,
  recorded_by UUID NOT NULL,
  recipient_ref VARCHAR(100),
  verification_ref VARCHAR(100),
  resolves_event_id UUID,
  reason VARCHAR(1000),
  captured_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  location_present BOOLEAN NOT NULL DEFAULT false,
  stop_label VARCHAR(100),
  -- The client-generated uuid is unique PER TENANT, never globally: a uuid
  -- another tenant already used must neither collide with this tenant's write
  -- nor reveal, by a different answer, that it exists elsewhere.
  CONSTRAINT transport_custody_events_pkey PRIMARY KEY (tenant_id, id),
  CONSTRAINT transport_custody_events_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_custody_events_assignment_fkey
    FOREIGN KEY (tenant_id, trip_id, student_id)
    REFERENCES public.transport_trip_assignments(tenant_id, trip_id, student_id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_custody_events_trip_fkey
    FOREIGN KEY (tenant_id, organization_id, trip_id)
    REFERENCES public.transport_trips(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_custody_events_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_custody_events_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_custody_events_resolves_fkey
    FOREIGN KEY (tenant_id, resolves_event_id)
    REFERENCES public.transport_custody_events(tenant_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_custody_events_kind_check
    CHECK (kind IN ('boarded', 'alighted', 'uncertain', 'uncertain_resolved')),
  -- A release names a verified recipient reference and its verification
  -- reference: a boarded flag or a phone number can never authorize it.
  CONSTRAINT transport_custody_events_release_check CHECK (
    kind <> 'alighted'
    OR (btrim(coalesce(recipient_ref, '')) <> ''
        AND btrim(coalesce(verification_ref, '')) <> '')
  ),
  CONSTRAINT transport_custody_events_resolution_check CHECK (
    (kind = 'uncertain_resolved'
      AND resolves_event_id IS NOT NULL
      AND btrim(coalesce(reason, '')) <> ''
      AND btrim(coalesce(verification_ref, '')) <> '')
    OR (kind <> 'uncertain_resolved' AND resolves_event_id IS NULL)
  ),
  -- Coarse label only, and only when a location was actually captured.
  CONSTRAINT transport_custody_events_location_check
    CHECK (location_present OR stop_label IS NULL)
);
CREATE UNIQUE INDEX transport_custody_events_one_boarded_key
  ON public.transport_custody_events (tenant_id, trip_id, student_id)
  WHERE kind = 'boarded';
CREATE UNIQUE INDEX transport_custody_events_one_alighted_key
  ON public.transport_custody_events (tenant_id, trip_id, student_id)
  WHERE kind = 'alighted';
CREATE UNIQUE INDEX transport_custody_events_one_uncertain_key
  ON public.transport_custody_events (tenant_id, trip_id, student_id)
  WHERE kind = 'uncertain';
CREATE UNIQUE INDEX transport_custody_events_one_resolution_key
  ON public.transport_custody_events (tenant_id, resolves_event_id)
  WHERE kind = 'uncertain_resolved';
CREATE INDEX transport_custody_events_trip_idx
  ON public.transport_custody_events
  (tenant_id, organization_id, trip_id, captured_at);

-- ---------------------------------------------------------------------------
-- Incidents: a report, never a finding. No outbound or finding columns exist.
-- ---------------------------------------------------------------------------
CREATE TABLE public.transport_incidents (
  id UUID NOT NULL,
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  trip_id UUID NOT NULL,
  student_id UUID,
  kind VARCHAR(40) NOT NULL,
  summary VARCHAR(2000),
  location_present BOOLEAN NOT NULL DEFAULT false,
  stop_label VARCHAR(100),
  escalation_state VARCHAR(16) NOT NULL DEFAULT 'none',
  recorded_by UUID NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Per-tenant client uuid, as for custody events above.
  CONSTRAINT transport_incidents_pkey PRIMARY KEY (tenant_id, id),
  CONSTRAINT transport_incidents_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_incidents_trip_fkey
    FOREIGN KEY (tenant_id, organization_id, trip_id)
    REFERENCES public.transport_trips(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_incidents_student_fkey
    FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_incidents_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_incidents_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT transport_incidents_kind_check
    CHECK (kind ~ '^[a-z][a-z0-9_]{1,39}$'),
  CONSTRAINT transport_incidents_escalation_check
    CHECK (escalation_state IN ('none', 'escalated')),
  CONSTRAINT transport_incidents_location_check
    CHECK (location_present OR stop_label IS NULL)
);
CREATE INDEX transport_incidents_scope_idx
  ON public.transport_incidents
  (tenant_id, organization_id, captured_at DESC, id DESC);

CREATE TABLE public.transport_incident_escalations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  incident_id UUID NOT NULL,
  escalated_by UUID NOT NULL,
  authority_class VARCHAR(40) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  escalated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  CONSTRAINT transport_incident_escalations_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT transport_incident_escalations_incident_fkey
    FOREIGN KEY (tenant_id, organization_id, incident_id)
    REFERENCES public.transport_incidents(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT transport_incident_escalations_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT transport_incident_escalations_authority_check
    CHECK (authority_class ~ '^[a-z][a-z0-9_]{1,39}$'),
  CONSTRAINT transport_incident_escalations_reason_check
    CHECK (btrim(reason) <> ''),
  CONSTRAINT transport_incident_escalations_intent_key
    UNIQUE (tenant_id, intent_id),
  -- An incident is escalated once; a second act (even under another intent id)
  -- is a duplicate of the first, never a second row.
  CONSTRAINT transport_incident_escalations_incident_key
    UNIQUE (tenant_id, incident_id)
);

-- ---------------------------------------------------------------------------
-- Immutability and the custody state machine, enforced below the application.
-- Retention/erasure (LB-08) is a server-enforced expiry job that must opt in
-- with SET LOCAL brightpath.transport_retention_purge = 'on'; until that job
-- exists no row of these tables can be deleted.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bpa_transport_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND current_setting('brightpath.transport_retention_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_reject_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER transport_route_versions_immutable
BEFORE UPDATE OR DELETE ON public.transport_route_versions
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();
CREATE TRIGGER transport_trip_assignment_intents_immutable
BEFORE UPDATE OR DELETE ON public.transport_trip_assignment_intents
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();
CREATE TRIGGER transport_custody_events_immutable
BEFORE UPDATE OR DELETE ON public.transport_custody_events
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();
CREATE TRIGGER transport_incident_escalations_immutable
BEFORE UPDATE OR DELETE ON public.transport_incident_escalations
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_reject_change();

-- An incident report is immutable except for one forward step: escalation_state
-- may move 'none' -> 'escalated' (the escalation itself is an appended row).
CREATE OR REPLACE FUNCTION public.bpa_transport_guard_incident_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_setting('brightpath.transport_retention_purge', true) = 'on' THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
      USING ERRCODE = '23514';
  END IF;
  IF OLD.escalation_state = 'none'
     AND NEW.escalation_state = 'escalated'
     AND (to_jsonb(NEW) - 'escalation_state') = (to_jsonb(OLD) - 'escalation_state')
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'transport_incidents are reports and cannot be edited'
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_guard_incident_update() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER transport_incidents_guard
BEFORE UPDATE OR DELETE ON public.transport_incidents
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_guard_incident_update();

-- FR-007: alighting / uncertain need the boarded event; a resolution must name
-- an uncertain event of the same learner and trip.
--
-- The NOT EXISTS checks below read COMMITTED rows only, and the per-kind
-- partial unique indexes above only stop two events of the SAME kind. Two
-- sessions that insert different kinds at the same moment (a confirmed release
-- on one device and an uncertain report on another, both replayed from an
-- offline queue) would therefore both pass and both commit, burying the
-- uncertain handover under a release. The first statement takes a row lock on
-- the learner's assignment, so every custody write for one learner and trip is
-- serialised: the second writer waits for the first to commit and then runs
-- every check below against the committed result (READ COMMITTED takes a fresh
-- snapshot per statement). It needs the UPDATE privilege service_role holds.
-- Ending the seat takes the same lock, so a boarding cannot commit under an
-- assignment an officer has just ended (FR-007: a CURRENT assignment).
CREATE OR REPLACE FUNCTION public.bpa_transport_enforce_custody_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  assignment_status text;
BEGIN
  SELECT assignment.status INTO assignment_status
  FROM public.transport_trip_assignments AS assignment
  WHERE assignment.tenant_id = NEW.tenant_id
    AND assignment.trip_id = NEW.trip_id
    AND assignment.student_id = NEW.student_id
  FOR UPDATE;
  IF NEW.kind = 'boarded' AND assignment_status IS DISTINCT FROM 'assigned' THEN
    RAISE EXCEPTION 'boarding requires a current assignment'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.kind IN ('alighted', 'uncertain') AND NOT EXISTS (
    SELECT 1 FROM public.transport_custody_events AS prior
    WHERE prior.tenant_id = NEW.tenant_id
      AND prior.trip_id = NEW.trip_id
      AND prior.student_id = NEW.student_id
      AND prior.kind = 'boarded'
  ) THEN
    RAISE EXCEPTION 'custody change requires a boarded learner'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.kind IN ('alighted', 'uncertain') AND EXISTS (
    SELECT 1 FROM public.transport_custody_events AS prior
    WHERE prior.tenant_id = NEW.tenant_id
      AND prior.trip_id = NEW.trip_id
      AND prior.student_id = NEW.student_id
      AND prior.kind IN ('alighted', 'uncertain_resolved')
  ) THEN
    RAISE EXCEPTION 'custody already handed over for this learner and trip'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.kind = 'alighted' AND EXISTS (
    SELECT 1 FROM public.transport_custody_events AS prior
    WHERE prior.tenant_id = NEW.tenant_id
      AND prior.trip_id = NEW.trip_id
      AND prior.student_id = NEW.student_id
      AND prior.kind = 'uncertain'
  ) THEN
    RAISE EXCEPTION 'an uncertain handover is only cleared by a resolution'
      USING ERRCODE = '23514';
  END IF;
  IF NEW.kind = 'uncertain_resolved' AND NOT EXISTS (
    SELECT 1 FROM public.transport_custody_events AS prior
    WHERE prior.tenant_id = NEW.tenant_id
      AND prior.id = NEW.resolves_event_id
      AND prior.kind = 'uncertain'
      AND prior.trip_id = NEW.trip_id
      AND prior.student_id = NEW.student_id
      AND prior.recorded_by <> NEW.recorded_by
  ) THEN
    RAISE EXCEPTION 'resolution must name another actor''s uncertain handover'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_transport_enforce_custody_transition() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER transport_custody_events_transition
BEFORE INSERT ON public.transport_custody_events
FOR EACH ROW EXECUTE FUNCTION public.bpa_transport_enforce_custody_transition();

-- ---------------------------------------------------------------------------
-- RLS on, no policy for anon/authenticated, service_role only.
-- ---------------------------------------------------------------------------
ALTER TABLE public.transport_route_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_vehicle_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_trip_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_trip_assignment_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_handover_authorities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_custody_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transport_incident_escalations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.transport_route_versions FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_vehicle_evidence FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_trip_assignments FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_trip_assignment_intents FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_handover_authorities FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_custody_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_incidents FROM anon, authenticated;
REVOKE ALL ON TABLE public.transport_incident_escalations FROM anon, authenticated;

GRANT SELECT, INSERT, DELETE ON TABLE public.transport_route_versions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transport_vehicle_evidence TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transport_trip_assignments TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.transport_trip_assignment_intents TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transport_handover_authorities TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.transport_custody_events TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.transport_incidents TO service_role;
GRANT SELECT, INSERT, DELETE ON TABLE public.transport_incident_escalations TO service_role;

COMMIT;
