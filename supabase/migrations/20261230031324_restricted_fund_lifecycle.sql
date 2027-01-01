-- J175 (feature 48): restricted fund catalogue lifecycle DRAFT -> ACTIVE -> CLOSED.
-- PROVISIONAL: a second person approves a draft before money can be allocated.
-- RLS and the deny-direct policy from 20261110124445 are unchanged.
-- Reverse: drop the added columns and restore the two-state check.
ALTER TABLE public.restricted_funds
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS draft_intent_id text,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS closed_by uuid,
  ADD COLUMN IF NOT EXISTS closed_at timestamptz;

ALTER TABLE public.restricted_funds ALTER COLUMN status SET DEFAULT 'DRAFT';

ALTER TABLE public.restricted_funds DROP CONSTRAINT IF EXISTS restricted_funds_status_check;
ALTER TABLE public.restricted_funds ADD CONSTRAINT restricted_funds_status_check
  CHECK (status IN ('DRAFT', 'ACTIVE', 'CLOSED'));

-- Nobody approves a fund they drafted, whichever path writes the row.
ALTER TABLE public.restricted_funds ADD CONSTRAINT restricted_funds_second_person
  CHECK (approved_by IS NULL OR approved_by <> created_by);

CREATE UNIQUE INDEX IF NOT EXISTS uq_restricted_funds_draft_intent
  ON public.restricted_funds (tenant_id, organization_id, draft_intent_id);
