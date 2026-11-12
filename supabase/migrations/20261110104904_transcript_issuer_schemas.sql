-- FR-011 / US-90.6 (BP-BLUEPRINT-0584-001): an approved issuer schema is the only
-- authority on which fields a transcript document may carry. Versions are
-- append-only; allowed_fields must come from the closed transcript field catalogue
-- (enforced here as well as in the application, so a schema cannot widen the document).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_issuer_schemas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuer_id text NOT NULL CHECK (length(btrim(issuer_id)) > 0 AND length(issuer_id) <= 100),
  schema_version integer NOT NULL CHECK (schema_version >= 1),
  intent_id uuid NOT NULL,
  allowed_fields text[] NOT NULL CHECK (
    allowed_fields <@ ARRAY[
      'learner_name', 'student_number', 'programme_name', 'courses',
      'credits_earned', 'cumulative_gpa', 'completion_status', 'issue_date'
    ]::text[]
  ),
  approved_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  approved_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_issuer_schemas_version_unique UNIQUE (tenant_id, issuer_id, schema_version),
  CONSTRAINT transcript_issuer_schemas_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_issuer_schemas_approved_by_fk_idx
  ON public.transcript_issuer_schemas (approved_by);

CREATE OR REPLACE FUNCTION public.transcript_issuer_schemas_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript_issuer_schemas rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_issuer_schemas_append_only_guard ON public.transcript_issuer_schemas;
CREATE TRIGGER transcript_issuer_schemas_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_issuer_schemas
  FOR EACH ROW EXECUTE FUNCTION public.transcript_issuer_schemas_append_only();

ALTER TABLE public.transcript_issuer_schemas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_issuer_schemas_deny_direct ON public.transcript_issuer_schemas;
CREATE POLICY transcript_issuer_schemas_deny_direct ON public.transcript_issuer_schemas
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_issuer_schemas FROM anon, authenticated;

COMMIT;
