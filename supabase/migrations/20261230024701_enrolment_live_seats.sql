-- Feature 96 FR-013.e. Keep the existing BEFORE INSERT trigger and cohort
-- lock. Different cohort identities can share a section, so lock it second.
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
  v_occupied bigint;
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
  SELECT s.id, s.capacity INTO v_section, v_section_capacity
    FROM public.cohort_section_link_versions l
    JOIN public.class_sections s ON s.id = l.class_section_id AND s.tenant_id = l.tenant_id
    JOIN public.classes k ON k.id = s.class_id AND k.tenant_id = l.tenant_id
                          AND k.organization_id = l.organization_id
   WHERE l.tenant_id = NEW.tenant_id AND l.organization_id = NEW.organization_id
     AND l.cohort_version_id = NEW.cohort_version_id AND l.status = 'published'
   FOR UPDATE OF s;

  SELECT count(*) FILTER (WHERE c.cohort_key = v_cohort_key),
         count(*) FILTER (WHERE l.class_section_id = v_section)
    INTO v_active, v_occupied
    FROM public.enrolment_memberships m
    JOIN public.students p ON p.id = m.learner_id AND p.tenant_id = m.tenant_id
                          AND p.organization_id = m.organization_id AND p.deleted_at IS NULL
    JOIN public.academic_cohort_versions c ON c.id = m.cohort_version_id
        AND c.tenant_id = m.tenant_id AND c.organization_id = m.organization_id
    LEFT JOIN public.cohort_section_link_versions l ON l.cohort_version_id = c.id
        AND l.tenant_id = m.tenant_id AND l.organization_id = m.organization_id
        AND l.status = 'published'
   WHERE m.tenant_id = NEW.tenant_id AND m.organization_id = NEW.organization_id
     AND m.status = 'active'
     AND (c.cohort_key = v_cohort_key OR l.class_section_id = v_section)
     AND NOT EXISTS (
       SELECT 1 FROM public.enrolment_membership_ends e
        WHERE e.tenant_id = m.tenant_id AND e.organization_id = m.organization_id
          AND e.membership_id = m.id
     );
  IF v_active >= v_capacity THEN
    RAISE EXCEPTION 'academic.cohort_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  IF v_section_capacity IS NOT NULL AND v_occupied >= v_section_capacity THEN
    RAISE EXCEPTION 'academic.section_capacity_full' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
