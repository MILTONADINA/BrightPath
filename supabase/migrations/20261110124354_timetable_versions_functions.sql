-- Feature 89: interval, validation, publication and withdrawal functions for the
-- versioned timetable tables of 20261110175600_timetable_versions_tables.sql.
-- Publication is one plpgsql function: it locks the school+period pointer, re-validates
-- at commit, reserves rooms, staff and cohorts behind the exclusion constraint,
-- supersedes the previous version, moves the pointer and writes the audit row, all in
-- one transaction. Every refusal is a RAISE with a stable `timetable.*` token the
-- backend maps to a registered error code.
BEGIN;

-- The concrete school-local intervals of a version, one row per (slot, date, resource).
-- Instants are computed per concrete date from the school timezone (never a fixed
-- offset); a draft uses the policy margins, a published version its snapshot.
CREATE OR REPLACE FUNCTION public.timetable_version_intervals(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid
)
RETURNS TABLE (
  slot_no integer,
  resource_kind text,
  resource_id uuid,
  during tstzrange,
  local_date date
)
LANGUAGE sql
STABLE
AS $$
  SELECT s.slot_no,
         r.kind,
         r.id,
         tstzrange(
           (g.d::timestamp + s.local_start
             - make_interval(mins => CASE WHEN v.state IN ('draft', 'validated')
                                          THEN pol.margin_before_min ELSE s.margin_before_min END))
             AT TIME ZONE v.school_timezone,
           (g.d::timestamp + s.local_end
             + make_interval(mins => CASE WHEN v.state IN ('draft', 'validated')
                                          THEN pol.margin_after_min ELSE s.margin_after_min END))
             AT TIME ZONE v.school_timezone,
           '[)'),
         g.d
    FROM public.timetable_versions v
    JOIN public.timetable_policy_versions pol
      ON pol.id = v.policy_version_id
     AND pol.tenant_id = v.tenant_id
     AND pol.organization_id = v.organization_id
    JOIN public.timetable_version_slots s
      ON s.version_id = v.id
     AND s.tenant_id = v.tenant_id
     AND s.organization_id = v.organization_id
    CROSS JOIN LATERAL (
      SELECT gs::date AS d
        FROM generate_series(s.local_date_from::timestamp, s.local_date_to::timestamp, interval '1 day') AS gs
    ) g
    CROSS JOIN LATERAL (
      SELECT 'room'::text AS kind, s.room_id AS id WHERE s.room_id IS NOT NULL
      UNION ALL
      SELECT 'staff'::text, x FROM unnest(s.staff_ids) AS x
      UNION ALL
      SELECT 'cohort'::text, x FROM unnest(s.cohort_ids) AS x
      UNION ALL
      SELECT 'resource'::text, x FROM unnest(s.resource_ids) AS x
    ) r
   WHERE v.id = p_version_id
     AND v.tenant_id = p_tenant_id
     AND v.organization_id = p_organization_id
     AND s.local_start < s.local_end
     AND extract(isodow FROM g.d) = s.local_day
$$;

-- Full validation of a version: returns a jsonb array of errors (empty = valid). Each
-- error carries a type and the slot number; cross-school references never name the
-- foreign row. Nothing is written.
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
     WHERE o.tenant_id = p_tenant_id AND o.id <> v_term.id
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

-- Releases the claims of every published version whose scheduled withdrawal is due.
-- Called under the pointer lock by publish and withdraw.
CREATE OR REPLACE FUNCTION public.timetable_apply_due_withdrawals(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_period_id uuid
)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
  f record;
  v_applied integer := 0;
BEGIN
  FOR f IN
    SELECT w.id, w.version_id, w.effective_at
      FROM public.timetable_withdrawals w
      JOIN public.timetable_versions v
        ON v.id = w.version_id AND v.state = 'published'
     WHERE w.tenant_id = p_tenant_id AND w.organization_id = p_organization_id
       AND v.period_id = p_period_id AND w.kind = 'withdraw' AND w.effective_at <= now()
     ORDER BY w.effective_at
  LOOP
    UPDATE public.timetable_versions
       SET state = 'withdrawn', withdrawn_at = f.effective_at, updated_at = now()
     WHERE id = f.version_id;
    UPDATE public.timetable_reservations
       SET released_at = now(), released_by_fact_id = f.id
     WHERE version_id = f.version_id AND released_at IS NULL;
    UPDATE public.timetable_publication_pointer
       SET version_id = NULL, pointer_version = pointer_version + 1, updated_at = now()
     WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id
       AND period_id = p_period_id AND version_id = f.version_id;
    v_applied := v_applied + 1;
  END LOOP;
  RETURN v_applied;
END;
$$;

-- Publishes one validated draft: a new immutable published version (a copy of the
-- draft, which stays), its reservations, the supersession of the previous version,
-- the pointer move, per-recipient delivery rows and the audit row, atomically.
CREATE OR REPLACE FUNCTION public.timetable_version_publish(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_draft_id uuid,
  p_actor_id uuid,
  p_intent_id uuid,
  p_revision integer,
  p_school_timezone text
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  d public.timetable_versions%ROWTYPE;
  prior public.timetable_versions%ROWTYPE;
  cur public.timetable_policy_versions%ROWTYPE;
  v_ptr public.timetable_publication_pointer%ROWTYPE;
  v_period uuid;
  v_report jsonb;
  v_new uuid := gen_random_uuid();
  v_version_no integer;
  v_fact uuid;
  v_detail text;
  v_hit text[];
BEGIN
  SELECT period_id INTO v_period FROM public.timetable_versions
   WHERE id = p_draft_id AND tenant_id = p_tenant_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    -- A retried publish of a draft that no longer resolves still replays.
    SELECT * INTO prior FROM public.timetable_versions
     WHERE tenant_id = p_tenant_id AND publish_intent_id = p_intent_id;
    IF FOUND AND prior.organization_id = p_organization_id AND prior.source_draft_id = p_draft_id THEN
      RETURN prior.id;
    END IF;
    RAISE EXCEPTION 'timetable.version_not_found' USING ERRCODE = 'no_data_found';
  END IF;

  -- One publisher at a time per school + period.
  INSERT INTO public.timetable_publication_pointer (tenant_id, organization_id, period_id)
  VALUES (p_tenant_id, p_organization_id, v_period)
  ON CONFLICT (tenant_id, organization_id, period_id) DO NOTHING;
  SELECT * INTO v_ptr FROM public.timetable_publication_pointer
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id AND period_id = v_period
   FOR UPDATE;

  -- Replay: the same intent returns the publication it made.
  SELECT * INTO prior FROM public.timetable_versions
   WHERE tenant_id = p_tenant_id AND publish_intent_id = p_intent_id;
  IF FOUND THEN
    IF prior.organization_id = p_organization_id AND prior.source_draft_id = p_draft_id THEN
      RETURN prior.id;
    END IF;
    RAISE EXCEPTION 'timetable.intent_conflict' USING ERRCODE = 'unique_violation';
  END IF;

  PERFORM public.timetable_apply_due_withdrawals(p_tenant_id, p_organization_id, v_period);
  SELECT * INTO v_ptr FROM public.timetable_publication_pointer WHERE id = v_ptr.id;

  SELECT * INTO d FROM public.timetable_versions
   WHERE id = p_draft_id AND tenant_id = p_tenant_id AND organization_id = p_organization_id
   FOR UPDATE;
  IF d.state NOT IN ('draft', 'validated') THEN
    RAISE EXCEPTION 'timetable.not_a_draft' USING ERRCODE = 'check_violation';
  END IF;
  IF d.revision <> p_revision THEN
    RAISE EXCEPTION 'timetable.stale_base' USING ERRCODE = 'serialization_failure';
  END IF;

  SELECT * INTO cur FROM public.timetable_policy_versions
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id
   ORDER BY version_no DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  IF d.policy_version_id <> cur.id OR EXISTS (
       SELECT 1 FROM public.timetable_clash_exceptions e
        WHERE e.tenant_id = p_tenant_id AND e.organization_id = p_organization_id
          AND e.version_id = d.id AND e.policy_version_id <> cur.id) THEN
    RAISE EXCEPTION 'timetable.policy_stale' USING ERRCODE = 'serialization_failure';
  END IF;
  IF d.base_version <> v_ptr.pointer_version THEN
    RAISE EXCEPTION 'timetable.stale_base' USING ERRCODE = 'serialization_failure';
  END IF;
  IF d.state <> 'validated' THEN
    RAISE EXCEPTION 'timetable.validation_required' USING ERRCODE = 'check_violation';
  END IF;

  v_report := public.timetable_version_validate(p_tenant_id, p_organization_id, d.id, p_school_timezone);
  IF jsonb_array_length(v_report) > 0 THEN
    RAISE EXCEPTION 'timetable.validation_failed' USING ERRCODE = 'check_violation';
  END IF;

  SELECT COALESCE(max(version_no), 0) + 1 INTO v_version_no FROM public.timetable_versions
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id AND period_id = v_period;

  INSERT INTO public.timetable_versions (
    id, tenant_id, organization_id, period_id, version_no, state, name, school_timezone,
    policy_version_id, policy_versions, validation_report, validated_at, validated_by,
    revision, base_version, source_draft_id, supersedes, slot_count,
    published_at, published_by, publish_intent_id, created_by)
  VALUES (
    v_new, p_tenant_id, p_organization_id, v_period, v_version_no, 'published', d.name, d.school_timezone,
    cur.id,
    jsonb_build_object(
      'policy_version_id', cur.id, 'policy_version_no', cur.version_no,
      'allocation_model', cur.allocation_model, 'collision_rule', cur.collision_rule,
      'margin_before_min', cur.margin_before_min, 'margin_after_min', cur.margin_after_min,
      'notice_minutes', cur.notice_minutes, 'custody_minutes', cur.custody_minutes,
      'accommodation_version', cur.accommodation_version),
    v_report, d.validated_at, d.validated_by, d.revision, d.base_version, d.id,
    v_ptr.version_id, d.slot_count, now(), p_actor_id, p_intent_id, p_actor_id);

  INSERT INTO public.timetable_version_slots (
    tenant_id, organization_id, version_id, slot_no, class_section_id, subject_id,
    offering_version_id, local_day, local_start, local_end, local_date_from, local_date_to,
    room_id, staff_ids, cohort_ids, resource_ids, margin_before_min, margin_after_min)
  SELECT s.tenant_id, s.organization_id, v_new, s.slot_no, s.class_section_id, s.subject_id,
         s.offering_version_id, s.local_day, s.local_start, s.local_end, s.local_date_from, s.local_date_to,
         s.room_id, s.staff_ids, s.cohort_ids, s.resource_ids, cur.margin_before_min, cur.margin_after_min
    FROM public.timetable_version_slots s
   WHERE s.version_id = d.id AND s.tenant_id = p_tenant_id AND s.organization_id = p_organization_id;

  IF v_ptr.version_id IS NOT NULL THEN
    UPDATE public.timetable_versions
       SET state = 'superseded', updated_at = now()
     WHERE id = v_ptr.version_id AND tenant_id = p_tenant_id
       AND organization_id = p_organization_id AND state = 'published';
    INSERT INTO public.timetable_withdrawals (
      tenant_id, organization_id, version_id, kind, successor_version_id,
      effective_at, reason, actor_id, intent_id)
    VALUES (
      p_tenant_id, p_organization_id, v_ptr.version_id, 'supersede', v_new,
      now(), 'superseded by publication', p_actor_id, p_intent_id)
    RETURNING id INTO v_fact;
    UPDATE public.timetable_reservations
       SET released_at = now(), released_by_fact_id = v_fact
     WHERE version_id = v_ptr.version_id AND released_at IS NULL;
  END IF;

  BEGIN
    INSERT INTO public.timetable_reservations (
      tenant_id, organization_id, version_id, slot_no, resource_kind, resource_id, during)
    SELECT DISTINCT p_tenant_id, p_organization_id, v_new, i.slot_no, i.resource_kind, i.resource_id, i.during
      FROM public.timetable_version_intervals(p_tenant_id, p_organization_id, v_new) i
     WHERE NOT isempty(i.during)
       AND NOT (
         i.resource_kind = 'cohort'
         AND cur.collision_rule = 'exception_allowed'
         AND EXISTS (
           SELECT 1 FROM public.timetable_clash_exceptions e
            WHERE e.tenant_id = p_tenant_id AND e.organization_id = p_organization_id
              AND e.version_id = d.id AND e.policy_version_id = cur.id
              AND e.expires_at > now()
              AND e.resource_id = i.resource_id
              AND e.slot_no_b = i.slot_no));
  EXCEPTION WHEN exclusion_violation THEN
    GET STACKED DIAGNOSTICS v_detail = PG_EXCEPTION_DETAIL;
    v_hit := regexp_match(COALESCE(v_detail, ''), '=\([0-9a-f-]{36}, ([a-z]+), ([0-9a-f-]{36}),');
    RAISE EXCEPTION 'timetable.resource_conflict kind=% id=%',
      COALESCE(v_hit[1], 'unknown'), COALESCE(v_hit[2], 'unknown')
      USING ERRCODE = 'exclusion_violation';
  END;

  UPDATE public.timetable_publication_pointer
     SET version_id = v_new, pointer_version = pointer_version + 1, updated_at = now()
   WHERE id = v_ptr.id;

  INSERT INTO public.timetable_deliveries (tenant_id, organization_id, version_id, recipient_id)
  SELECT DISTINCT p_tenant_id, p_organization_id, v_new, st.user_id
    FROM public.timetable_version_slots s
    CROSS JOIN LATERAL unnest(s.staff_ids) AS sid(id)
    JOIN public.staff st
      ON st.id = sid.id AND st.tenant_id = p_tenant_id AND st.organization_id = p_organization_id
   WHERE s.version_id = v_new
  ON CONFLICT (version_id, recipient_id) DO NOTHING;

  INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, resource_id, school_id, changes, status)
  VALUES (
    p_tenant_id, p_actor_id, 'timetable.published', 'timetable_version', v_new, p_organization_id,
    jsonb_build_object('draft_id', d.id, 'version_no', v_version_no, 'intent_id', p_intent_id,
                       'superseded_version_id', v_ptr.version_id),
    'success');

  RETURN v_new;
END;
$$;

-- Withdraws the current published version at an explicit effective time with notice.
-- The draft that produced it is untouched. Returns the immutable withdrawal fact id.
CREATE OR REPLACE FUNCTION public.timetable_version_withdraw(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_actor_id uuid,
  p_intent_id uuid,
  p_effective_at timestamptz,
  p_notice_message text,
  p_reason text,
  p_base_pointer_version integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v public.timetable_versions%ROWTYPE;
  w public.timetable_withdrawals%ROWTYPE;
  cur public.timetable_policy_versions%ROWTYPE;
  v_ptr public.timetable_publication_pointer%ROWTYPE;
  v_fact uuid;
  v_notice integer;
BEGIN
  SELECT * INTO v FROM public.timetable_versions
   WHERE id = p_version_id AND tenant_id = p_tenant_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.version_not_found' USING ERRCODE = 'no_data_found';
  END IF;

  SELECT * INTO v_ptr FROM public.timetable_publication_pointer
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id AND period_id = v.period_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.not_published' USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO w FROM public.timetable_withdrawals
   WHERE tenant_id = p_tenant_id AND intent_id = p_intent_id;
  IF FOUND THEN
    IF w.organization_id = p_organization_id AND w.version_id = p_version_id AND w.kind = 'withdraw' THEN
      RETURN w.id;
    END IF;
    RAISE EXCEPTION 'timetable.intent_conflict' USING ERRCODE = 'unique_violation';
  END IF;

  PERFORM public.timetable_apply_due_withdrawals(p_tenant_id, p_organization_id, v.period_id);
  SELECT * INTO v_ptr FROM public.timetable_publication_pointer WHERE id = v_ptr.id;
  SELECT * INTO v FROM public.timetable_versions WHERE id = p_version_id;

  IF v.state <> 'published' OR v_ptr.version_id IS DISTINCT FROM v.id THEN
    RAISE EXCEPTION 'timetable.not_published' USING ERRCODE = 'check_violation';
  END IF;
  IF p_base_pointer_version <> v_ptr.pointer_version THEN
    RAISE EXCEPTION 'timetable.stale_base' USING ERRCODE = 'serialization_failure';
  END IF;
  IF EXISTS (SELECT 1 FROM public.timetable_withdrawals
              WHERE version_id = v.id AND kind = 'withdraw') THEN
    RAISE EXCEPTION 'timetable.already_withdrawn' USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO cur FROM public.timetable_policy_versions
   WHERE tenant_id = p_tenant_id AND organization_id = p_organization_id
   ORDER BY version_no DESC LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'timetable.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  v_notice := cur.notice_minutes;
  IF p_effective_at < now() + make_interval(mins => v_notice) THEN
    RAISE EXCEPTION 'timetable.notice_too_short' USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.timetable_withdrawals (
    tenant_id, organization_id, version_id, kind, effective_at, notice_message,
    reason, actor_id, intent_id)
  VALUES (
    p_tenant_id, p_organization_id, v.id, 'withdraw', p_effective_at, p_notice_message,
    p_reason, p_actor_id, p_intent_id)
  RETURNING id INTO v_fact;

  PERFORM public.timetable_apply_due_withdrawals(p_tenant_id, p_organization_id, v.period_id);

  INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, resource_id, school_id, changes, status)
  VALUES (
    p_tenant_id, p_actor_id, 'timetable.withdrawn', 'timetable_version', v.id, p_organization_id,
    jsonb_build_object('fact_id', v_fact, 'intent_id', p_intent_id, 'effective_at', p_effective_at),
    'success');

  RETURN v_fact;
END;
$$;

COMMIT;
