-- Persist the assignment type and academic term already required by the API.
-- Existing rows remain NULL because their discarded historical values cannot
-- be reconstructed honestly; every new DTO-backed write supplies both fields.
ALTER TABLE public.lms_assignments
  ADD COLUMN IF NOT EXISTS assignment_type varchar(100),
  ADD COLUMN IF NOT EXISTS term_id uuid;

ALTER TABLE public.lms_assignments
  DROP CONSTRAINT IF EXISTS lms_assignments_term_id_fkey;

ALTER TABLE public.lms_assignments
  ADD CONSTRAINT lms_assignments_term_id_fkey
  FOREIGN KEY (term_id) REFERENCES public.terms(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_lms_assignments_term_id
  ON public.lms_assignments (term_id);
