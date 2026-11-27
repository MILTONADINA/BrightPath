-- FR-011 / US-87.5 (BP-BLUEPRINT-0567-001): invigilator assignments follow a
-- versioned lifecycle (offered, assigned, confirmed, declined, replaced,
-- cancelled, corrected). Each state change appends an attributable transition
-- that retains actor, reason, operation, the base version it was made against,
-- and the authoritative local time, timezone and canonical instant. Replacement
-- needs a configured acknowledgment policy (no default; absent refuses). Legacy
-- assignment rows predate the lifecycle and are recorded as assigned.

ALTER TABLE public.university_exam_invigilators
  ADD COLUMN IF NOT EXISTS lifecycle_status text NOT NULL DEFAULT 'assigned',
  ADD COLUMN IF NOT EXISTS lifecycle_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS replaces_invigilator_id uuid;

ALTER TABLE public.university_exam_invigilators
  DROP CONSTRAINT IF EXISTS university_exam_invigilators_lifecycle_check;
ALTER TABLE public.university_exam_invigilators
  ADD CONSTRAINT university_exam_invigilators_lifecycle_check
  CHECK (lifecycle_status IN ('offered', 'assigned', 'confirmed', 'declined', 'replaced', 'cancelled'));

ALTER TABLE public.university_exam_invigilators
  DROP CONSTRAINT IF EXISTS university_exam_invigilators_version_check;
ALTER TABLE public.university_exam_invigilators
  ADD CONSTRAINT university_exam_invigilators_version_check
  CHECK (lifecycle_version >= 1);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilators_id_tenant_key
  ON public.university_exam_invigilators (id, tenant_id);

ALTER TABLE public.university_exam_invigilators
  DROP CONSTRAINT IF EXISTS university_exam_invigilators_replaces_fk;
ALTER TABLE public.university_exam_invigilators
  ADD CONSTRAINT university_exam_invigilators_replaces_fk
  FOREIGN KEY (replaces_invigilator_id, tenant_id)
  REFERENCES public.university_exam_invigilators (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.university_exam_invigilator_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  policy_version integer NOT NULL,
  acknowledgment_required boolean NOT NULL,
  reason text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_invigilator_policies_version_check CHECK (policy_version >= 1),
  CONSTRAINT university_exam_invigilator_policies_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_policies_version_key
  ON public.university_exam_invigilator_policies (tenant_id, policy_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_policies_intent_key
  ON public.university_exam_invigilator_policies (tenant_id, intent_id);

ALTER TABLE public.university_exam_invigilator_policies ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.university_exam_invigilator_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  invigilator_id uuid NOT NULL,
  operation text NOT NULL,
  from_status text NOT NULL,
  to_status text NOT NULL,
  base_version integer NOT NULL,
  resulting_version integer NOT NULL,
  reason text NOT NULL,
  actor_user_id text NOT NULL,
  intent_id uuid NOT NULL,
  local_time timestamp NOT NULL,
  clock_timezone varchar(100) NOT NULL,
  transitioned_instant timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_invigilator_transitions_invigilator_fk
    FOREIGN KEY (invigilator_id, tenant_id)
    REFERENCES public.university_exam_invigilators (id, tenant_id),
  CONSTRAINT university_exam_invigilator_transitions_operation_check
    CHECK (operation IN ('transition', 'replace', 'correct')),
  CONSTRAINT university_exam_invigilator_transitions_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500),
  CONSTRAINT university_exam_invigilator_transitions_version_check
    CHECK (resulting_version = base_version + 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_transitions_version_key
  ON public.university_exam_invigilator_transitions (tenant_id, invigilator_id, resulting_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_transitions_intent_key
  ON public.university_exam_invigilator_transitions (tenant_id, intent_id);

ALTER TABLE public.university_exam_invigilator_transitions ENABLE ROW LEVEL SECURITY;
