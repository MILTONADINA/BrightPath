-- BP-BLUEPRINT-0669-001 / 0670-001 / 0671-001 (feature 63: LMS analytics and recognition).
-- Schema for the governed projections the spec requires:
--   * participation indicator definitions, values and contests (FR-001, FR-003),
--   * support cues with a human review state (FR-005),
--   * recognition definitions, awards and audience history (FR-008..FR-010).
-- Every table is tenant-scoped with the ADR-006 school leaf (organization_id),
-- uses composite same-tenant foreign keys and has RLS on with no direct client
-- access. The NestJS backend (service_role) is the only reader and writer and
-- predicates every query on tenant and school. Awards and audience history are
-- append-only. No indicator column is named quality, rank or score (FR-001).
BEGIN;

-- FR-001: a named, versioned indicator definition. Immutable once approved.
CREATE TABLE IF NOT EXISTS public.participation_indicator_definitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code            text NOT NULL CHECK (btrim(code) <> ''),
  version_no      integer NOT NULL CHECK (version_no >= 1),
  inputs          jsonb NOT NULL CHECK (jsonb_typeof(inputs) = 'array'),
  window_days     integer NOT NULL CHECK (window_days BETWEEN 1 AND 366),
  formula_ref     text NOT NULL CHECK (btrim(formula_ref) <> ''),
  permitted_use   text NOT NULL CHECK (btrim(permitted_use) <> ''),
  approved_by     uuid,
  effective_from  timestamptz NOT NULL,
  effective_to    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participation_indicator_definitions_scope_key
    UNIQUE (tenant_id, organization_id, code, version_no),
  CONSTRAINT participation_indicator_definitions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT participation_indicator_definitions_window
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);

-- FR-001 / SC-003: every value carries its definition and a completeness block.
CREATE TABLE IF NOT EXISTS public.participation_indicator_values (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  definition_id   uuid NOT NULL,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  window_start    timestamptz NOT NULL,
  window_end      timestamptz NOT NULL,
  value           numeric NOT NULL CHECK (value >= 0),
  completeness    jsonb NOT NULL CHECK (jsonb_typeof(completeness) = 'object'),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participation_indicator_values_window
    CHECK (window_end > window_start),
  CONSTRAINT participation_indicator_values_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT participation_indicator_values_definition_fk
    FOREIGN KEY (definition_id, tenant_id)
    REFERENCES public.participation_indicator_definitions (id, tenant_id)
);

-- FR-003: a contest against an indicator value, reviewed by a human.
CREATE TABLE IF NOT EXISTS public.participation_contests (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  value_id        uuid NOT NULL,
  raised_by       uuid NOT NULL,
  reason          text NOT NULL CHECK (btrim(reason) <> ''),
  state           text NOT NULL DEFAULT 'OPEN'
    CHECK (state IN ('OPEN', 'REVIEWED')),
  reviewed_by     uuid,
  outcome         text CHECK (outcome IS NULL OR outcome IN ('UPHELD', 'REJECTED', 'NEEDS_INFO')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participation_contests_review_complete CHECK (
    state = 'OPEN' OR (reviewed_by IS NOT NULL AND outcome IS NOT NULL)
  ),
  CONSTRAINT participation_contests_value_fk
    FOREIGN KEY (value_id, tenant_id)
    REFERENCES public.participation_indicator_values (id, tenant_id)
);

-- FR-005: a support cue. Starts SUGGESTED; only a human review moves it.
CREATE TABLE IF NOT EXISTS public.support_cues (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  reason_codes    text[] NOT NULL CHECK (cardinality(reason_codes) >= 1),
  sources         jsonb NOT NULL CHECK (jsonb_typeof(sources) = 'array'),
  missing_sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(missing_sources) = 'array'),
  limits          text NOT NULL CHECK (btrim(limits) <> ''),
  state           text NOT NULL DEFAULT 'SUGGESTED'
    CHECK (state IN ('SUGGESTED', 'UNDER_REVIEW', 'CONFIRMED_BY_HUMAN', 'DISMISSED')),
  reviewed_by     uuid,
  reviewed_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT support_cues_confirm_requires_reviewer CHECK (
    state <> 'CONFIRMED_BY_HUMAN' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  CONSTRAINT support_cues_id_tenant_key UNIQUE (id, tenant_id)
);

-- FR-008 / FR-009: an approved, accessible recognition rule. Ranking criteria
-- are refused by the database as well as by the policy helper.
CREATE TABLE IF NOT EXISTS public.recognition_definitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code            text NOT NULL CHECK (btrim(code) <> ''),
  version_no      integer NOT NULL CHECK (version_no >= 1),
  criteria        jsonb NOT NULL CHECK (jsonb_typeof(criteria) = 'object'),
  criteria_kind   text NOT NULL CHECK (
    btrim(criteria_kind) <> ''
    AND criteria_kind NOT IN ('leaderboard', 'rank', 'ordinal', 'streak', 'points_rank')
  ),
  audience        text NOT NULL CHECK (audience IN ('learner_and_authorised_staff')),
  alt_text        text NOT NULL CHECK (btrim(alt_text) <> ''),
  correction_rule text NOT NULL CHECK (btrim(correction_rule) <> ''),
  consent_ref     text NOT NULL CHECK (btrim(consent_ref) <> ''),
  created_by      uuid NOT NULL,
  approved_by     uuid,
  approved_at     timestamptz,
  effective_from  timestamptz NOT NULL,
  effective_to    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- Separation of duties at the row level: the creator never approves their own rule.
  CONSTRAINT recognition_definitions_separation CHECK (
    approved_by IS NULL OR approved_by <> created_by
  ),
  CONSTRAINT recognition_definitions_approval_complete CHECK (
    (approved_by IS NULL) = (approved_at IS NULL)
  ),
  CONSTRAINT recognition_definitions_window
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT recognition_definitions_scope_key
    UNIQUE (tenant_id, organization_id, code, version_no),
  CONSTRAINT recognition_definitions_id_tenant_key UNIQUE (id, tenant_id)
);

-- FR-009 / FR-010: an award version. Append-only; a correction inserts a new row.
CREATE TABLE IF NOT EXISTS public.recognition_awards (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  definition_id   uuid NOT NULL,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  supersedes_id   uuid,
  intent_id       uuid NOT NULL,
  state           text NOT NULL CHECK (state IN ('PUBLISHED', 'CORRECTED')),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  -- Retries of one intent return the same award (idempotent).
  CONSTRAINT recognition_awards_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT recognition_awards_version_key UNIQUE (tenant_id, student_id, definition_id, version_no),
  CONSTRAINT recognition_awards_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT recognition_awards_definition_fk
    FOREIGN KEY (definition_id, tenant_id)
    REFERENCES public.recognition_definitions (id, tenant_id),
  CONSTRAINT recognition_awards_supersedes_fk
    FOREIGN KEY (supersedes_id, tenant_id)
    REFERENCES public.recognition_awards (id, tenant_id),
  CONSTRAINT recognition_awards_supersedes_consistent CHECK (
    (version_no = 1 AND supersedes_id IS NULL)
    OR (version_no > 1 AND supersedes_id IS NOT NULL AND state = 'CORRECTED')
  )
);

-- FR-010: every audience that was permitted to see a version. Append-only.
CREATE TABLE IF NOT EXISTS public.recognition_audience_history (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  award_id        uuid NOT NULL,
  audience        text NOT NULL CHECK (btrim(audience) <> ''),
  permitted_from  timestamptz NOT NULL,
  recorded_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recognition_audience_history_award_fk
    FOREIGN KEY (award_id, tenant_id)
    REFERENCES public.recognition_awards (id, tenant_id)
);

-- Append-only guard shared by awards and audience history (FR-010).
CREATE OR REPLACE FUNCTION public.recognition_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'recognition history is append-only (%)', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS recognition_awards_append_only ON public.recognition_awards;
CREATE TRIGGER recognition_awards_append_only
  BEFORE UPDATE OR DELETE ON public.recognition_awards
  FOR EACH ROW EXECUTE FUNCTION public.recognition_append_only_guard();

DROP TRIGGER IF EXISTS recognition_audience_history_append_only ON public.recognition_audience_history;
CREATE TRIGGER recognition_audience_history_append_only
  BEFORE UPDATE OR DELETE ON public.recognition_audience_history
  FOR EACH ROW EXECUTE FUNCTION public.recognition_append_only_guard();

CREATE INDEX IF NOT EXISTS idx_participation_values_scope
  ON public.participation_indicator_values (tenant_id, organization_id, student_id, window_end DESC);
CREATE INDEX IF NOT EXISTS idx_support_cues_review_queue
  ON public.support_cues (tenant_id, organization_id, state, created_at, id);
CREATE INDEX IF NOT EXISTS idx_recognition_awards_student
  ON public.recognition_awards (tenant_id, student_id, definition_id, version_no DESC);
CREATE INDEX IF NOT EXISTS idx_recognition_audience_award
  ON public.recognition_audience_history (tenant_id, award_id, permitted_from);

-- RLS on every new table; anon and authenticated get no direct access.
ALTER TABLE public.participation_indicator_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participation_indicator_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participation_contests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_cues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recognition_audience_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS participation_indicator_definitions_deny_direct ON public.participation_indicator_definitions;
CREATE POLICY participation_indicator_definitions_deny_direct ON public.participation_indicator_definitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS participation_indicator_values_deny_direct ON public.participation_indicator_values;
CREATE POLICY participation_indicator_values_deny_direct ON public.participation_indicator_values
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS participation_contests_deny_direct ON public.participation_contests;
CREATE POLICY participation_contests_deny_direct ON public.participation_contests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS support_cues_deny_direct ON public.support_cues;
CREATE POLICY support_cues_deny_direct ON public.support_cues
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS recognition_definitions_deny_direct ON public.recognition_definitions;
CREATE POLICY recognition_definitions_deny_direct ON public.recognition_definitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS recognition_awards_deny_direct ON public.recognition_awards;
CREATE POLICY recognition_awards_deny_direct ON public.recognition_awards
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS recognition_audience_history_deny_direct ON public.recognition_audience_history;
CREATE POLICY recognition_audience_history_deny_direct ON public.recognition_audience_history
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
