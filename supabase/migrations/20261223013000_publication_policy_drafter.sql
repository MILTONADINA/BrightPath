-- Feature 01, clauses PPS-1..PPS-6 (audit J004): the person who drafts a school's
-- publication policy never signs it. Adds the recorded drafter and a database
-- backstop. Additive: existing rows keep a NULL drafter and are not rewritten;
-- an unsigned one of them can no longer be signed and is drafted again.
-- Row security, the deny-direct policy and the revoked client grants on this
-- table (20261110124413_01_academic_publication) are unchanged.
-- Forward recovery: a new migration that drops the constraint
--   academic_publication_policies_two_person and then the column drafted_by.
--   Drafter ids recorded since apply are lost by the drop, so export them first
--   if they must be kept; the previous application version ignores the column.
BEGIN;

ALTER TABLE public.academic_publication_policies
  ADD COLUMN IF NOT EXISTS drafted_by uuid NULL;

ALTER TABLE public.academic_publication_policies
  DROP CONSTRAINT IF EXISTS academic_publication_policies_two_person;
ALTER TABLE public.academic_publication_policies
  ADD CONSTRAINT academic_publication_policies_two_person
  CHECK (drafted_by IS NULL OR signed_by IS NULL OR signed_by <> drafted_by);

COMMIT;
