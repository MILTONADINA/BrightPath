-- Feature 55 US-55.5 (J140): evidence recorded by a rostered platform operator.
-- operation_evidence_operator_records is CONTROL_PLANE data (opaque ids and
-- digests only, no tenant records), owner: release authority (feature 55), like
-- operation_evidence_links. Links and records are append-only: a wrong one is
-- superseded, never changed or deleted.
-- Forward recovery: a new migration drops the triggers, then this table.

CREATE TABLE IF NOT EXISTS public.operation_evidence_operator_records (
  id             uuid PRIMARY KEY REFERENCES public.operation_evidence_links(id),
  recorded_by    uuid NOT NULL,
  supersedes_id  uuid UNIQUE REFERENCES public.operation_evidence_operator_records(id),
  intent_id      uuid NOT NULL UNIQUE,
  request_digest char(64) NOT NULL,
  link_digest    char(64) NOT NULL,
  recorded_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.operation_evidence_operator_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS operation_evidence_operator_records_deny_direct
  ON public.operation_evidence_operator_records;
CREATE POLICY operation_evidence_operator_records_deny_direct
  ON public.operation_evidence_operator_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.operation_evidence_operator_records FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.refuse_operation_evidence_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'operation evidence is append-only';
END;
$$;

DROP TRIGGER IF EXISTS operation_evidence_operator_records_immutable
  ON public.operation_evidence_operator_records;
CREATE TRIGGER operation_evidence_operator_records_immutable
  BEFORE UPDATE OR DELETE ON public.operation_evidence_operator_records
  FOR EACH ROW EXECUTE FUNCTION public.refuse_operation_evidence_change();
DROP TRIGGER IF EXISTS operation_evidence_operator_records_no_truncate
  ON public.operation_evidence_operator_records;
CREATE TRIGGER operation_evidence_operator_records_no_truncate
  BEFORE TRUNCATE ON public.operation_evidence_operator_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.refuse_operation_evidence_change();

-- A link an operator recorded is never changed or removed. Other links keep the
-- rules their own migrations gave them.
CREATE OR REPLACE FUNCTION public.refuse_operator_evidence_link_change()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.operation_evidence_operator_records r
              WHERE r.id = OLD.id) THEN
    RAISE EXCEPTION 'operation evidence is append-only';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS operation_evidence_links_operator_immutable
  ON public.operation_evidence_links;
CREATE TRIGGER operation_evidence_links_operator_immutable
  BEFORE UPDATE OR DELETE ON public.operation_evidence_links
  FOR EACH ROW EXECUTE FUNCTION public.refuse_operator_evidence_link_change();
