-- File name: supabase/migrations/20261112082527_02_admission_decision_score_and_notice_delivery.sql
-- FR-004 (BP-ADMISSION-DECIDE-001) and FR-021 (BP-CAND-0200), features/feature-04-admissions.md.
--
-- 1. admission_decisions.score_evidence: a transparent score shown to the decider,
--    stored labelled EVIDENCE_ONLY. It is never read to derive the outcome (the
--    service refuses a decision whose reasons all rest on a score). It is part of
--    the immutable decision record, so the immutability trigger now covers it.
-- 2. admission_notice_delivery_attempts: one append-only row per channel per relay
--    attempt of an admission_outbox notice fact, recording the truthful outcome
--    (DELIVERED / FAILED / INDETERMINATE) and a closed failure code. Identifiers
--    and codes only: no applicant identity, contact data, notice text or evidence
--    content (FR-020). A failed delivery never changes the decision.

ALTER TABLE public.admission_decisions
  ADD COLUMN IF NOT EXISTS score_evidence jsonb NULL;

ALTER TABLE public.admission_decisions
  DROP CONSTRAINT IF EXISTS admission_decisions_score_evidence_label_check;

ALTER TABLE public.admission_decisions
  ADD CONSTRAINT admission_decisions_score_evidence_label_check
  CHECK (
    score_evidence IS NULL
    OR (
      jsonb_typeof(score_evidence) = 'object'
      AND score_evidence ->> 'label' = 'EVIDENCE_ONLY'
    )
  );

CREATE OR REPLACE FUNCTION public.admission_decisions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'admission decisions are immutable and cannot be deleted';
  END IF;
  IF (NEW.id, NEW.tenant_id, NEW.organization_id, NEW.application_id, NEW.decided_by,
      NEW.outcome, NEW.reasons, NEW.base_versions, NEW.decision_version,
      NEW.intent_id, NEW.created_at, NEW.score_evidence)
     IS DISTINCT FROM
     (OLD.id, OLD.tenant_id, OLD.organization_id, OLD.application_id, OLD.decided_by,
      OLD.outcome, OLD.reasons, OLD.base_versions, OLD.decision_version,
      OLD.intent_id, OLD.created_at, OLD.score_evidence) THEN
    RAISE EXCEPTION 'admission decisions are immutable; only notice_state may change';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.admission_notice_delivery_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  outbox_id uuid NOT NULL REFERENCES public.admission_outbox(id) ON DELETE RESTRICT,
  attempt_no integer NOT NULL CHECK (attempt_no >= 1),
  channel varchar(30) NOT NULL CHECK (length(channel) > 0),
  outcome varchar(20) NOT NULL
    CHECK (outcome IN ('DELIVERED', 'FAILED', 'INDETERMINATE')),
  failure_code varchar(60),
  attempted_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((outcome = 'DELIVERED') = (failure_code IS NULL)),
  UNIQUE (tenant_id, outbox_id, channel, attempt_no)
);

CREATE INDEX IF NOT EXISTS idx_admission_notice_delivery_attempts_outbox
  ON public.admission_notice_delivery_attempts (tenant_id, organization_id, outbox_id);

CREATE OR REPLACE FUNCTION public.admission_notice_delivery_attempts_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admission notice delivery attempts are append-only';
END;
$$;

DROP TRIGGER IF EXISTS admission_notice_delivery_attempts_append_only
  ON public.admission_notice_delivery_attempts;
CREATE TRIGGER admission_notice_delivery_attempts_append_only
  BEFORE UPDATE OR DELETE ON public.admission_notice_delivery_attempts
  FOR EACH ROW EXECUTE FUNCTION public.admission_notice_delivery_attempts_guard();

-- RLS: static per-table statements; no direct client access (writes go through
-- NestJS only, CLAUDE.md rule 3).
ALTER TABLE public.admission_notice_delivery_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY admission_notice_delivery_attempts_deny_direct
  ON public.admission_notice_delivery_attempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.admission_notice_delivery_attempts FROM anon, authenticated;
