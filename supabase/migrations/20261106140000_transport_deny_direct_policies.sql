-- INV-TENANCY-010: the BPA transport tables below enable RLS and revoke every
-- grant from anon/authenticated, so they are deny-all to client roles by
-- default and reachable only through service_role (which bypasses RLS). This
-- migration states that deny explicitly for each table and is behaviour-neutral:
-- it grants nothing and changes no existing access. It lets the migration RLS
-- lint (scripts/check-migration-rls.mjs) see the intended posture without
-- touching the already-applied-or-queued transport migrations.
BEGIN;

ALTER TABLE public.transport_route_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_route_versions_deny_direct ON public.transport_route_versions;
CREATE POLICY transport_route_versions_deny_direct ON public.transport_route_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_vehicle_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_vehicle_evidence_deny_direct ON public.transport_vehicle_evidence;
CREATE POLICY transport_vehicle_evidence_deny_direct ON public.transport_vehicle_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_vehicle_evidence_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_vehicle_evidence_history_deny_direct ON public.transport_vehicle_evidence_history;
CREATE POLICY transport_vehicle_evidence_history_deny_direct ON public.transport_vehicle_evidence_history
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_vehicle_write_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_vehicle_write_intents_deny_direct ON public.transport_vehicle_write_intents;
CREATE POLICY transport_vehicle_write_intents_deny_direct ON public.transport_vehicle_write_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_trip_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_trip_assignments_deny_direct ON public.transport_trip_assignments;
CREATE POLICY transport_trip_assignments_deny_direct ON public.transport_trip_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_trip_assignment_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_trip_assignment_intents_deny_direct ON public.transport_trip_assignment_intents;
CREATE POLICY transport_trip_assignment_intents_deny_direct ON public.transport_trip_assignment_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_handover_authorities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_handover_authorities_deny_direct ON public.transport_handover_authorities;
CREATE POLICY transport_handover_authorities_deny_direct ON public.transport_handover_authorities
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_custody_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_custody_events_deny_direct ON public.transport_custody_events;
CREATE POLICY transport_custody_events_deny_direct ON public.transport_custody_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_incidents_deny_direct ON public.transport_incidents;
CREATE POLICY transport_incidents_deny_direct ON public.transport_incidents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.transport_incident_escalations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transport_incident_escalations_deny_direct ON public.transport_incident_escalations;
CREATE POLICY transport_incident_escalations_deny_direct ON public.transport_incident_escalations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
