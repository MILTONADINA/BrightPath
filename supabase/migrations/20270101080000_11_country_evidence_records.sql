-- Feature 11 (b0101): the stored records a country profile proposal picks its evidence from.
-- One operator drafts a record (title, source, date); another verifies it. The content never
-- changes; the only permitted update is the one verification. No row is deleted.
--
-- Closed catalogue class (no tenant_id, CLAUDE.md rule 5): PLATFORM_CATALOGUE, written only by
-- platform operators through the NestJS routes (service_role).
--
-- Review declarations (gate 73):
-- Restore path: forward recovery. Reversal is a new migration that drops the table
--   country_evidence_records and the function bp_country_evidence_records_guard(). Records
--   written since apply are lost, so export them first. Country profile versions that cite a
--   record keep the reference text.
-- End of review declarations.
BEGIN;

CREATE TABLE public.country_evidence_records (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  record_title          text NOT NULL CHECK (char_length(record_title) BETWEEN 1 AND 200),
  record_source         text NOT NULL CHECK (char_length(record_source) BETWEEN 1 AND 500),
  source_date           date NOT NULL,
  content_digest        text NOT NULL CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  intent_id             uuid NOT NULL,
  intent_digest         text NOT NULL,
  drafted_by            uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  verify_intent_id      uuid,
  verify_intent_digest  text,
  verified_by           uuid,
  verified_at           timestamptz,
  CONSTRAINT country_evidence_records_intent_key UNIQUE (intent_id),
  CONSTRAINT country_evidence_records_verify_intent_key UNIQUE (verify_intent_id),
  CONSTRAINT country_evidence_records_two_operators CHECK (
    verified_by IS NULL OR verified_by <> drafted_by
  ),
  CONSTRAINT country_evidence_records_verification_whole CHECK (
    num_nulls(verify_intent_id, verify_intent_digest, verified_by, verified_at) IN (0, 4)
  )
);

CREATE INDEX idx_country_evidence_records_newest
  ON public.country_evidence_records (created_at DESC, id DESC);

CREATE OR REPLACE FUNCTION public.bp_country_evidence_records_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'country_evidence_records rows are retained as history'
      USING ERRCODE = 'P0001';
  END IF;
  IF OLD.verified_by IS NOT NULL
     OR NEW.verified_by IS NULL
     OR ROW(NEW.id, NEW.record_title, NEW.record_source, NEW.source_date, NEW.content_digest,
            NEW.intent_id, NEW.intent_digest, NEW.drafted_by, NEW.created_at)
        IS DISTINCT FROM
        ROW(OLD.id, OLD.record_title, OLD.record_source, OLD.source_date, OLD.content_digest,
            OLD.intent_id, OLD.intent_digest, OLD.drafted_by, OLD.created_at) THEN
    RAISE EXCEPTION 'a country evidence record changes only by its one verification'
      USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER country_evidence_records_guarded
  BEFORE UPDATE OR DELETE ON public.country_evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_country_evidence_records_guard();
CREATE TRIGGER country_evidence_records_no_truncate
  BEFORE TRUNCATE ON public.country_evidence_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_country_evidence_records_guard();

ALTER TABLE public.country_evidence_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY country_evidence_records_deny_direct
  ON public.country_evidence_records
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.country_evidence_records FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_country_evidence_records_guard() FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.country_evidence_records TO service_role;

COMMIT;
