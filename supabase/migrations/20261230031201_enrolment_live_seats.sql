-- Feature 96 FR-013.e, FR-015, FR-020. One function counts the live seats of a
-- section from both stores: placed memberships, and stored enrolments of
-- learner-years the membership store does not hold. A learner in both counts
-- once. Placement and publication of a link ask it under the section row lock.
-- Forward recovery: the previous application keeps working; a fault is corrected
-- by a later migration that replaces these functions.
BEGIN;

-- FR-015: held by the membership store when a membership of the year is placed,
-- or when only ended ones remain.
CREATE OR REPLACE FUNCTION public.enrolment_learner_year_held(
  p_tenant uuid, p_org uuid, p_learner uuid, p_year uuid)
RETURNS boolean LANGUAGE sql VOLATILE AS $$
  SELECT count(*) > 0
     AND (coalesce(bool_or(y.open AND y.placed), false)
          OR NOT coalesce(bool_or(y.open AND NOT y.placed), false))
    FROM (
      SELECT NOT EXISTS (
               SELECT 1 FROM public.enrolment_membership_ends e
                WHERE e.tenant_id = m.tenant_id AND e.organization_id = m.organization_id
                  AND e.membership_id = m.id) AS open,
             EXISTS (
               SELECT 1 FROM public.cohort_section_link_versions l
                WHERE l.tenant_id = m.tenant_id AND l.organization_id = m.organization_id
                  AND l.cohort_version_id = m.cohort_version_id AND l.status = 'published') AS placed
        FROM public.enrolment_memberships m
        JOIN public.academic_calendar_versions c ON c.id = m.calendar_version_id
             AND c.tenant_id = m.tenant_id AND c.organization_id = m.organization_id
       WHERE m.tenant_id = p_tenant AND m.organization_id = p_org
         AND m.learner_id = p_learner AND m.status = 'active'
         AND c.academic_year_id = p_year
    ) y
$$;

-- The seats taken if the incoming learners joined the section.
CREATE OR REPLACE FUNCTION public.enrolment_section_live_seats(
  p_tenant uuid, p_org uuid, p_section uuid, p_incoming uuid[])
RETURNS bigint LANGUAGE sql VOLATILE AS $$
  SELECT count(*) FROM (
    SELECT unnest(p_incoming) AS learner_id
    UNION
    SELECT m.learner_id
      FROM public.enrolment_memberships m
      JOIN public.students p ON p.id = m.learner_id AND p.tenant_id = m.tenant_id
           AND p.organization_id = m.organization_id AND p.deleted_at IS NULL
      JOIN public.cohort_section_link_versions l ON l.cohort_version_id = m.cohort_version_id
           AND l.tenant_id = m.tenant_id AND l.organization_id = m.organization_id
           AND l.status = 'published' AND l.class_section_id = p_section
     WHERE m.tenant_id = p_tenant AND m.organization_id = p_org AND m.status = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM public.enrolment_membership_ends e
          WHERE e.tenant_id = m.tenant_id AND e.organization_id = m.organization_id
            AND e.membership_id = m.id)
    UNION
    SELECT se.student_id
      FROM public.student_enrollments se
      JOIN public.class_sections s ON s.id = se.class_section_id AND s.tenant_id = se.tenant_id
      JOIN public.classes k ON k.id = s.class_id AND k.tenant_id = se.tenant_id
           AND k.organization_id = p_org
     WHERE se.tenant_id = p_tenant AND se.class_section_id = p_section
       AND se.status IN ('enrolled', 'active') AND se.deleted_at IS NULL
       AND NOT public.enrolment_learner_year_held(
             p_tenant, p_org, se.student_id, se.academic_year_id)
  ) seats
$$;

CREATE OR REPLACE FUNCTION public.enrolment_membership_capacity_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cohort_key uuid;
  v_capacity   integer;
  v_active bigint;
  v_section uuid;
  v_section_capacity integer;
BEGIN
  IF NEW.status IS DISTINCT FROM 'active' THEN
    RETURN NEW;
  END IF;
  SELECT cohort_key INTO v_cohort_key
    FROM public.academic_cohort_versions
   WHERE id = NEW.cohort_version_id
     AND tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id;
  IF v_cohort_key IS NULL THEN
    RAISE EXCEPTION 'academic.cohort_not_found' USING ERRCODE = 'foreign_key_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(
    'academic_cohort:' || NEW.tenant_id::text || ':' || v_cohort_key::text
  ));
  SELECT capacity INTO v_capacity
    FROM public.academic_cohort_versions
   WHERE tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
     AND cohort_key = v_cohort_key
     AND status = 'published';
  IF v_capacity IS NULL THEN
    RAISE EXCEPTION 'academic.cohort_not_current' USING ERRCODE = 'check_violation';
  END IF;
  -- A publication that committed after this transaction's snapshot fails this
  -- locking read, so a SERIALIZABLE placement retries and sees it.
  PERFORM 1 FROM public.cohort_section_link_versions
    WHERE tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id
      AND cohort_version_id = NEW.cohort_version_id
    FOR SHARE;
  SELECT s.id, s.capacity INTO v_section, v_section_capacity
    FROM public.cohort_section_link_versions l
    JOIN public.class_sections s ON s.id = l.class_section_id AND s.tenant_id = l.tenant_id
    JOIN public.classes k ON k.id = s.class_id AND k.tenant_id = l.tenant_id
                          AND k.organization_id = l.organization_id
   WHERE l.tenant_id = NEW.tenant_id AND l.organization_id = NEW.organization_id
     AND l.cohort_version_id = NEW.cohort_version_id AND l.status = 'published'
   FOR UPDATE OF s;

  SELECT count(*) INTO v_active
    FROM public.enrolment_memberships m
    JOIN public.students p ON p.id = m.learner_id AND p.tenant_id = m.tenant_id
                          AND p.organization_id = m.organization_id AND p.deleted_at IS NULL
    JOIN public.academic_cohort_versions c ON c.id = m.cohort_version_id
        AND c.tenant_id = m.tenant_id AND c.organization_id = m.organization_id
   WHERE m.tenant_id = NEW.tenant_id AND m.organization_id = NEW.organization_id
     AND m.status = 'active' AND c.cohort_key = v_cohort_key
     AND NOT EXISTS (
       SELECT 1 FROM public.enrolment_membership_ends e
        WHERE e.tenant_id = m.tenant_id AND e.organization_id = m.organization_id
          AND e.membership_id = m.id
     );
  IF v_active >= v_capacity THEN
    RAISE EXCEPTION 'academic.cohort_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  IF v_section_capacity IS NOT NULL AND public.enrolment_section_live_seats(
       NEW.tenant_id, NEW.organization_id, v_section, ARRAY[NEW.learner_id]
     ) > v_section_capacity THEN
    RAISE EXCEPTION 'academic.section_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Publishing a link places every open member of its cohort version at once.
CREATE OR REPLACE FUNCTION public.cohort_section_link_capacity_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_cohort_key uuid;
  v_capacity integer;
  v_incoming uuid[];
BEGIN
  SELECT cohort_key INTO v_cohort_key
    FROM public.academic_cohort_versions
   WHERE id = NEW.cohort_version_id
     AND tenant_id = NEW.tenant_id AND organization_id = NEW.organization_id;
  -- The same lock, in the same order, as a placement: cohort, then section.
  PERFORM pg_advisory_xact_lock(hashtext(
    'academic_cohort:' || NEW.tenant_id::text || ':' || v_cohort_key::text
  ));
  SELECT capacity INTO v_capacity
    FROM public.class_sections
   WHERE id = NEW.class_section_id AND tenant_id = NEW.tenant_id
   FOR UPDATE;
  IF v_capacity IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT coalesce(array_agg(m.learner_id), ARRAY[]::uuid[]) INTO v_incoming
    FROM public.enrolment_memberships m
    JOIN public.students p ON p.id = m.learner_id AND p.tenant_id = m.tenant_id
         AND p.organization_id = m.organization_id AND p.deleted_at IS NULL
   WHERE m.tenant_id = NEW.tenant_id AND m.organization_id = NEW.organization_id
     AND m.cohort_version_id = NEW.cohort_version_id AND m.status = 'active'
     AND NOT EXISTS (
       SELECT 1 FROM public.enrolment_membership_ends e
        WHERE e.tenant_id = m.tenant_id AND e.organization_id = m.organization_id
          AND e.membership_id = m.id);
  IF public.enrolment_section_live_seats(
       NEW.tenant_id, NEW.organization_id, NEW.class_section_id, v_incoming
     ) > v_capacity THEN
    RAISE EXCEPTION 'academic.section_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER cohort_section_link_capacity
  BEFORE UPDATE ON public.cohort_section_link_versions
  FOR EACH ROW WHEN (OLD.status = 'draft' AND NEW.status = 'published')
  EXECUTE FUNCTION public.cohort_section_link_capacity_guard();

REVOKE ALL ON FUNCTION public.enrolment_learner_year_held(uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enrolment_section_live_seats(uuid, uuid, uuid, uuid[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enrolment_learner_year_held(uuid, uuid, uuid, uuid)
  TO service_role;
GRANT EXECUTE ON FUNCTION public.enrolment_section_live_seats(uuid, uuid, uuid, uuid[])
  TO service_role;

COMMIT;
