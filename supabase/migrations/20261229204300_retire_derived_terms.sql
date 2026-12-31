-- BM-230 (PROVISIONAL), feature 31 FR-003: a term number a later calendar
-- version drops is retired, never deleted. A retired term overlaps nothing, so
-- the timetable check below no longer counts it (the only change to it).
--
-- Forward recovery: additive. To undo, redeploy the previous application, then
-- in a new migration restore the previous timetable_version_validate and drop
-- terms.retired_at; rows are never removed by this change.

ALTER TABLE public.terms
  ADD COLUMN retired_at timestamptz;
COMMENT ON COLUMN public.terms.retired_at IS
  'When a published calendar version stopped naming this term; NULL while active.';

CREATE OR REPLACE FUNCTION public.timetable_version_validate(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_school_timezone text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  v public.timetable_versions%ROWTYPE;
  cur public.timetable_policy_versions%ROWTYPE;
  v_term public.terms%ROWTYPE;
  v_ptr_version_id uuid;
  v_ptr_version integer := 0;
  v_slots integer;
  errors jsonb := '[]'::jsonb;
BEGIN
  SELECT * INTO v FROM public.timetable_versions
   WHERE id = p_version_id AND tenant_id = p_tenant_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.version_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO cur FROM public.timetable_policy_versions
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id
   ORDER BY version_no DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO v_term FROM public.terms WHERE id = v.period_id AND tenant_id = p_tenant_id;
  SELECT pointer.version_id, pointer.pointer_version INTO v_ptr_version_id, v_ptr_version
    FROM public.timetable_publication_pointer pointer
   WHERE pointer.tenant_id = p_tenant_id AND pointer.organization_id = p_organization_id
     AND pointer.period_id = v.period_id;
  v_ptr_version := COALESCE(v_ptr_version, 0);

  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v.school_timezone) THEN
    RETURN jsonb_build_array(jsonb_build_object('type', 'timezone', 'reason', 'unknown_timezone'));
  END IF;
  IF p_school_timezone IS DISTINCT FROM v.school_timezone THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'timezone', 'reason', 'school_timezone_changed'));
  END IF;
  IF v.policy_version_id <> cur.id THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'policy_stale'));
  END IF;
  IF v.base_version <> v_ptr_version THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'stale_base'));
  END IF;

  SELECT count(*) INTO v_slots FROM public.timetable_version_slots WHERE version_id = v.id;
  IF v_slots = 0 THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'empty_draft'));
  END IF;
  IF v_slots > cur.max_slots_per_version THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'slot_cap', 'limit', cur.max_slots_per_version));
  END IF;

  -- overlapping terms: the period overlaps another term of the tenant
  IF EXISTS (
    SELECT 1 FROM public.terms o
     WHERE o.tenant_id = p_tenant_id AND o.id <> v_term.id AND o.retired_at IS NULL
       AND daterange(o.start_date, o.end_date, '[]') && daterange(v_term.start_date, v_term.end_date, '[]')
  ) THEN
    errors := errors || jsonb_build_array(jsonb_build_object('type', 'overlapping_terms'));
  END IF;

  -- wrong period: a slot dated outside the period
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('type', 'wrong_period', 'slot_no', s.slot_no) ORDER BY s.slot_no)
      FROM public.timetable_version_slots s
     WHERE s.version_id = v.id
       AND (s.local_date_from < v_term.start_date OR s.local_date_to > v_term.end_date)
  ), '[]'::jsonb);

  -- impossible local time: end not after start, or a start/end that does not exist
  -- (daylight-saving gap) on some concrete date of the slot
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('type', 'impossible_local_time', 'slot_no', q.slot_no) ORDER BY q.slot_no)
      FROM (
        SELECT DISTINCT s.slot_no
          FROM public.timetable_version_slots s
         WHERE s.version_id = v.id
           AND (
             s.local_start >= s.local_end
             OR EXISTS (
               SELECT 1
                 FROM generate_series(s.local_date_from::timestamp, s.local_date_to::timestamp, interval '1 day') AS gs
                WHERE extract(isodow FROM gs) = s.local_day
                  AND (
                    ((gs::date)::timestamp + s.local_start) AT TIME ZONE v.school_timezone AT TIME ZONE v.school_timezone
                      <> (gs::date)::timestamp + s.local_start
                    OR ((gs::date)::timestamp + s.local_end) AT TIME ZONE v.school_timezone AT TIME ZONE v.school_timezone
                      <> (gs::date)::timestamp + s.local_end
                  )
             )
           )
      ) q
  ), '[]'::jsonb);

  -- cross-school references (never name the foreign row)
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('type', 'cross_school', 'kind', q.kind, 'slot_no', q.slot_no)
                     ORDER BY q.slot_no, q.kind)
      FROM (
        SELECT DISTINCT s.slot_no, 'class_section'::text AS kind
          FROM public.timetable_version_slots s
         WHERE s.version_id = v.id
           AND NOT EXISTS (
             SELECT 1 FROM public.class_sections cs
              WHERE cs.id = s.class_section_id AND cs.tenant_id = p_tenant_id
                AND (EXISTS (SELECT 1 FROM public.classes c
                              WHERE c.id = cs.class_id AND c.tenant_id = p_tenant_id
                                AND c.organization_id = p_organization_id)
                  OR EXISTS (SELECT 1 FROM public.programs p
                              WHERE p.id = cs.program_id AND p.tenant_id = p_tenant_id
                                AND p.organization_id = p_organization_id)))
        UNION
        SELECT DISTINCT s.slot_no, 'cohort'::text
          FROM public.timetable_version_slots s
          CROSS JOIN LATERAL unnest(s.cohort_ids) AS c(id)
         WHERE s.version_id = v.id
           AND NOT EXISTS (
             SELECT 1 FROM public.class_sections cs
              WHERE cs.id = c.id AND cs.tenant_id = p_tenant_id
                AND (EXISTS (SELECT 1 FROM public.classes cl
                              WHERE cl.id = cs.class_id AND cl.tenant_id = p_tenant_id
                                AND cl.organization_id = p_organization_id)
                  OR EXISTS (SELECT 1 FROM public.programs p
                              WHERE p.id = cs.program_id AND p.tenant_id = p_tenant_id
                                AND p.organization_id = p_organization_id)))
        UNION
        SELECT DISTINCT s.slot_no, 'staff'::text
          FROM public.timetable_version_slots s
          CROSS JOIN LATERAL unnest(s.staff_ids) AS st(id)
         WHERE s.version_id = v.id
           AND NOT EXISTS (
             SELECT 1 FROM public.staff x
              WHERE x.id = st.id AND x.tenant_id = p_tenant_id AND x.organization_id = p_organization_id)
        UNION
        SELECT DISTINCT s.slot_no, 'room'::text
          FROM public.timetable_version_slots s
         WHERE s.version_id = v.id AND s.room_id IS NOT NULL
           AND NOT EXISTS (
             SELECT 1 FROM public.facilities f
              WHERE f.id = s.room_id AND f.tenant_id = p_tenant_id AND f.organization_id = p_organization_id)
        UNION
        SELECT DISTINCT s.slot_no, 'resource'::text
          FROM public.timetable_version_slots s
          CROSS JOIN LATERAL unnest(s.resource_ids) AS rs(id)
         WHERE s.version_id = v.id
           AND NOT EXISTS (
             SELECT 1 FROM public.facilities f
              WHERE f.id = rs.id AND f.tenant_id = p_tenant_id AND f.organization_id = p_organization_id)
      ) q
  ), '[]'::jsonb);

  -- subject not usable in this school
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('type', 'subject', 'slot_no', s.slot_no) ORDER BY s.slot_no)
      FROM public.timetable_version_slots s
     WHERE s.version_id = v.id
       AND NOT EXISTS (
         SELECT 1 FROM public.subjects sj
          WHERE sj.id = s.subject_id AND sj.tenant_id = p_tenant_id
            AND (sj.department_id IS NULL OR EXISTS (
                  SELECT 1 FROM public.departments d
                   WHERE d.id = sj.department_id AND d.tenant_id = p_tenant_id
                     AND d.organization_id = p_organization_id)))
  ), '[]'::jsonb);

  -- removed teacher assignment: a teacher with no current class-subject assignment
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object('type', 'removed_assignment', 'slot_no', q.slot_no, 'reason', 'teacher_not_assigned')
                     ORDER BY q.slot_no)
      FROM (
        SELECT DISTINCT s.slot_no
          FROM public.timetable_version_slots s
          CROSS JOIN LATERAL unnest(s.staff_ids) AS st(id)
         WHERE s.version_id = v.id
           AND NOT EXISTS (
             SELECT 1
               FROM public.staff x
               JOIN public.class_subjects cs
                 ON cs.teacher_id = x.user_id
                AND cs.tenant_id = p_tenant_id
                AND cs.class_section_id = s.class_section_id
                AND cs.subject_id = s.subject_id
                AND (cs.effective_to IS NULL OR cs.effective_to >= s.local_date_from)
              WHERE x.id = st.id AND x.tenant_id = p_tenant_id AND x.organization_id = p_organization_id)
           AND EXISTS (
             SELECT 1 FROM public.staff x
              WHERE x.id = st.id AND x.tenant_id = p_tenant_id AND x.organization_id = p_organization_id)
      ) q
  ), '[]'::jsonb);

  -- collisions inside the draft (teacher / class / room / resource), minus cohort
  -- overlaps covered by a current, unexpired exception under the current policy
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'type', CASE q.resource_kind WHEN 'staff' THEN 'teacher_collision'
                                          WHEN 'cohort' THEN 'class_collision'
                                          WHEN 'room' THEN 'room_collision'
                                          ELSE 'resource_collision' END,
             'resource_kind', q.resource_kind,
             'resource_id', q.resource_id,
             'slot_no', q.slot_a,
             'other_slot_no', q.slot_b)
           ORDER BY q.slot_a, q.slot_b, q.resource_kind)
      FROM (
        SELECT DISTINCT a.resource_kind, a.resource_id, a.slot_no AS slot_a, b.slot_no AS slot_b
          FROM public.timetable_version_intervals(p_tenant_id, p_organization_id, v.id) a
          JOIN public.timetable_version_intervals(p_tenant_id, p_organization_id, v.id) b
            ON a.resource_kind = b.resource_kind
           AND a.resource_id = b.resource_id
           AND a.slot_no < b.slot_no
           AND a.during && b.during
         WHERE NOT (
           a.resource_kind = 'cohort'
           AND cur.collision_rule = 'exception_allowed'
           AND EXISTS (
             SELECT 1 FROM public.timetable_clash_exceptions e
              WHERE e.tenant_id = p_tenant_id AND e.organization_id = p_organization_id
                AND e.version_id = v.id AND e.policy_version_id = cur.id
                AND e.expires_at > now()
                AND e.resource_id = a.resource_id
                AND e.slot_no_a = a.slot_no AND e.slot_no_b = b.slot_no)
         )
      ) q
  ), '[]'::jsonb);

  -- collisions with the claims of other published versions (the version this
  -- publication supersedes releases its claims, so it is not a collision)
  errors := errors || COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
             'type', 'published_collision',
             'resource_kind', q.resource_kind,
             'resource_id', q.resource_id,
             'slot_no', q.slot_no) ORDER BY q.slot_no, q.resource_kind)
      FROM (
        SELECT DISTINCT a.slot_no, a.resource_kind, a.resource_id
          FROM public.timetable_version_intervals(p_tenant_id, p_organization_id, v.id) a
          JOIN public.timetable_reservations r
            ON r.tenant_id = p_tenant_id
           AND r.resource_kind = a.resource_kind
           AND r.resource_id = a.resource_id
           AND r.released_at IS NULL
           AND r.during && a.during
         WHERE r.version_id IS DISTINCT FROM v_ptr_version_id
      ) q
  ), '[]'::jsonb);

  RETURN errors;
END;
$$;
