-- J118/J119/J120: retain the approver's structured decision provenance.
-- Existing historical rows are untouched. These nullable columns do not assert
-- that an older publication had a recorded reason, window or evidence source.
-- No policy values, appointments, retroactive evaluation or scheduling is seeded.
BEGIN;
ALTER TABLE public.admission_policy_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz, ADD COLUMN evidence_provenance jsonb;
ALTER TABLE public.admission_expiry_policy_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz, ADD COLUMN evidence_provenance jsonb;
ALTER TABLE public.admission_capacity_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz, ADD COLUMN evidence_provenance jsonb;

CREATE FUNCTION public.admission_publication_provenance_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE evidence jsonb;
BEGIN
  IF NEW.reason IS NULL OR length(btrim(NEW.reason)) = 0
    OR NEW.effective_from IS NULL OR NOT isfinite(NEW.effective_from)
    OR (NEW.effective_to IS NOT NULL AND
      (NOT isfinite(NEW.effective_to) OR NEW.effective_to <= NEW.effective_from))
    OR NEW.evidence_provenance IS NULL
    OR jsonb_typeof(NEW.evidence_provenance) <> 'array' THEN
    RAISE EXCEPTION 'admission publication requires structured provenance';
  END IF;
  IF jsonb_array_length(NEW.evidence_provenance) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'admission publication requires recorded evidence';
  END IF;
  FOR evidence IN SELECT value FROM jsonb_array_elements(NEW.evidence_provenance) LOOP
    IF jsonb_typeof(evidence) <> 'object'
      OR (SELECT count(*) FROM jsonb_object_keys(evidence)) <> 4
      OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string'
      OR length(btrim(evidence->>'reference')) NOT BETWEEN 1 AND 240
      OR jsonb_typeof(evidence->'source_ref') IS DISTINCT FROM 'string'
      OR length(btrim(evidence->>'source_ref')) NOT BETWEEN 1 AND 240
      OR jsonb_typeof(evidence->'recorded_by') IS DISTINCT FROM 'string'
      OR (evidence->>'recorded_by') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      OR jsonb_typeof(evidence->'recorded_at') IS DISTINCT FROM 'string'
      OR (evidence->>'recorded_at') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$'
      OR NOT isfinite((evidence->>'recorded_at')::timestamptz) THEN
      RAISE EXCEPTION 'admission publication evidence provenance is incomplete';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.admission_publication_provenance_guard() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER admission_policy_structured_provenance BEFORE INSERT ON public.admission_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_provenance_guard();
CREATE TRIGGER admission_expiry_structured_provenance BEFORE INSERT ON public.admission_expiry_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_provenance_guard();
CREATE TRIGGER admission_capacity_structured_provenance BEFORE INSERT ON public.admission_capacity_versions
  FOR EACH ROW EXECUTE FUNCTION public.admission_publication_provenance_guard();
-- All prior authorization, shared-lock, CAS, append-only and RLS guards remain.
-- Recovery is forward-only: disable callers, retain provenance and history.
COMMIT;
