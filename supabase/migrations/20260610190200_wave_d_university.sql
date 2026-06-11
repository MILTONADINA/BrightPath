-- Wave D — University / Tertiary exams subsystem
--
-- Backs the higher-ed (university + TVET + senior-secondary exam analytics)
-- delivery surface. These tables are distinct from the K-12 exam models
-- (exam_sessions / exam_timetable_entries / invigilator_assignments) which are
-- session+subject scoped; the tertiary flow is semester/period scoped with its
-- own venues, registrations, timetable and invigilator roster.
--
-- Every table is tenant-scoped with the canonical RLS pattern
-- (tenant_id = get_user_tenant_id() OR is_platform_admin(), FOR ALL).
-- tenant_id is always resolved from the JWT on the backend, never trusted from
-- the client. Fully idempotent / re-runnable.
--
-- Endpoints unblocked:
--   POST   /university/exams/periods
--   GET    /university/exams/registrations
--   POST   /university/exams/registrations
--   POST   /university/exams/timetable
--   GET    /university/exams/venues
--   POST   /university/exams/venues
--   POST   /university/exams/invigilators
--   POST   /exams/practice-tests/results
--   POST   /exams/timetable/slots
--   PATCH  /exams/timetable/slots/:slotId
--   DELETE /exams/timetable/slots/:slotId
--   GET    /analytics/kcse/:year
--
-- FK note: the spec names term_id->academic_terms, but the live schema's
-- term table is public.terms (no academic_terms relation exists). To keep the
-- migration applyable we keep term_id as an indexed uuid column without a
-- dangling FK rather than reference a non-existent table.

-- ---------------------------------------------------------------------------
-- 1. university_exam_venues  (parent: referenced by timetable + invigilators)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_venues (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  venue_name  text NOT NULL,
  capacity    integer,
  location    text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_venues ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_venues_tenant_iso' AND polrelid='public.university_exam_venues'::regclass) THEN
    CREATE POLICY university_exam_venues_tenant_iso ON public.university_exam_venues
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_venues_tenant     ON public.university_exam_venues(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_venues_is_active  ON public.university_exam_venues(is_active);
CREATE INDEX IF NOT EXISTS idx_university_exam_venues_created_at ON public.university_exam_venues(created_at DESC);

-- ---------------------------------------------------------------------------
-- 2. university_exam_periods  (parent: referenced by registrations + timetable)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_periods (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  semester_id uuid REFERENCES public.semesters(id) ON DELETE CASCADE,
  name        text NOT NULL,
  start_date  date,
  end_date    date,
  status      text NOT NULL DEFAULT 'planned',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_periods ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_periods_tenant_iso' AND polrelid='public.university_exam_periods'::regclass) THEN
    CREATE POLICY university_exam_periods_tenant_iso ON public.university_exam_periods
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_periods_tenant      ON public.university_exam_periods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_semester_id ON public.university_exam_periods(semester_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_status      ON public.university_exam_periods(status);
CREATE INDEX IF NOT EXISTS idx_university_exam_periods_created_at  ON public.university_exam_periods(created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. university_exam_registrations  (child of university_exam_periods)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_registrations (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_period_id         uuid REFERENCES public.university_exam_periods(id) ON DELETE CASCADE,
  student_id             uuid REFERENCES public.students(id) ON DELETE CASCADE,
  course_registration_id uuid,
  status                 text NOT NULL DEFAULT 'registered',
  registered_at          timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_registrations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_registrations_tenant_iso' AND polrelid='public.university_exam_registrations'::regclass) THEN
    CREATE POLICY university_exam_registrations_tenant_iso ON public.university_exam_registrations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_tenant         ON public.university_exam_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_exam_period_id ON public.university_exam_registrations(exam_period_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_student_id     ON public.university_exam_registrations(student_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_course_reg_id  ON public.university_exam_registrations(course_registration_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_status         ON public.university_exam_registrations(status);
CREATE INDEX IF NOT EXISTS idx_university_exam_registrations_created_at     ON public.university_exam_registrations(created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. university_exam_timetable  (child of periods + venues + course_offerings)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_timetable (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_period_id    uuid REFERENCES public.university_exam_periods(id) ON DELETE CASCADE,
  course_offering_id uuid REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  exam_venue_id     uuid REFERENCES public.university_exam_venues(id) ON DELETE SET NULL,
  exam_date         date,
  start_time        time,
  end_time          time,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_timetable ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_timetable_tenant_iso' AND polrelid='public.university_exam_timetable'::regclass) THEN
    CREATE POLICY university_exam_timetable_tenant_iso ON public.university_exam_timetable
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_tenant             ON public.university_exam_timetable(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_period_id     ON public.university_exam_timetable(exam_period_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_course_offering_id ON public.university_exam_timetable(course_offering_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_venue_id      ON public.university_exam_timetable(exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_exam_date          ON public.university_exam_timetable(exam_date);
CREATE INDEX IF NOT EXISTS idx_university_exam_timetable_created_at         ON public.university_exam_timetable(created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. university_exam_invigilators  (child of timetable + venues + staff)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.university_exam_invigilators (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  tertiary_exam_timetable_id  uuid REFERENCES public.university_exam_timetable(id) ON DELETE CASCADE,
  staff_id                    uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  exam_venue_id               uuid REFERENCES public.university_exam_venues(id) ON DELETE SET NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.university_exam_invigilators ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='university_exam_invigilators_tenant_iso' AND polrelid='public.university_exam_invigilators'::regclass) THEN
    CREATE POLICY university_exam_invigilators_tenant_iso ON public.university_exam_invigilators
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_tenant        ON public.university_exam_invigilators(tenant_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_timetable_id  ON public.university_exam_invigilators(tertiary_exam_timetable_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_staff_id      ON public.university_exam_invigilators(staff_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_exam_venue_id ON public.university_exam_invigilators(exam_venue_id);
CREATE INDEX IF NOT EXISTS idx_university_exam_invigilators_created_at    ON public.university_exam_invigilators(created_at DESC);

-- ---------------------------------------------------------------------------
-- 6. practice_test_results  (child of students)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.practice_test_results (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  exam_type           text NOT NULL,
  student_id          uuid REFERENCES public.students(id) ON DELETE CASCADE,
  module_id           uuid,
  score               numeric(5,2),
  time_spent_minutes  integer,
  submitted_at        timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.practice_test_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='practice_test_results_tenant_iso' AND polrelid='public.practice_test_results'::regclass) THEN
    CREATE POLICY practice_test_results_tenant_iso ON public.practice_test_results
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_practice_test_results_tenant       ON public.practice_test_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_student_id   ON public.practice_test_results(student_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_module_id    ON public.practice_test_results(module_id);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_exam_type    ON public.practice_test_results(exam_type);
CREATE INDEX IF NOT EXISTS idx_practice_test_results_created_at   ON public.practice_test_results(created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. exam_timetable_slots  (term/course scoped; soft-delete-aware)
--    term_id references the live public.terms table (spec said academic_terms,
--    which does not exist) — kept as an indexed uuid without a dangling FK.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.exam_timetable_slots (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  term_id         uuid,
  course_id       uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  exam_date       date,
  start_time      time,
  end_time        time,
  venue           text,
  invigilator_id  uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exam_timetable_slots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='exam_timetable_slots_tenant_iso' AND polrelid='public.exam_timetable_slots'::regclass) THEN
    CREATE POLICY exam_timetable_slots_tenant_iso ON public.exam_timetable_slots
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_tenant         ON public.exam_timetable_slots(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_term_id        ON public.exam_timetable_slots(term_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_course_id      ON public.exam_timetable_slots(course_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_invigilator_id ON public.exam_timetable_slots(invigilator_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_exam_date      ON public.exam_timetable_slots(exam_date);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_created_at     ON public.exam_timetable_slots(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_slots_deleted_at     ON public.exam_timetable_slots(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 8. kcse_results  (Kenya senior-secondary exam analytics; child of students)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.kcse_results (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  year        integer NOT NULL,
  student_id  uuid REFERENCES public.students(id) ON DELETE CASCADE,
  subject_id  uuid,
  mean_score  numeric,
  grade       text,
  points      integer,
  stream      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kcse_results ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='kcse_results_tenant_iso' AND polrelid='public.kcse_results'::regclass) THEN
    CREATE POLICY kcse_results_tenant_iso ON public.kcse_results
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kcse_results_tenant     ON public.kcse_results(tenant_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_year       ON public.kcse_results(year);
CREATE INDEX IF NOT EXISTS idx_kcse_results_student_id ON public.kcse_results(student_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_subject_id ON public.kcse_results(subject_id);
CREATE INDEX IF NOT EXISTS idx_kcse_results_created_at ON public.kcse_results(created_at DESC);
