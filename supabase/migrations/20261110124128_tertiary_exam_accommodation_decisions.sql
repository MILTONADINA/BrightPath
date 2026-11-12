-- FR-019 / US-87.8 (BP-BLUEPRINT-0575-001): accommodation decisions are a
-- separately authorised record, versioned per registration. Only operational
-- adjustments (extra time, accessible room, scribe) are stored here; the
-- sensitive basis is not a column of this table and is never projected.
-- A decision is append-only: a new version supersedes the prior one and the
-- prior version stays in history. Projection reads the latest version only.

CREATE TABLE IF NOT EXISTS public.university_exam_accommodation_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  decision_version integer NOT NULL,
  decision_status text NOT NULL,
  operational_adjustments text[] NOT NULL DEFAULT '{}',
  reason text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_accommodation_decisions_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_accommodation_decisions_version_positive
    CHECK (decision_version >= 1),
  CONSTRAINT university_exam_accommodation_decisions_status_known
    CHECK (decision_status IN ('approved', 'withdrawn')),
  CONSTRAINT university_exam_accommodation_decisions_adjustments_known
    CHECK (operational_adjustments <@ ARRAY['extra_time', 'accessible_room', 'scribe']::text[]),
  CONSTRAINT university_exam_accommodation_decisions_approved_has_adjustment
    CHECK (decision_status = 'withdrawn' OR cardinality(operational_adjustments) > 0),
  CONSTRAINT university_exam_accommodation_decisions_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

-- One version per registration; a racing writer cannot fork the history.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_accommodation_decisions_version_key
  ON public.university_exam_accommodation_decisions (tenant_id, registration_id, decision_version);

-- One effect per intent within a tenant; a replayed intent returns the winner.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_accommodation_decisions_intent_key
  ON public.university_exam_accommodation_decisions (tenant_id, intent_id);

ALTER TABLE public.university_exam_accommodation_decisions ENABLE ROW LEVEL SECURITY;
