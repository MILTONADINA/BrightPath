-- Feature 01 FR-025 (PROVISIONAL, CTO ruling 2026-12-31): a publication policy
-- is signed by another person than the one who saved the draft. Rows signed
-- before this migration have no recorded drafter and keep their signature.
BEGIN;

ALTER TABLE public.academic_publication_policies
  ADD COLUMN IF NOT EXISTS drafted_by uuid NULL;

ALTER TABLE public.academic_publication_policies
  DROP CONSTRAINT IF EXISTS academic_publication_policies_second_signer;
ALTER TABLE public.academic_publication_policies
  ADD CONSTRAINT academic_publication_policies_second_signer
  CHECK (signed_by IS NULL OR drafted_by IS NULL OR signed_by <> drafted_by);

COMMIT;
