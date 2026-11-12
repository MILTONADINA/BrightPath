-- FR-019 (BP-BLUEPRINT-0588-001): retrieval of an issued transcript needs a short-lived,
-- object-specific capability bound to the user who minted it. Only the SHA-256 of the
-- token is stored, so the database never holds a usable token. A physical issue records
-- its custody and receipt as an append-only row. Both tables are tenant-scoped, RLS
-- enabled, backend-only, with client roles denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_download_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuance_id uuid NOT NULL REFERENCES public.transcript_issuances(id) ON DELETE NO ACTION,
  intent_id uuid NOT NULL,
  token_sha256 text NOT NULL CHECK (token_sha256 ~ '^[0-9a-f]{64}$'),
  purpose text NOT NULL CHECK (purpose = 'download'),
  issued_to uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_download_capabilities_intent_unique UNIQUE (tenant_id, intent_id),
  CONSTRAINT transcript_download_capabilities_token_unique UNIQUE (token_sha256),
  CONSTRAINT transcript_download_capabilities_short_lived CHECK (
    expires_at > created_at AND expires_at <= created_at + interval '15 minutes'
  )
);

CREATE INDEX IF NOT EXISTS transcript_download_capabilities_issuance_fk_idx
  ON public.transcript_download_capabilities (issuance_id);
CREATE INDEX IF NOT EXISTS transcript_download_capabilities_issued_to_fk_idx
  ON public.transcript_download_capabilities (issued_to);

CREATE TABLE IF NOT EXISTS public.transcript_custody_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  issuance_id uuid NOT NULL REFERENCES public.transcript_issuances(id) ON DELETE NO ACTION,
  intent_id uuid NOT NULL,
  custody_kind text NOT NULL CHECK (custody_kind = 'physical_issue'),
  recipient_ref text NOT NULL CHECK (length(btrim(recipient_ref)) > 0 AND length(recipient_ref) <= 200),
  receipt_at timestamptz NOT NULL,
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_custody_records_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_custody_records_issuance_fk_idx
  ON public.transcript_custody_records (issuance_id);
CREATE INDEX IF NOT EXISTS transcript_custody_records_recorded_by_fk_idx
  ON public.transcript_custody_records (recorded_by);

CREATE OR REPLACE FUNCTION public.transcript_retrieval_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript retrieval and custody rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_download_capabilities_append_only_guard ON public.transcript_download_capabilities;
CREATE TRIGGER transcript_download_capabilities_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_download_capabilities
  FOR EACH ROW EXECUTE FUNCTION public.transcript_retrieval_append_only();

DROP TRIGGER IF EXISTS transcript_custody_records_append_only_guard ON public.transcript_custody_records;
CREATE TRIGGER transcript_custody_records_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_custody_records
  FOR EACH ROW EXECUTE FUNCTION public.transcript_retrieval_append_only();

ALTER TABLE public.transcript_download_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcript_custody_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_download_capabilities_deny_direct ON public.transcript_download_capabilities;
CREATE POLICY transcript_download_capabilities_deny_direct ON public.transcript_download_capabilities
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS transcript_custody_records_deny_direct ON public.transcript_custody_records;
CREATE POLICY transcript_custody_records_deny_direct ON public.transcript_custody_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_download_capabilities FROM anon, authenticated;
REVOKE ALL ON public.transcript_custody_records FROM anon, authenticated;

COMMIT;
