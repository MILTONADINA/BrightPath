-- Feature 70 BPB-LMS-QUIZ-JOURNEY (FR-001 BP-BLUEPRINT-0657-001, FR-002 BP-BLUEPRINT-0658-001).
-- Journey records only: quiz, question, policy, key and answer-entry records belong to
-- BPB-LMS-QUIZ-MODEL (feature 71) and are referenced here by opaque id. Every table carries
-- tenant_id and the ADR-006 leaf organization_id with composite same-scope foreign keys.
-- RLS is enabled with a deny-direct policy: the NestJS backend is the only access path.
-- Expand-only; down path: drop these six tables (no existing table is altered).
BEGIN;

CREATE TABLE IF NOT EXISTS public.lms_quiz_publications (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  quiz_id             uuid NOT NULL,
  version_no          integer NOT NULL CHECK (version_no >= 1),
  base_version        integer NOT NULL CHECK (base_version >= 0),
  class_section_id    uuid NOT NULL,
  subject_id          uuid NOT NULL,
  question_snapshot   jsonb NOT NULL CHECK (jsonb_typeof(question_snapshot) = 'array'),
  policy_snapshot     jsonb NOT NULL CHECK (jsonb_typeof(policy_snapshot) = 'array'),
  duration_seconds    integer NOT NULL CHECK (duration_seconds > 0),
  attempt_allowance   integer NOT NULL CHECK (attempt_allowance > 0),
  cap_at_window_close boolean NOT NULL,
  window_opens_local  varchar(16) NOT NULL,
  window_closes_local varchar(16) NOT NULL,
  timezone            varchar(64) NOT NULL CHECK (btrim(timezone) <> ''),
  calendar_version_id uuid NOT NULL,
  window_opens_at     timestamptz NOT NULL,
  window_closes_at    timestamptz NOT NULL,
  cohort_size         integer NOT NULL CHECK (cohort_size > 0),
  published_by        uuid NOT NULL,
  assignment_ref      uuid NOT NULL,
  intent_id           uuid NOT NULL,
  request_digest      varchar(64) NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_quiz_publications_window_order CHECK (window_opens_at < window_closes_at),
  CONSTRAINT lms_quiz_publications_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT lms_quiz_publications_version_key UNIQUE (tenant_id, quiz_id, version_no),
  CONSTRAINT lms_quiz_publications_base_key UNIQUE (tenant_id, quiz_id, base_version),
  CONSTRAINT lms_quiz_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_quiz_publications_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lms_quiz_publications_section
  ON public.lms_quiz_publications (tenant_id, organization_id, class_section_id, id);

-- A published version is immutable (FR-001).
CREATE OR REPLACE FUNCTION public.lms_quiz_publications_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'lms_quiz_publications rows are immutable' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS lms_quiz_publications_no_update ON public.lms_quiz_publications;
CREATE TRIGGER lms_quiz_publications_no_update
  BEFORE UPDATE ON public.lms_quiz_publications
  FOR EACH ROW EXECUTE FUNCTION public.lms_quiz_publications_immutable();

CREATE TABLE IF NOT EXISTS public.lms_quiz_cohort_members (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  publication_id  uuid NOT NULL,
  learner_id      uuid NOT NULL,
  enrolment_ref   uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_quiz_cohort_members_learner_key UNIQUE (tenant_id, publication_id, learner_id),
  CONSTRAINT lms_quiz_cohort_members_publication_fk
    FOREIGN KEY (tenant_id, organization_id, publication_id)
    REFERENCES public.lms_quiz_publications (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_quiz_cohort_members_learner_fk
    FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.lms_attempt_timing (
  id                      uuid PRIMARY KEY,
  tenant_id               uuid NOT NULL,
  organization_id         uuid NOT NULL,
  publication_id          uuid NOT NULL,
  learner_id              uuid NOT NULL,
  attempt_no              integer NOT NULL CHECK (attempt_no >= 1),
  status                  varchar(20) NOT NULL
                          CHECK (status IN ('in_progress', 'submitted', 'auto_submitted', 'expired', 'invalidated')),
  server_started_at       timestamptz NOT NULL,
  base_deadline_at        timestamptz NOT NULL,
  server_deadline_at      timestamptz NOT NULL,
  extension_seconds_total integer NOT NULL DEFAULT 0 CHECK (extension_seconds_total >= 0),
  last_sequence           integer NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
  monotonic_samples       jsonb NOT NULL DEFAULT '[]'::jsonb
                          CHECK (jsonb_typeof(monotonic_samples) = 'array' AND jsonb_array_length(monotonic_samples) <= 32),
  final_at                timestamptz,
  final_source            varchar(20) CHECK (final_source IS NULL OR final_source IN ('learner', 'deadline', 'staff')),
  submit_intent_id        uuid,
  client_reported_at      varchar(40),
  receipt_id              uuid UNIQUE,
  row_version             integer NOT NULL DEFAULT 1 CHECK (row_version >= 1),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_timing_deadline_order CHECK (server_deadline_at >= base_deadline_at),
  CONSTRAINT lms_attempt_timing_final_shape CHECK (
    (status = 'in_progress' AND final_at IS NULL AND receipt_id IS NULL)
    OR (status <> 'in_progress' AND final_at IS NOT NULL)
  ),
  CONSTRAINT lms_attempt_timing_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT lms_attempt_timing_attempt_no_key UNIQUE (tenant_id, publication_id, learner_id, attempt_no),
  CONSTRAINT lms_attempt_timing_publication_fk
    FOREIGN KEY (tenant_id, organization_id, publication_id)
    REFERENCES public.lms_quiz_publications (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_attempt_timing_learner_fk
    FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE CASCADE
);

-- The server holds one active attempt per learner and publication (Edge Cases: two tabs).
CREATE UNIQUE INDEX IF NOT EXISTS lms_attempt_timing_one_active
  ON public.lms_attempt_timing (tenant_id, publication_id, learner_id)
  WHERE status = 'in_progress';

CREATE INDEX IF NOT EXISTS idx_lms_attempt_timing_publication
  ON public.lms_attempt_timing (tenant_id, organization_id, publication_id, id);

CREATE TABLE IF NOT EXISTS public.lms_attempt_authorizations (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  organization_id          uuid NOT NULL,
  attempt_id               uuid NOT NULL UNIQUE,
  publication_id           uuid NOT NULL,
  learner_id               uuid NOT NULL,
  attempt_no               integer NOT NULL CHECK (attempt_no >= 1),
  relationship_ref         uuid NOT NULL,
  accommodation_version_id uuid,
  allowance_remaining      integer NOT NULL CHECK (allowance_remaining >= 0),
  decided_at               timestamptz NOT NULL,
  intent_id                uuid NOT NULL,
  request_digest           varchar(64) NOT NULL,
  CONSTRAINT lms_attempt_authorizations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_attempt_authorizations_attempt_no_key UNIQUE (tenant_id, publication_id, learner_id, attempt_no),
  CONSTRAINT lms_attempt_authorizations_publication_fk
    FOREIGN KEY (tenant_id, organization_id, publication_id)
    REFERENCES public.lms_quiz_publications (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT lms_attempt_authorizations_learner_fk
    FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.lms_attempt_extensions (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                uuid NOT NULL,
  organization_id          uuid NOT NULL,
  attempt_id               uuid NOT NULL,
  extra_seconds            integer NOT NULL CHECK (extra_seconds BETWEEN 1 AND 86400),
  reason                   varchar(500) NOT NULL CHECK (char_length(btrim(reason)) >= 3),
  accommodation_version_id uuid,
  granted_by               uuid NOT NULL,
  intent_id                uuid NOT NULL,
  request_digest           varchar(64) NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_extensions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_attempt_extensions_attempt_fk
    FOREIGN KEY (tenant_id, organization_id, attempt_id)
    REFERENCES public.lms_attempt_timing (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lms_attempt_extensions_attempt
  ON public.lms_attempt_extensions (tenant_id, organization_id, attempt_id);

CREATE TABLE IF NOT EXISTS public.lms_attempt_reconciliations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  attempt_id      uuid NOT NULL,
  case_kind       varchar(20) NOT NULL CHECK (case_kind IN ('expiry', 'duplicate', 'reconnect', 'indeterminate')),
  outcome         varchar(20) NOT NULL CHECK (outcome IN ('finalized', 'unchanged')),
  final_status    varchar(20) NOT NULL
                  CHECK (final_status IN ('submitted', 'auto_submitted', 'expired', 'invalidated')),
  actor_id        uuid,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_reconciliations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_attempt_reconciliations_attempt_fk
    FOREIGN KEY (tenant_id, organization_id, attempt_id)
    REFERENCES public.lms_attempt_timing (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lms_attempt_reconciliations_attempt
  ON public.lms_attempt_reconciliations (tenant_id, organization_id, attempt_id);

ALTER TABLE public.lms_quiz_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quiz_cohort_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_timing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_extensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_reconciliations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_quiz_publications_deny_direct ON public.lms_quiz_publications;
CREATE POLICY lms_quiz_publications_deny_direct ON public.lms_quiz_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_quiz_cohort_members_deny_direct ON public.lms_quiz_cohort_members;
CREATE POLICY lms_quiz_cohort_members_deny_direct ON public.lms_quiz_cohort_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_attempt_timing_deny_direct ON public.lms_attempt_timing;
CREATE POLICY lms_attempt_timing_deny_direct ON public.lms_attempt_timing
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_attempt_authorizations_deny_direct ON public.lms_attempt_authorizations;
CREATE POLICY lms_attempt_authorizations_deny_direct ON public.lms_attempt_authorizations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_attempt_extensions_deny_direct ON public.lms_attempt_extensions;
CREATE POLICY lms_attempt_extensions_deny_direct ON public.lms_attempt_extensions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS lms_attempt_reconciliations_deny_direct ON public.lms_attempt_reconciliations;
CREATE POLICY lms_attempt_reconciliations_deny_direct ON public.lms_attempt_reconciliations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
