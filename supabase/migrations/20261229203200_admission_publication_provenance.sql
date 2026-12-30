-- J118/J119/J120: retain the approver's structured decision provenance.
-- Existing historical rows are untouched. These nullable columns do not assert
-- that an older publication had a recorded reason, window or evidence source.
-- No policy values, appointments, retroactive evaluation or scheduling is seeded.
-- Evidence is one typed list per field, matched position by position in the
-- signed order (feature 14 FR-008); a historical row holds four empty lists.
BEGIN;
ALTER TABLE public.admission_policy_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz,
  ADD COLUMN evidence_references varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_source_refs varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_by uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_at timestamptz(3)[] NOT NULL DEFAULT '{}';
ALTER TABLE public.admission_expiry_policy_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz,
  ADD COLUMN evidence_references varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_source_refs varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_by uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_at timestamptz(3)[] NOT NULL DEFAULT '{}';
ALTER TABLE public.admission_capacity_versions
  ADD COLUMN reason varchar(2000), ADD COLUMN effective_from timestamptz,
  ADD COLUMN effective_to timestamptz,
  ADD COLUMN evidence_references varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_source_refs varchar(240)[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_by uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN evidence_recorded_at timestamptz(3)[] NOT NULL DEFAULT '{}';

CREATE FUNCTION public.admission_publication_provenance_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE items integer;
BEGIN
  IF NEW.reason IS NULL OR length(btrim(NEW.reason)) = 0
    OR NEW.effective_from IS NULL OR NOT isfinite(NEW.effective_from)
    OR (NEW.effective_to IS NOT NULL AND
      (NOT isfinite(NEW.effective_to) OR NEW.effective_to <= NEW.effective_from)) THEN
    RAISE EXCEPTION 'admission publication requires structured provenance';
  END IF;
  items := cardinality(NEW.evidence_references);
  IF items IS NULL OR items NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'admission publication requires recorded evidence';
  END IF;
  -- A NULL list or element must refuse, so no comparison here may yield NULL.
  IF cardinality(NEW.evidence_source_refs) IS DISTINCT FROM items
    OR cardinality(NEW.evidence_recorded_by) IS DISTINCT FROM items
    OR cardinality(NEW.evidence_recorded_at) IS DISTINCT FROM items
    OR array_ndims(NEW.evidence_references) IS DISTINCT FROM 1
    OR array_ndims(NEW.evidence_source_refs) IS DISTINCT FROM 1
    OR array_ndims(NEW.evidence_recorded_by) IS DISTINCT FROM 1
    OR array_ndims(NEW.evidence_recorded_at) IS DISTINCT FROM 1
    OR EXISTS (SELECT 1 FROM unnest(NEW.evidence_references || NEW.evidence_source_refs) t
      WHERE t IS NULL OR length(btrim(t)) = 0)
    OR array_position(NEW.evidence_recorded_by, NULL) IS NOT NULL
    OR EXISTS (SELECT 1 FROM unnest(NEW.evidence_recorded_at) t
      WHERE t IS NULL OR NOT isfinite(t)) THEN
    RAISE EXCEPTION 'admission publication evidence provenance is incomplete';
  END IF;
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
