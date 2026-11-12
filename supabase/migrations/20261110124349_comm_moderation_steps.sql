-- BP-COMMS-MODERATE-001, BP-COMMS-MODERATION-APPEAL-001, BP-COMMS-MODERATION-TRIAGE-001
-- (features/feature-09 FR-007, FR-008, FR-011). A moderation case is a message report
-- plus its append-only steps: TRIAGE, DECISION, APPEAL, OUTCOME. A report is not a
-- finding and stays unchanged; every finding, appeal and outcome is a separate step
-- with the capability the actor held, the conflict check time and a reason. Steps are
-- never updated or deleted, so original evidence and decisions survive an appeal.
-- The step sequence is unique per case, so two concurrent steps cannot both commit.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_moderation_steps (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  report_id           uuid NOT NULL REFERENCES public.comm_message_reports(id) ON DELETE RESTRICT,
  seq                 integer NOT NULL CHECK (seq >= 1),
  kind                text NOT NULL CHECK (kind IN ('TRIAGE', 'DECISION', 'APPEAL', 'OUTCOME')),
  outcome             text NOT NULL CHECK (char_length(outcome) BETWEEN 1 AND 32),
  actor_id            uuid NOT NULL,
  capability          text,
  conflict_checked_at timestamptz NOT NULL DEFAULT now(),
  reasons             text NOT NULL CHECK (char_length(reasons) BETWEEN 1 AND 1000),
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL CHECK (char_length(request_digest) = 64),
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_moderation_steps_seq_key UNIQUE (tenant_id, report_id, seq),
  CONSTRAINT comm_moderation_steps_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS comm_moderation_steps_case_idx
  ON public.comm_moderation_steps (tenant_id, report_id, seq);

CREATE OR REPLACE FUNCTION public.comm_moderation_steps_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'comm_moderation_steps is append-only' USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS comm_moderation_steps_no_update ON public.comm_moderation_steps;
CREATE TRIGGER comm_moderation_steps_no_update
  BEFORE UPDATE OR DELETE ON public.comm_moderation_steps
  FOR EACH ROW EXECUTE FUNCTION public.comm_moderation_steps_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_moderation_steps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_moderation_steps_deny_direct ON public.comm_moderation_steps;
CREATE POLICY comm_moderation_steps_deny_direct ON public.comm_moderation_steps
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
