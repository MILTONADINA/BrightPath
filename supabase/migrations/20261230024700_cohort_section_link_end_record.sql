-- BP-ENROLMENT-CREATE-001 (feature 96 FR-013.c): ending a published
-- cohort-to-section link records who, when and why on the link version.
-- Additive: three nullable columns, one check, and the immutability guard
-- lets the move from published to superseded write them, once. A superseded
-- row never changes again, so the record cannot be rewritten.
--
-- Forward recovery: the previous application reads none of these columns and
-- keeps working; a faulty release is rolled back by deploying it. The columns
-- are never dropped.
BEGIN;

ALTER TABLE public.cohort_section_link_versions
  ADD COLUMN IF NOT EXISTS ended_by   uuid,
  ADD COLUMN IF NOT EXISTS ended_at   timestamptz,
  ADD COLUMN IF NOT EXISTS end_reason text;

ALTER TABLE public.cohort_section_link_versions
  DROP CONSTRAINT IF EXISTS cohort_section_link_end_record;
ALTER TABLE public.cohort_section_link_versions
  ADD CONSTRAINT cohort_section_link_end_record CHECK (
    (ended_by IS NULL AND ended_at IS NULL AND end_reason IS NULL)
    OR (
      status = 'superseded'
      AND ended_by IS NOT NULL
      AND ended_at IS NOT NULL
      AND end_reason IS NOT NULL
      AND length(btrim(end_reason)) >= 1
      AND length(end_reason) <= 500
    )
  );

CREATE OR REPLACE FUNCTION public.cohort_section_link_version_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'enrolment.section_link_publish_required' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'enrolment.section_link_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'draft' AND NEW.status = 'published'
     AND (to_jsonb(NEW) - 'status' - 'published_by' - 'published_at')
       = (to_jsonb(OLD) - 'status' - 'published_by' - 'published_at') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'published' AND NEW.status = 'superseded'
     AND (to_jsonb(NEW) - 'status' - 'ended_by' - 'ended_at' - 'end_reason')
       = (to_jsonb(OLD) - 'status' - 'ended_by' - 'ended_at' - 'end_reason') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'enrolment.section_link_immutable' USING ERRCODE = 'check_violation';
END;
$$;

COMMIT;
