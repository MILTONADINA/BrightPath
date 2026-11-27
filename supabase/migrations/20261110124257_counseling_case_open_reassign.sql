-- BPA-COUNSELING (features/feature-10-counseling.md API table, FR-004 and FR-007):
-- case opening and reassignment carry the same intent contract as every other
-- counseling write. A case records the intent that opened it; an assignment
-- interval records the intent that opened it (a reassignment) and its request
-- digest. Each intent is unique per tenant, and at most one assignment interval
-- is open per case, so two concurrent reassignments cannot both win.
-- Earlier tables come from 20261110145311_counseling_case_notes.sql.
BEGIN;

ALTER TABLE public.counseling_cases
  ADD COLUMN intent_id UUID,
  ADD COLUMN request_digest VARCHAR(64),
  ADD CONSTRAINT counseling_cases_intent_key UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT counseling_cases_digest_check
    CHECK (request_digest IS NULL OR request_digest ~ '^[0-9a-f]{64}$');

ALTER TABLE public.counseling_case_assignments
  ADD COLUMN intent_id UUID,
  ADD COLUMN request_digest VARCHAR(64),
  ADD CONSTRAINT counseling_case_assignments_intent_key UNIQUE (tenant_id, intent_id),
  ADD CONSTRAINT counseling_case_assignments_digest_check
    CHECK (request_digest IS NULL OR request_digest ~ '^[0-9a-f]{64}$');

-- One open interval per CASE. 20261110145311 indexes (tenant, case, professional),
-- which still lets two professionals hold one case open at once; this index closes it.
CREATE UNIQUE INDEX counseling_case_assignments_one_open_key
  ON public.counseling_case_assignments (tenant_id, case_id)
  WHERE effective_to IS NULL;

COMMIT;
