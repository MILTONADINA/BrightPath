-- FR-016 / US-60.5 (feature 60, conduct and due process).
-- A sanction is a conduct effect that a named human applies under an approval
-- reference. The reference is validated by the API and must be stored with the
-- sanction so the approval can be read back and audited, not discarded.
-- Legacy rows predate the reference and keep NULL; new writes require it at the
-- API layer and the CHECK refuses blank or over-long references in the database.
BEGIN;

ALTER TABLE public.disciplinary_sanctions
  ADD COLUMN IF NOT EXISTS approval_reference varchar(100);

ALTER TABLE public.disciplinary_sanctions
  DROP CONSTRAINT IF EXISTS disciplinary_sanctions_approval_reference_check;
ALTER TABLE public.disciplinary_sanctions
  ADD CONSTRAINT disciplinary_sanctions_approval_reference_check
  CHECK (approval_reference IS NULL
    OR (btrim(approval_reference) <> '' AND char_length(approval_reference) <= 100));

COMMIT;
