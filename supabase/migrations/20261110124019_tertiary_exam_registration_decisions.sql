-- FR-004 / US-87.3 (BP-BLUEPRINT-0561-001): exam registration decisions are a
-- separate authority. Every registration starts non-approved ('pending'); a
-- transition is recorded as an append-only decision row with its reason, the
-- actor and an idempotency intent, in the same transaction as the status move.
-- Finance, accommodation, attendance and results are not columns here.
-- Legacy 'registered' rows are treated as non-approved (see the status check).

-- Composite key so decision rows can bind (registration, tenant) together.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_registrations_id_tenant_key
  ON public.university_exam_registrations (id, tenant_id);

ALTER TABLE public.university_exam_registrations
  ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE public.university_exam_registrations
  DROP CONSTRAINT IF EXISTS university_exam_registrations_status_known;
ALTER TABLE public.university_exam_registrations
  ADD CONSTRAINT university_exam_registrations_status_known
  CHECK (status IN (
    'pending', 'approved', 'denied', 'cancelled', 'expired', 'corrected', 'registered'
  ))
  NOT VALID;

CREATE TABLE IF NOT EXISTS public.university_exam_registration_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  from_status text NOT NULL,
  to_status text NOT NULL,
  reason text NOT NULL,
  actor_user_id text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_registration_decisions_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_registration_decisions_to_status_known
    CHECK (to_status IN ('approved', 'denied', 'cancelled', 'expired', 'corrected')),
  CONSTRAINT university_exam_registration_decisions_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

-- One effect per intent within a tenant; a replayed intent returns the winner.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_registration_decisions_intent_key
  ON public.university_exam_registration_decisions (tenant_id, intent_id);

CREATE INDEX IF NOT EXISTS university_exam_registration_decisions_registration_idx
  ON public.university_exam_registration_decisions (tenant_id, registration_id);

ALTER TABLE public.university_exam_registration_decisions ENABLE ROW LEVEL SECURITY;
