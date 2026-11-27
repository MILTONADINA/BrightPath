-- FR-006 (feature 60, conduct and due process; BP-BLUEPRINT-0739-001).
-- Hearing receipts are the append-only evidence that a hearing is bound to its
-- local interval: accessible notice delivery, accommodation requirement and
-- provision, and the recorded participation (or recorded absence) of the
-- learner, advocate or guardian. Absence is a separate recorded fact, never an
-- inferred waiver. Replays are keyed by (tenant_id, intent_id) so one receipt
-- yields one fact. Rows are immutable; a correction is a later record.
BEGIN;

-- Composite target so a receipt can only reference a hearing of its own tenant.
ALTER TABLE public.disciplinary_hearings
  DROP CONSTRAINT IF EXISTS disciplinary_hearings_id_tenant_key;
ALTER TABLE public.disciplinary_hearings
  ADD CONSTRAINT disciplinary_hearings_id_tenant_key UNIQUE (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.conduct_hearing_receipts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  hearing_id         uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  receipt_kind       text NOT NULL CHECK (receipt_kind IN (
                       'notice_delivered',
                       'accommodation_required',
                       'accommodation_provided',
                       'participant_present',
                       'absence_recorded')),
  party_role         text CHECK (party_role IN ('learner', 'advocate', 'guardian')),
  accessible         boolean NOT NULL DEFAULT false,
  delivered_on       date,
  recorded_by        uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_hearing_receipts_party_required CHECK (
    (receipt_kind IN ('participant_present', 'absence_recorded') AND party_role IS NOT NULL)
    OR (receipt_kind NOT IN ('participant_present', 'absence_recorded') AND party_role IS NULL)
  ),
  CONSTRAINT conduct_hearing_receipts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_hearing_receipts_hearing_tenant_fk
    FOREIGN KEY (hearing_id, tenant_id)
    REFERENCES public.disciplinary_hearings (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_hearing_receipts_hearing
  ON public.conduct_hearing_receipts (tenant_id, hearing_id, created_at);

-- Append-only: a receipt is an official due-process fact and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_hearing_receipts_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct hearing receipts are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_hearing_receipts_append_only ON public.conduct_hearing_receipts;
CREATE TRIGGER conduct_hearing_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_hearing_receipts
  FOR EACH ROW EXECUTE FUNCTION public.conduct_hearing_receipts_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and hearing.
ALTER TABLE public.conduct_hearing_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_hearing_receipts_deny_direct ON public.conduct_hearing_receipts;
CREATE POLICY conduct_hearing_receipts_deny_direct ON public.conduct_hearing_receipts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
