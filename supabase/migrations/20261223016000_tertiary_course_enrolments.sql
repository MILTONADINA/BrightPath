-- FR-020 (features/feature-89-tertiary-timetable.md), BP-BLUEPRINT-0514-001.
-- Forward-only course enrolments: the registration record the personal timetable
-- reads for offering registrations. A new reserved seat starts one enrolment and
-- an applied drop, swap, correct or withdraw transition ends it, both in the
-- registration's own transaction. No row that already exists is read, mapped,
-- copied or changed; section registrations (course_enrollments) are untouched.
-- Restore path: forward recovery. This file only adds objects. To stop new rows,
--   a later migration drops the triggers bp_course_enrolment_start on
--   tertiary_course_reservations and bp_course_enrolment_end on
--   tertiary_registration_transitions; the recorded facts stay. Removing the two
--   tables loses every enrolment written since apply, so export them first.
-- Delete rules follow the seat's: a record leaves only with its tenant, learner,
--   seat or transition (cascade), so no delete that works today is refused.
BEGIN;

CREATE TABLE public.tertiary_course_enrolments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  offering_id     uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  reservation_id  uuid NOT NULL REFERENCES public.tertiary_course_reservations(id) ON DELETE CASCADE,
  aggregate_id    uuid,
  transition_id   uuid,
  enrolled_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_course_enrolments_reservation_key UNIQUE (reservation_id),
  CONSTRAINT tertiary_course_enrolments_scope_key UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT tertiary_course_enrolments_origin_check
    CHECK (aggregate_id IS NOT NULL OR transition_id IS NOT NULL)
);

CREATE INDEX idx_tertiary_course_enrolments_learner
  ON public.tertiary_course_enrolments (tenant_id, organization_id, student_id, offering_id);

CREATE TABLE public.tertiary_course_enrolment_ends (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  enrolment_id    uuid NOT NULL,
  transition_id   uuid NOT NULL,
  reason          text NOT NULL CHECK (reason IN ('dropped', 'withdrawn')),
  ended_by        uuid NOT NULL,
  ended_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_course_enrolment_ends_enrolment_key UNIQUE (enrolment_id),
  CONSTRAINT tertiary_course_enrolment_ends_enrolment_fk
    FOREIGN KEY (enrolment_id, tenant_id, organization_id)
    REFERENCES public.tertiary_course_enrolments (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT tertiary_course_enrolment_ends_transition_fk
    FOREIGN KEY (transition_id, tenant_id)
    REFERENCES public.tertiary_registration_transitions (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX idx_tertiary_course_enrolment_ends_scope
  ON public.tertiary_course_enrolment_ends (tenant_id, organization_id, enrolment_id);

CREATE FUNCTION public.bp_course_enrolment_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- A delete from inside a foreign-key cascade (trigger depth > 1) takes the
  -- record with its parent; a direct UPDATE, DELETE or TRUNCATE is refused.
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER tertiary_course_enrolments_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_course_enrolments
  FOR EACH ROW EXECUTE FUNCTION public.bp_course_enrolment_append_only();
CREATE TRIGGER tertiary_course_enrolments_no_truncate
  BEFORE TRUNCATE ON public.tertiary_course_enrolments
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_course_enrolment_append_only();
CREATE TRIGGER tertiary_course_enrolment_ends_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_course_enrolment_ends
  FOR EACH ROW EXECUTE FUNCTION public.bp_course_enrolment_append_only();
CREATE TRIGGER tertiary_course_enrolment_ends_no_truncate
  BEFORE TRUNCATE ON public.tertiary_course_enrolment_ends
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_course_enrolment_append_only();

-- Start: one enrolment per new reserved seat, copied from the seat itself.
CREATE FUNCTION public.bp_course_enrolment_start()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.tertiary_course_enrolments
    (tenant_id, organization_id, student_id, offering_id,
     reservation_id, aggregate_id, transition_id)
  VALUES
    (NEW.tenant_id, NEW.organization_id, NEW.student_id, NEW.offering_id,
     NEW.id, NEW.aggregate_id, NEW.transition_id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER bp_course_enrolment_start
  AFTER INSERT ON public.tertiary_course_reservations
  FOR EACH ROW WHEN (NEW.outcome = 'reserved')
  EXECUTE FUNCTION public.bp_course_enrolment_start();

-- End: the applied transition is the decision; it names the released offering and
-- its actor. A released seat without an enrolment matches no row.
CREATE FUNCTION public.bp_course_enrolment_end()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.tertiary_course_enrolment_ends
    (tenant_id, organization_id, enrolment_id, transition_id, reason, ended_by)
  SELECT e.tenant_id, e.organization_id, e.id, NEW.id,
         CASE NEW.kind WHEN 'withdraw' THEN 'withdrawn' ELSE 'dropped' END,
         NEW.actor_id
    FROM public.tertiary_course_enrolments e
   WHERE e.tenant_id = NEW.tenant_id
     AND e.organization_id = NEW.organization_id
     AND e.student_id = NEW.student_id
     AND e.offering_id = NEW.offering_id
     AND NOT EXISTS (
       SELECT 1 FROM public.tertiary_course_enrolment_ends x
        WHERE x.enrolment_id = e.id
          AND x.tenant_id = e.tenant_id
          AND x.organization_id = e.organization_id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER bp_course_enrolment_end
  AFTER INSERT ON public.tertiary_registration_transitions
  FOR EACH ROW WHEN (NEW.kind <> 'add')
  EXECUTE FUNCTION public.bp_course_enrolment_end();

REVOKE ALL ON FUNCTION public.bp_course_enrolment_append_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_course_enrolment_start() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_course_enrolment_end() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.tertiary_course_enrolments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_course_enrolment_ends ENABLE ROW LEVEL SECURITY;

CREATE POLICY tertiary_course_enrolments_deny_direct ON public.tertiary_course_enrolments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
CREATE POLICY tertiary_course_enrolment_ends_deny_direct ON public.tertiary_course_enrolment_ends
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.tertiary_course_enrolments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.tertiary_course_enrolment_ends FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.tertiary_course_enrolments TO service_role;
GRANT SELECT, INSERT ON public.tertiary_course_enrolment_ends TO service_role;

COMMIT;
