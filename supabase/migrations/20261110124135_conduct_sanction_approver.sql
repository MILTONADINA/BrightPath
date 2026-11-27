-- US-60.5 / FR-012 (feature 60, conduct and due process).
-- A sanction is applied by one named human (imposed_by) under an approval given by
-- a different named human (approved_by). The approver is a stored reference and
-- must differ from the executor; the CHECK refuses a self-approved sanction.
BEGIN;

ALTER TABLE public.disciplinary_sanctions
  ADD COLUMN IF NOT EXISTS approved_by uuid;

ALTER TABLE public.disciplinary_sanctions
  DROP CONSTRAINT IF EXISTS disciplinary_sanctions_approver_separate_check;
ALTER TABLE public.disciplinary_sanctions
  ADD CONSTRAINT disciplinary_sanctions_approver_separate_check
  CHECK (approved_by IS NULL OR imposed_by IS NULL OR approved_by <> imposed_by);

COMMIT;
