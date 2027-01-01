-- J073 (feature 90 FR-030): numbered copies of a course transcript. A copy is
-- written once and never changes: UPDATE, DELETE and TRUNCATE are refused.
-- Backend only (service_role); no client role reads or writes.
-- Revert: DROP TABLE public.tertiary_transcript_copies;
--         DROP FUNCTION public.bp_transcript_copy_append_only();
--         (issued copies are lost by the removal, so export them first).
CREATE TABLE IF NOT EXISTS public.tertiary_transcript_copies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  copy_number     integer NOT NULL CHECK (copy_number > 0),
  content         jsonb NOT NULL,
  content_sha256  varchar(64) NOT NULL,
  issued_by       uuid NOT NULL,
  intent_id       varchar(128) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_transcript_copies_number_key UNIQUE (tenant_id, organization_id, copy_number),
  CONSTRAINT tertiary_transcript_copies_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_tertiary_transcript_copies_student
  ON public.tertiary_transcript_copies(tenant_id, organization_id, student_id);
CREATE INDEX IF NOT EXISTS idx_tertiary_transcript_copies_org
  ON public.tertiary_transcript_copies(organization_id);
CREATE INDEX IF NOT EXISTS idx_tertiary_transcript_copies_student_fk
  ON public.tertiary_transcript_copies(student_id);

ALTER TABLE public.tertiary_transcript_copies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tertiary_transcript_copies_deny_direct ON public.tertiary_transcript_copies;
CREATE POLICY tertiary_transcript_copies_deny_direct ON public.tertiary_transcript_copies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.tertiary_transcript_copies FROM PUBLIC, anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.tertiary_transcript_copies FROM service_role;
GRANT SELECT, INSERT ON public.tertiary_transcript_copies TO service_role;

CREATE OR REPLACE FUNCTION public.bp_transcript_copy_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'a transcript copy never changes';
END;
$$;
DROP TRIGGER IF EXISTS tertiary_transcript_copies_append_only ON public.tertiary_transcript_copies;
CREATE TRIGGER tertiary_transcript_copies_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_transcript_copies
  FOR EACH ROW EXECUTE FUNCTION public.bp_transcript_copy_append_only();
DROP TRIGGER IF EXISTS tertiary_transcript_copies_no_truncate ON public.tertiary_transcript_copies;
CREATE TRIGGER tertiary_transcript_copies_no_truncate
  BEFORE TRUNCATE ON public.tertiary_transcript_copies
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_transcript_copy_append_only();
