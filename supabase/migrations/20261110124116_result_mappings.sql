-- FR-005 / FR-006 (BP-BLUEPRINT-0581-001): a result mapping is an append-only record of the
-- label and exact grade points derived by NestJS from one verified grade result and the
-- grading scale version in force. Source marks and the percentage input are stored with it
-- as provenance. The unit is server-derived and fixed to 'percent'. A correction appends a
-- new version that supersedes the previous one; no row is ever updated or deleted, and no
-- grades row is touched. Backend-only (service_role bypasses RLS); client roles are denied.
BEGIN;

CREATE TABLE IF NOT EXISTS public.result_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  grade_id uuid NOT NULL REFERENCES public.grades(id) ON DELETE NO ACTION,
  version_no integer NOT NULL CHECK (version_no >= 1),
  intent_id uuid NOT NULL,
  scale_version_id uuid NOT NULL REFERENCES public.grading_scale_versions(id) ON DELETE NO ACTION,
  source_marks numeric(6,2) NOT NULL,
  source_max_marks integer NOT NULL CHECK (source_max_marks > 0),
  source_percent numeric NOT NULL CHECK (source_percent >= 0),
  unit text NOT NULL CHECK (unit = 'percent'),
  label text NOT NULL CHECK (length(btrim(label)) > 0),
  points numeric(10,4) NOT NULL,
  rounding_applied jsonb NULL,
  supersedes uuid NULL REFERENCES public.result_mappings(id) ON DELETE NO ACTION,
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_mappings_version_unique UNIQUE (tenant_id, grade_id, version_no),
  CONSTRAINT result_mappings_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT result_mappings_supersedes_chain CHECK ((supersedes IS NULL) = (version_no = 1))
);

CREATE INDEX IF NOT EXISTS result_mappings_grade_fk_idx ON public.result_mappings (grade_id);
CREATE INDEX IF NOT EXISTS result_mappings_scale_fk_idx ON public.result_mappings (scale_version_id);
CREATE INDEX IF NOT EXISTS result_mappings_supersedes_fk_idx ON public.result_mappings (supersedes);
CREATE INDEX IF NOT EXISTS result_mappings_created_by_fk_idx ON public.result_mappings (created_by);

CREATE OR REPLACE FUNCTION public.result_mappings_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'result_mappings rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS result_mappings_append_only_guard ON public.result_mappings;
CREATE TRIGGER result_mappings_append_only_guard
  BEFORE UPDATE OR DELETE ON public.result_mappings
  FOR EACH ROW EXECUTE FUNCTION public.result_mappings_append_only();

ALTER TABLE public.result_mappings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS result_mappings_deny_direct ON public.result_mappings;
CREATE POLICY result_mappings_deny_direct ON public.result_mappings
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.result_mappings FROM anon, authenticated;

COMMIT;
