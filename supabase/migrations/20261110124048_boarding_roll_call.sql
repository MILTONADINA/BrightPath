-- BP-BOARDING-ROLL-CALL-001 (US-06.4 / FR-004): a deliberate, versioned dormitory
-- roll call. Every learner starts UNMARKED; an unmarked learner is never present
-- and never misconduct. A stale-roster submission is kept, not merged.
--
-- Expand-only, three new tenant- and school-scoped tables. RLS enabled and
-- deny-all for client roles; the backend (service_role, which bypasses RLS) is
-- the only reader and writer and predicates tenant and school explicitly.
--
-- roll_calls: one roll per dormitory and date, with a version that moves on each
--   applied submission (compare-and-set on the version).
-- roll_call_entries: the current status per learner. UNMARKED is the default and
--   the only state a new roll starts in.
-- roll_call_submissions: append-only. Every submission is kept, applied or stale,
--   so a stale roster keeps both versions with author and time (UPDATE refused).
--
-- NOT_SEEN is an observation, never an absence, truancy or conduct label
-- (features/feature-06-boarding.md, roll-call vocabulary O-06-1).

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_roll_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
  roll_date DATE NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  opened_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_roll_calls_day_key UNIQUE (tenant_id, dormitory_id, roll_date),
  CONSTRAINT boarding_roll_calls_version_check CHECK (version >= 1)
);

CREATE TABLE IF NOT EXISTS public.boarding_roll_call_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  roll_call_id UUID NOT NULL REFERENCES public.boarding_roll_calls(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL DEFAULT 'UNMARKED',
  marked_by UUID,
  marked_at TIMESTAMPTZ,
  CONSTRAINT boarding_roll_call_entries_learner_key UNIQUE (roll_call_id, student_id),
  CONSTRAINT boarding_roll_call_entries_status_check
    CHECK (status IN ('UNMARKED', 'PRESENT_OBSERVED', 'NOT_SEEN')),
  CONSTRAINT boarding_roll_call_entries_marked_check
    CHECK ((status = 'UNMARKED') = (marked_at IS NULL))
);

CREATE TABLE IF NOT EXISTS public.boarding_roll_call_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  roll_call_id UUID NOT NULL REFERENCES public.boarding_roll_calls(id) ON DELETE CASCADE,
  base_version INTEGER NOT NULL,
  resulting_version INTEGER,
  outcome VARCHAR(20) NOT NULL,
  entries JSONB NOT NULL,
  submitted_by UUID NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  effect_digest VARCHAR(64) NOT NULL,
  CONSTRAINT boarding_roll_call_submissions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_roll_call_submissions_outcome_check
    CHECK (outcome IN ('APPLIED', 'STALE')),
  CONSTRAINT boarding_roll_call_submissions_result_check
    CHECK ((outcome = 'APPLIED') = (resulting_version IS NOT NULL)),
  CONSTRAINT boarding_roll_call_submissions_digest_check
    CHECK (effect_digest ~ '^[0-9a-f]{64}$')
);

CREATE OR REPLACE FUNCTION public.boarding_roll_call_submissions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'boarding roll-call submissions are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS boarding_roll_call_submissions_no_update
  ON public.boarding_roll_call_submissions;
CREATE TRIGGER boarding_roll_call_submissions_no_update
  BEFORE UPDATE ON public.boarding_roll_call_submissions
  FOR EACH ROW EXECUTE FUNCTION public.boarding_roll_call_submissions_append_only();

ALTER TABLE public.boarding_roll_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_roll_call_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_roll_call_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_roll_calls_deny_direct ON public.boarding_roll_calls;
CREATE POLICY boarding_roll_calls_deny_direct ON public.boarding_roll_calls
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS boarding_roll_call_entries_deny_direct ON public.boarding_roll_call_entries;
CREATE POLICY boarding_roll_call_entries_deny_direct ON public.boarding_roll_call_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS boarding_roll_call_submissions_deny_direct ON public.boarding_roll_call_submissions;
CREATE POLICY boarding_roll_call_submissions_deny_direct ON public.boarding_roll_call_submissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.boarding_roll_calls FROM anon, authenticated;
REVOKE ALL ON public.boarding_roll_call_entries FROM anon, authenticated;
REVOKE ALL ON public.boarding_roll_call_submissions FROM anon, authenticated;

COMMIT;
