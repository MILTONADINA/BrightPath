-- FR-018 / US-87.9 (BP-BLUEPRINT-0574-001): integrity controls are proportionate
-- and separate from results. A suspicion is recorded as 'suspected' and has no
-- proven-finding status in this vocabulary. Substitution attempts are recorded
-- as 'denied'. Incident evidence is held in its own restricted table. A
-- handover interruption is an attributable, append-only custody gap.

CREATE TABLE IF NOT EXISTS public.university_exam_integrity_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  timetable_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  incident_kind text NOT NULL,
  incident_status text NOT NULL,
  reason text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_integrity_incidents_timetable_fk
    FOREIGN KEY (timetable_id, tenant_id)
    REFERENCES public.university_exam_timetable (id, tenant_id),
  CONSTRAINT university_exam_integrity_incidents_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_integrity_incidents_kind_known
    CHECK (incident_kind IN ('suspicion', 'seat_substitution', 'learner_substitution', 'exam_version_substitution')),
  -- 'suspected' is the only status a suspicion can hold; 'proven' does not exist.
  CONSTRAINT university_exam_integrity_incidents_status_known
    CHECK (incident_status IN ('suspected', 'denied')),
  CONSTRAINT university_exam_integrity_incidents_status_matches_kind
    CHECK ((incident_kind = 'suspicion' AND incident_status = 'suspected')
      OR (incident_kind <> 'suspicion' AND incident_status = 'denied')),
  CONSTRAINT university_exam_integrity_incidents_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_integrity_incidents_intent_key
  ON public.university_exam_integrity_incidents (tenant_id, intent_id);

ALTER TABLE public.university_exam_integrity_incidents ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_integrity_incidents_id_tenant_key
  ON public.university_exam_integrity_incidents (id, tenant_id);

-- Minimum-necessary evidence, partitioned from ordinary incident reads.
CREATE TABLE IF NOT EXISTS public.university_exam_integrity_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  incident_id uuid NOT NULL,
  evidence_ref text NOT NULL,
  custodian text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_integrity_evidence_incident_fk
    FOREIGN KEY (incident_id, tenant_id)
    REFERENCES public.university_exam_integrity_incidents (id, tenant_id),
  CONSTRAINT university_exam_integrity_evidence_ref_bounded
    CHECK (char_length(evidence_ref) BETWEEN 1 AND 200)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_integrity_evidence_incident_key
  ON public.university_exam_integrity_evidence (tenant_id, incident_id);

ALTER TABLE public.university_exam_integrity_evidence ENABLE ROW LEVEL SECURITY;

-- Interrupted paper or digital handover: attributable, append-only gap.
CREATE TABLE IF NOT EXISTS public.university_exam_custody_gaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  timetable_id uuid NOT NULL,
  handover_kind text NOT NULL,
  gap_from_actor text NOT NULL,
  gap_to_actor text NOT NULL,
  gap_reason text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_custody_gaps_timetable_fk
    FOREIGN KEY (timetable_id, tenant_id)
    REFERENCES public.university_exam_timetable (id, tenant_id),
  CONSTRAINT university_exam_custody_gaps_kind_known
    CHECK (handover_kind IN ('paper', 'digital')),
  CONSTRAINT university_exam_custody_gaps_actors_bounded
    CHECK (char_length(gap_from_actor) BETWEEN 1 AND 120 AND char_length(gap_to_actor) BETWEEN 1 AND 120),
  CONSTRAINT university_exam_custody_gaps_reason_bounded
    CHECK (char_length(gap_reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_custody_gaps_intent_key
  ON public.university_exam_custody_gaps (tenant_id, intent_id);

ALTER TABLE public.university_exam_custody_gaps ENABLE ROW LEVEL SECURITY;
