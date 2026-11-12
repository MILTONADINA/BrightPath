-- BP-BLUEPRINT-0669-001 (feature 63, FR-001): one indicator value per
-- definition, student and window. The projection writer inserts once and the
-- value id is then referenced by contests (FR-003). Adds the uniqueness the
-- earlier projection table lacked.
BEGIN;

ALTER TABLE public.participation_indicator_values
  ADD CONSTRAINT participation_indicator_values_window_key
  UNIQUE (tenant_id, organization_id, definition_id, student_id, window_start, window_end);

COMMIT;
