-- Student welfare records (counselor "Student Welfare" board). No table existed;
-- the frontend WelfareRecord type defines the shape. Tenant-scoped with the
-- same RLS pattern as the rest of the schema (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL).

CREATE TABLE IF NOT EXISTS public.welfare_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id  uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  category    varchar(30) NOT NULL,
  severity    varchar(20) NOT NULL DEFAULT 'low',
  description text NOT NULL DEFAULT '',
  status      varchar(20) NOT NULL DEFAULT 'open',
  -- Free-text label captured from the "Reported By" form field (a staff name,
  -- not necessarily a system user). Authoritative reporter provenance lives in
  -- the audit log (userId = JWT sub on CREATE).
  reported_by varchar(255),
  reported_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by varchar(255),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT welfare_records_category_check CHECK (category IN ('mental_health','family','financial','social','health','other')),
  CONSTRAINT welfare_records_severity_check CHECK (severity IN ('low','medium','high','critical')),
  CONSTRAINT welfare_records_status_check   CHECK (status IN ('open','monitoring','resolved','referred'))
);

ALTER TABLE public.welfare_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='welfare_records_tenant_iso' AND polrelid='public.welfare_records'::regclass) THEN
    CREATE POLICY welfare_records_tenant_iso ON public.welfare_records
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_welfare_records_tenant     ON public.welfare_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_welfare_records_student    ON public.welfare_records(student_id);
CREATE INDEX IF NOT EXISTS idx_welfare_records_status     ON public.welfare_records(status);
CREATE INDEX IF NOT EXISTS idx_welfare_records_created_at ON public.welfare_records(created_at DESC);
