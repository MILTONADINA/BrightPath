-- FR-018 (BP-BLUEPRINT-0588-001): an official transcript issuance is an append-only,
-- content-addressed artifact. The bytes are built by NestJS from one frozen GPA projection
-- and one approved issuer schema, signed by the configured issuer key version, and
-- verified against that key before the row exists. A reissue names the issuance it
-- supersedes (issuance_no is unique per request). The transitions column records the
-- requested -> source_frozen -> generating -> verified -> issued trail. Backend-only;
-- client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_issuances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE NO ACTION,
  issuance_no integer NOT NULL CHECK (issuance_no >= 1),
  intent_id uuid NOT NULL,
  issuer_id text NOT NULL CHECK (length(btrim(issuer_id)) > 0 AND length(issuer_id) <= 100),
  schema_version integer NOT NULL CHECK (schema_version >= 1),
  source_projection_id uuid NOT NULL REFERENCES public.gpa_projections(id) ON DELETE NO ACTION,
  source_content_address text NOT NULL CHECK (source_content_address ~ '^sha256:[0-9a-f]{64}$'),
  artifact_digest text NOT NULL CHECK (artifact_digest ~ '^sha256:[0-9a-f]{64}$'),
  artifact_bytes bytea NOT NULL CHECK (octet_length(artifact_bytes) > 0),
  algorithm text NOT NULL CHECK (algorithm = 'ed25519'),
  key_version integer NOT NULL CHECK (key_version >= 1),
  signature text NOT NULL CHECK (length(signature) BETWEEN 80 AND 100),
  transitions jsonb NOT NULL CHECK (jsonb_typeof(transitions) = 'array'),
  supersedes uuid REFERENCES public.transcript_issuances(id) ON DELETE NO ACTION,
  issued_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  issued_at timestamptz NOT NULL,
  retrieval_expires_at timestamptz NOT NULL,
  CONSTRAINT transcript_issuances_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT transcript_issuances_request_no_unique UNIQUE (tenant_id, request_id, issuance_no),
  CONSTRAINT transcript_issuances_first_has_no_predecessor CHECK (
    (issuance_no = 1) = (supersedes IS NULL)
  ),
  CONSTRAINT transcript_issuances_retrieval_after_issue CHECK (retrieval_expires_at > issued_at)
);

CREATE INDEX IF NOT EXISTS transcript_issuances_request_fk_idx
  ON public.transcript_issuances (request_id);
CREATE INDEX IF NOT EXISTS transcript_issuances_source_fk_idx
  ON public.transcript_issuances (source_projection_id);
CREATE INDEX IF NOT EXISTS transcript_issuances_supersedes_fk_idx
  ON public.transcript_issuances (supersedes);
CREATE INDEX IF NOT EXISTS transcript_issuances_issued_by_fk_idx
  ON public.transcript_issuances (issued_by);

CREATE OR REPLACE FUNCTION public.transcript_issuances_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript_issuances rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_issuances_append_only_guard ON public.transcript_issuances;
CREATE TRIGGER transcript_issuances_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_issuances
  FOR EACH ROW EXECUTE FUNCTION public.transcript_issuances_append_only();

ALTER TABLE public.transcript_issuances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_issuances_deny_direct ON public.transcript_issuances;
CREATE POLICY transcript_issuances_deny_direct ON public.transcript_issuances
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_issuances FROM anon, authenticated;

COMMIT;
