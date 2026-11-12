-- FR-009 / US-87.4 (BP-BLUEPRINT-0565-001): a tertiary exam venue is
-- schedulable only while current accessibility, safety-inspection, power and
-- equipment evidence covers the session interval. Evidence is append-only;
-- withdrawal is recorded, never deleted. A positive capacity alone is not
-- evidence.

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_venues_id_tenant_key
  ON public.university_exam_venues (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.university_exam_venue_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  exam_venue_id uuid NOT NULL,
  evidence_kind text NOT NULL,
  evidence_ref text NOT NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL,
  withdrawn_at timestamptz,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_venue_evidence_venue_fk
    FOREIGN KEY (exam_venue_id, tenant_id)
    REFERENCES public.university_exam_venues (id, tenant_id),
  CONSTRAINT university_exam_venue_evidence_kind_known
    CHECK (evidence_kind IN ('accessibility', 'safety_inspection', 'power', 'equipment')),
  CONSTRAINT university_exam_venue_evidence_ref_bounded
    CHECK (char_length(evidence_ref) BETWEEN 1 AND 200),
  CONSTRAINT university_exam_venue_evidence_window_ordered
    CHECK (valid_from < valid_until),
  CONSTRAINT university_exam_venue_evidence_withdrawal_after_start
    CHECK (withdrawn_at IS NULL OR withdrawn_at >= valid_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_venue_evidence_intent_key
  ON public.university_exam_venue_evidence (tenant_id, intent_id);

CREATE INDEX IF NOT EXISTS university_exam_venue_evidence_venue_idx
  ON public.university_exam_venue_evidence (tenant_id, exam_venue_id, evidence_kind);

ALTER TABLE public.university_exam_venue_evidence ENABLE ROW LEVEL SECURITY;
