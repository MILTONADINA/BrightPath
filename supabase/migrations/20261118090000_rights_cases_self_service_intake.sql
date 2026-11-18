-- SEC-F8-REV-5 / Feature 83: a learner's self-service erasure request
-- (POST /gdpr/me/data-erasure, SEC-F14) opens a rights case for the school.
-- The case must carry the subject's own stated reason so the handler can act
-- on it; rights_cases had no intake-reason column (decision_reason and
-- appeal_reason are written by the handler/appellant, not at intake).
-- intake_channel has no CHECK constraint today (the backend catalogue
-- RIGHTS_CASE_INTAKE_CHANNELS is authoritative), so none is added here.
BEGIN;

ALTER TABLE public.rights_cases
  ADD COLUMN IF NOT EXISTS intake_reason text;

ALTER TABLE public.rights_cases
  DROP CONSTRAINT IF EXISTS rights_cases_intake_reason_length;
ALTER TABLE public.rights_cases
  ADD CONSTRAINT rights_cases_intake_reason_length
  CHECK (intake_reason IS NULL OR char_length(intake_reason) <= 2000);

COMMENT ON COLUMN public.rights_cases.intake_reason IS
  'Reason the subject gave at intake (self-service), at most 2000 chars; NULL when none.';

COMMIT;
