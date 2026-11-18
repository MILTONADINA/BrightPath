-- FR-003 / US-90.2 (BP-BLUEPRINT-0580-001): a grading scale version is an append-only
-- record of a scale that passed the activation check (complete, non-overlapping
-- intervals over the declared input unit, with an explicit rounding stage). A row
-- is written only after that check; a gap or overlap is refused before insert.
-- The scale spec is institution data; no default scale is ever inserted here.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.grading_scale_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  version_no integer NOT NULL CHECK (version_no >= 1),
  intent_id uuid NOT NULL,
  spec jsonb NOT NULL CHECK (jsonb_typeof(spec) = 'object'),
  created_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grading_scale_versions_version_unique UNIQUE (tenant_id, version_no),
  CONSTRAINT grading_scale_versions_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS grading_scale_versions_created_by_fk_idx
  ON public.grading_scale_versions (created_by);

CREATE OR REPLACE FUNCTION public.grading_scale_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'grading_scale_versions rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS grading_scale_versions_append_only_guard ON public.grading_scale_versions;
CREATE TRIGGER grading_scale_versions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.grading_scale_versions
  FOR EACH ROW EXECUTE FUNCTION public.grading_scale_versions_append_only();

ALTER TABLE public.grading_scale_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grading_scale_versions_deny_direct ON public.grading_scale_versions;
CREATE POLICY grading_scale_versions_deny_direct ON public.grading_scale_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.grading_scale_versions FROM anon, authenticated;

COMMIT;
