-- FR-014 / US-90.8 (BP-BLUEPRINT-0586-001): transcript SCOPE (interim | final) and
-- AUTHENTICITY (official | unofficial) are recorded as independent labels per request.
-- Each label record is append-only and carries the as-of boundary, the completeness
-- flag and the pending / appealed / deliberately omitted course lists. Official
-- authenticity needs an issuance reference, which is not built yet (FR-015), so the
-- service refuses an official label (TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_label_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  scope text NOT NULL CHECK (scope IN ('interim', 'final')),
  authenticity text NOT NULL CHECK (authenticity IN ('official', 'unofficial')),
  as_of timestamptz NULL,
  completeness_rule_satisfied boolean NOT NULL,
  pending_results text[] NOT NULL DEFAULT '{}',
  appealed_results text[] NOT NULL DEFAULT '{}',
  omitted_results text[] NOT NULL DEFAULT '{}',
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_label_interim_as_of CHECK (scope <> 'interim' OR as_of IS NOT NULL),
  CONSTRAINT transcript_label_final_complete CHECK (scope <> 'final' OR completeness_rule_satisfied),
  CONSTRAINT transcript_label_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_label_records_request_idx
  ON public.transcript_label_records (tenant_id, request_id);

CREATE INDEX IF NOT EXISTS transcript_label_records_request_id_fk_idx
  ON public.transcript_label_records (request_id);

CREATE INDEX IF NOT EXISTS transcript_label_records_recorded_by_fk_idx
  ON public.transcript_label_records (recorded_by);

CREATE OR REPLACE FUNCTION public.transcript_label_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript_label_records rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_label_records_append_only_guard ON public.transcript_label_records;
CREATE TRIGGER transcript_label_records_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_label_records
  FOR EACH ROW EXECUTE FUNCTION public.transcript_label_records_append_only();

ALTER TABLE public.transcript_label_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_label_records_deny_direct ON public.transcript_label_records;
CREATE POLICY transcript_label_records_deny_direct ON public.transcript_label_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_label_records FROM anon, authenticated;

COMMIT;
