-- Feature 55 FR-015: a published evidence link cannot be updated or deleted,
-- and the two 20261229224600 history tables get explicit deny-direct policies.
-- Adds a function, a trigger and two policies; no table, column or row changes.
-- Forward recovery: a later migration may remove the trigger and the policies.
BEGIN;

CREATE FUNCTION public.operation_evidence_link_published_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.operation_evidence_publications p WHERE p.id = OLD.id) THEN
    RAISE EXCEPTION 'published evidence links are append only' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER evidence_link_published_append_only BEFORE UPDATE OR DELETE ON public.operation_evidence_links
FOR EACH ROW EXECUTE FUNCTION public.operation_evidence_link_published_guard();

CREATE POLICY security_round_assignment_revocations_deny_direct ON public.security_round_assignment_revocations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY operation_evidence_publications_deny_direct ON public.operation_evidence_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
