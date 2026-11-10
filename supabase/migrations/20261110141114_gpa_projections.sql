-- FR-009 / US-90.5 (BP-BLUEPRINT-0583-001): a GPA projection is an append-only, content-
-- addressed record computed from one frozen set of course results under one named rule
-- version. Each version names the version it supersedes (lineage); a recompute with a
-- different content address appends the next version in the same transaction, and the
-- unique (tenant, student, version) key makes a concurrent publication an explicit
-- conflict rather than a mixed-source row. Backend-only (service_role bypasses RLS);
-- client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.gpa_projections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  version_no integer NOT NULL CHECK (version_no >= 1),
  intent_id uuid NOT NULL,
  rule_version_no integer NOT NULL CHECK (rule_version_no >= 1),
  content_address text NOT NULL CHECK (content_address ~ '^sha256:[0-9a-f]{64}$'),
  source_count integer NOT NULL CHECK (source_count >= 0),
  gpa numeric(5, 2) NOT NULL,
  total_credits numeric(10, 2) NOT NULL CHECK (total_credits >= 0),
  total_grade_points numeric(12, 2) NOT NULL,
  supersedes uuid REFERENCES public.gpa_projections(id) ON DELETE NO ACTION,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gpa_projections_version_unique UNIQUE (tenant_id, student_id, version_no),
  CONSTRAINT gpa_projections_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT gpa_projections_first_has_no_predecessor CHECK (
    (version_no = 1) = (supersedes IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS gpa_projections_student_fk_idx
  ON public.gpa_projections (student_id);
CREATE INDEX IF NOT EXISTS gpa_projections_supersedes_fk_idx
  ON public.gpa_projections (supersedes);
CREATE INDEX IF NOT EXISTS gpa_projections_created_by_fk_idx
  ON public.gpa_projections (created_by);

CREATE OR REPLACE FUNCTION public.gpa_projections_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'gpa_projections rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS gpa_projections_append_only_guard ON public.gpa_projections;
CREATE TRIGGER gpa_projections_append_only_guard
  BEFORE UPDATE OR DELETE ON public.gpa_projections
  FOR EACH ROW EXECUTE FUNCTION public.gpa_projections_append_only();

ALTER TABLE public.gpa_projections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gpa_projections_deny_direct ON public.gpa_projections;
CREATE POLICY gpa_projections_deny_direct ON public.gpa_projections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.gpa_projections FROM anon, authenticated;

COMMIT;
