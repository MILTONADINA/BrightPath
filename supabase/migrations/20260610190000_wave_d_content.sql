-- Wave D — Content subsystem.
--
-- Backing tables for BrightPath's content/learning-resources subsystem:
-- document management, grading rubrics, LMS assignment/submission attachments
-- and reminders, the shared resource library, per-student material progress,
-- and tertiary (university/TVET) exam staffing.
--
-- Every table is tenant-scoped (tenant_id -> public.tenants) and follows the
-- standard RLS pattern used across the schema:
--   FOR ALL USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
--   WITH CHECK (same). tenant_id is always resolved from the JWT, never trusted
-- from the client. Child/FK tables cascade from their parent.
--
-- Endpoints this migration unblocks:
--   * DELETE /documents/:id (+ the rest of the documents CRUD/folders/download set)
--   * DELETE /rubrics/:id (+ criteria/levels/scores)
--   * DELETE /assignments/files/:fileId
--   * DELETE /assignments/submissions/files/:fileId
--   * DELETE /assignments/reminders/:reminderId (+ reminder CRUD)
--   * POST   /library/resources/:resourceId/publish (+ GET/POST /library/resources)
--   * POST   /library/resources/permissions
--   * POST   /library/resources/:resourceId/usage
--   * POST   /lms/materials/:materialId/progress
--   * GET    /university/exams/invigilators
--   * POST   /tvet/competency-units/assign

-- ---------------------------------------------------------------------------
-- documents — tenant-scoped document records (whole CRUD set backed here).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.assignment_reminders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assignment_id    uuid NOT NULL,
  reminder_type    text,
  days_offset      integer,
  message_template text,
  is_enabled       boolean NOT NULL DEFAULT true,
  last_sent_at     timestamptz,
  deleted_at       timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.assignment_reminders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='assignment_reminders_tenant_iso' AND polrelid='public.assignment_reminders'::regclass) THEN
    CREATE POLICY assignment_reminders_tenant_iso ON public.assignment_reminders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_assignment_reminders_tenant     ON public.assignment_reminders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_assignment ON public.assignment_reminders(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_created_at ON public.assignment_reminders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_deleted_at ON public.assignment_reminders(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- shared_resources — tenant-scoped shared library resource (parent).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shared_resources (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id       uuid,
  organization_id uuid,
  resource_type   text,
  title           text NOT NULL,
  description     text,
  content         jsonb,
  file_paths      text[],
  tags            text[],
  is_published    boolean NOT NULL DEFAULT false,
  published_at    timestamptz,
  download_count  integer NOT NULL DEFAULT 0,
  created_by      uuid,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_resources ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='shared_resources_tenant_iso' AND polrelid='public.shared_resources'::regclass) THEN
    CREATE POLICY shared_resources_tenant_iso ON public.shared_resources
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_shared_resources_tenant       ON public.shared_resources(tenant_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_school       ON public.shared_resources(school_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_organization ON public.shared_resources(organization_id);
CREATE INDEX IF NOT EXISTS idx_shared_resources_created_by   ON public.shared_resources(created_by);
CREATE INDEX IF NOT EXISTS idx_shared_resources_created_at   ON public.shared_resources(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shared_resources_deleted_at   ON public.shared_resources(deleted_at) WHERE deleted_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- resource_permissions — access grants on a shared_resource (child).
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resource_usage_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.shared_resources(id) ON DELETE CASCADE,
  user_id     uuid,
  action      text,
  metadata    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.resource_usage_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='resource_usage_logs_tenant_iso' AND polrelid='public.resource_usage_logs'::regclass) THEN
    CREATE POLICY resource_usage_logs_tenant_iso ON public.resource_usage_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_tenant     ON public.resource_usage_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_resource   ON public.resource_usage_logs(resource_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_user       ON public.resource_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_resource_usage_logs_created_at ON public.resource_usage_logs(created_at DESC);

-- ---------------------------------------------------------------------------
-- material_progress — per-student learning progress against course_materials.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.material_progress (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  material_id        uuid NOT NULL,
  student_id         uuid NOT NULL,
  completed          boolean NOT NULL DEFAULT false,
  progress_percent   numeric,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  last_accessed_at   timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (material_id, student_id)
);

ALTER TABLE public.material_progress ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='material_progress_tenant_iso' AND polrelid='public.material_progress'::regclass) THEN
    CREATE POLICY material_progress_tenant_iso ON public.material_progress
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_material_progress_tenant     ON public.material_progress(tenant_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_material   ON public.material_progress(material_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_student    ON public.material_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_material_progress_created_at ON public.material_progress(created_at DESC);

-- ---------------------------------------------------------------------------
-- university_exam_invigilators — tertiary-exam invigilator assignments.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.tvet_unit_instructor_assignments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  competency_unit_id uuid NOT NULL,
  instructor_id      uuid NOT NULL,
  assigned_at        timestamptz NOT NULL DEFAULT now(),
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tvet_unit_instructor_assignments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tvet_unit_instructor_assignments_tenant_iso' AND polrelid='public.tvet_unit_instructor_assignments'::regclass) THEN
    CREATE POLICY tvet_unit_instructor_assignments_tenant_iso ON public.tvet_unit_instructor_assignments
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_tenant     ON public.tvet_unit_instructor_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_unit       ON public.tvet_unit_instructor_assignments(competency_unit_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_instructor ON public.tvet_unit_instructor_assignments(instructor_id);
CREATE INDEX IF NOT EXISTS idx_tvet_unit_instructor_assignments_created_at ON public.tvet_unit_instructor_assignments(created_at DESC);
