-- FR-020 (features/feature-89-tertiary-timetable.md), BP-BLUEPRINT-0514-001.
-- Guards on the course enrolment tables of 20261223016000. No stored row is read
-- for change, moved or rewritten, and nothing is dropped.
--   1. The backend role keeps SELECT and INSERT only: the platform's default
--      privileges had also given it UPDATE, DELETE, TRUNCATE and TRIGGER.
--   2. An end fact stays while its enrolment does, so deleting the transition
--      that ended an enrolment is refused instead of bringing it back into force.
--   3. An enrolment names an offering and a learner of its own tenant, and an end
--      fact a transition of its enrolment's school and learner.
-- Correction of 20261223016000's header: it is row deletes that are unchanged,
-- now with the one exception in 2; TRUNCATE ... CASCADE of the seat or the
-- transition table reaches these records and is refused.
-- Restore path: forward recovery. A later migration drops the triggers
--   tertiary_course_enrolment_ends_stay, tertiary_course_enrolment_ends_scope and
--   tertiary_course_enrolments_scope; the recorded facts are untouched by it.
BEGIN;

REVOKE ALL ON public.tertiary_course_enrolments FROM service_role;
REVOKE ALL ON public.tertiary_course_enrolment_ends FROM service_role;
GRANT SELECT, INSERT ON public.tertiary_course_enrolments TO service_role;
GRANT SELECT, INSERT ON public.tertiary_course_enrolment_ends TO service_role;

-- A delete that starts at the enrolment, the seat, the learner or the tenant
-- finds the enrolment or the tenant already gone here: foreign-key cascades run
-- level by level, and the end fact's own tenant key is the one direct path past
-- its enrolment. A delete of the transition finds both, and is refused.
CREATE FUNCTION public.bp_course_enrolment_end_stays()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.tertiary_course_enrolments e
      JOIN public.tenants t ON t.id = e.tenant_id
     WHERE e.id = OLD.enrolment_id) THEN
    RAISE EXCEPTION 'tertiary_course_enrolment_ends rows stay while their enrolment remains'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER tertiary_course_enrolment_ends_stay
  BEFORE DELETE ON public.tertiary_course_enrolment_ends
  FOR EACH ROW EXECUTE FUNCTION public.bp_course_enrolment_end_stays();

-- A row that names nothing at all is left to the foreign keys.
CREATE FUNCTION public.bp_course_enrolment_scope()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.course_offerings o
     WHERE o.id = NEW.offering_id AND o.tenant_id IS DISTINCT FROM NEW.tenant_id)
  OR EXISTS (
    SELECT 1 FROM public.students s
     WHERE s.id = NEW.student_id AND s.tenant_id IS DISTINCT FROM NEW.tenant_id) THEN
    RAISE EXCEPTION 'a course enrolment cannot name an offering or learner of another tenant'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tertiary_course_enrolments_scope
  BEFORE INSERT ON public.tertiary_course_enrolments
  FOR EACH ROW EXECUTE FUNCTION public.bp_course_enrolment_scope();

CREATE FUNCTION public.bp_course_enrolment_end_scope()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM public.tertiary_course_enrolments e
      JOIN public.tertiary_registration_transitions t
        ON t.id = NEW.transition_id AND t.tenant_id = e.tenant_id
     WHERE e.id = NEW.enrolment_id
       AND e.tenant_id = NEW.tenant_id
       AND e.organization_id = NEW.organization_id
       AND (t.organization_id IS DISTINCT FROM e.organization_id
            OR t.student_id IS DISTINCT FROM e.student_id)) THEN
    RAISE EXCEPTION 'an end fact cannot name a transition of another school or learner'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER tertiary_course_enrolment_ends_scope
  BEFORE INSERT ON public.tertiary_course_enrolment_ends
  FOR EACH ROW EXECUTE FUNCTION public.bp_course_enrolment_end_scope();

REVOKE ALL ON FUNCTION public.bp_course_enrolment_end_stays() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_course_enrolment_scope() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_course_enrolment_end_scope() FROM PUBLIC, anon, authenticated;

COMMIT;
