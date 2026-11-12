-- BPB-LMS-QUIZ-MODEL (features/feature-71-lms-quiz-model.md): anchored quizzes, versioned
-- policies, typed questions, protected answer-key partition, version-bound order and
-- server-allocated attempts. Every table is tenant + leaf-school scoped, has RLS on with a
-- deny-direct policy (the NestJS service_role path is the only reader/writer), and the
-- immutable/append-only tables refuse UPDATE and DELETE (row triggers) and TRUNCATE
-- (statement triggers).
-- The legacy online_quizzes / quiz_questions / quiz_attempts tables are left untouched
-- (retained read-only per the spec until a recorded zero-read period).
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_lms_quiz_append_only_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'lms quiz record % is append-only', TG_TABLE_NAME USING ERRCODE = '55000';
END;
$$;

CREATE TABLE IF NOT EXISTS public.lms_quizzes (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id                 uuid,
  class_id                    uuid,
  subject_id                  uuid,
  assessment_category_version text NOT NULL CHECK (btrim(assessment_category_version) <> ''),
  title                       varchar(255) NOT NULL CHECK (btrim(title) <> ''),
  status                      text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  row_version                 integer NOT NULL DEFAULT 1,
  creator_principal_id        uuid NOT NULL,
  creator_assignment_version  integer NOT NULL CHECK (creator_assignment_version >= 1),
  intent_id                   uuid NOT NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  -- Exactly one anchor: an offering, or a class-plus-subject composite.
  CONSTRAINT lms_quizzes_one_anchor CHECK (
    (offering_id IS NOT NULL AND class_id IS NULL AND subject_id IS NULL)
    OR (offering_id IS NULL AND class_id IS NOT NULL AND subject_id IS NOT NULL)
  ),
  CONSTRAINT lms_quizzes_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_quizzes_scope_id_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.lms_quiz_policy_versions (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                 uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id           uuid NOT NULL,
  quiz_id                   uuid NOT NULL,
  version_no                integer NOT NULL CHECK (version_no >= 1),
  max_score                 numeric(14,4) NOT NULL CHECK (max_score > 0),
  score_unit                text NOT NULL CHECK (btrim(score_unit) <> ''),
  score_precision           smallint NOT NULL CHECK (score_precision BETWEEN 0 AND 4),
  scoring_policy_ref        text NOT NULL CHECK (btrim(scoring_policy_ref) <> ''),
  publication_policy_ref    text NOT NULL CHECK (btrim(publication_policy_ref) <> ''),
  timing_policy_ref         text NOT NULL CHECK (btrim(timing_policy_ref) <> ''),
  accommodation_policy_ref  text NOT NULL CHECK (btrim(accommodation_policy_ref) <> ''),
  attempts_allowed          integer NOT NULL CHECK (attempts_allowed BETWEEN 1 AND 100),
  attempt_policy_ref        text NOT NULL CHECK (btrim(attempt_policy_ref) <> ''),
  delivery_policy_ref       text NOT NULL CHECK (btrim(delivery_policy_ref) <> ''),
  integrity_policy_ref      text NOT NULL CHECK (btrim(integrity_policy_ref) <> ''),
  -- Proctoring exists only when a separately reviewed policy is referenced.
  proctoring_review_ref     text CHECK (proctoring_review_ref IS NULL OR btrim(proctoring_review_ref) <> ''),
  explanation_policy        text NOT NULL CHECK (explanation_policy IN ('NEVER', 'AFTER_WINDOW_CLOSE', 'AFTER_RESULT_RELEASE')),
  duration_seconds          integer NOT NULL CHECK (duration_seconds BETWEEN 1 AND 86400),
  opens_at                  timestamptz NOT NULL,
  closes_at                 timestamptz NOT NULL,
  opens_inclusive           boolean NOT NULL,
  closes_inclusive          boolean NOT NULL,
  local_timezone            text NOT NULL CHECK (btrim(local_timezone) <> ''),
  calendar_version          text NOT NULL CHECK (btrim(calendar_version) <> ''),
  bound_by                  uuid NOT NULL,
  intent_id                 uuid NOT NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_quiz_policy_versions_window CHECK (closes_at > opens_at),
  CONSTRAINT lms_quiz_policy_versions_quiz_fk FOREIGN KEY (tenant_id, organization_id, quiz_id)
    REFERENCES public.lms_quizzes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_quiz_policy_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_quiz_policy_versions_version_key UNIQUE (quiz_id, version_no),
  CONSTRAINT lms_quiz_policy_versions_scope_id_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.lms_questions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  quiz_id         uuid NOT NULL,
  question_type   text NOT NULL CHECK (question_type IN
    ('MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER', 'ESSAY', 'MATCHING', 'FILL_IN_THE_BLANK')),
  version_no      integer NOT NULL DEFAULT 1 CHECK (version_no >= 1),
  position        integer NOT NULL CHECK (position >= 1),
  prompt          text NOT NULL CHECK (btrim(prompt) <> ''),
  points          numeric(14,4) NOT NULL CHECK (points >= 0),
  -- The key/rubric NEVER lives here: see lms_question_keys.
  payload         jsonb NOT NULL,
  accessibility   jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_questions_quiz_fk FOREIGN KEY (tenant_id, organization_id, quiz_id)
    REFERENCES public.lms_quizzes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_questions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_questions_scope_id_key UNIQUE (tenant_id, organization_id, id)
);

-- Protected key / rubric partition: its own table and RLS, no FK from any learner table.
CREATE TABLE IF NOT EXISTS public.lms_question_keys (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  quiz_id         uuid NOT NULL,
  question_id     uuid NOT NULL,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  key_payload     jsonb NOT NULL,
  rubric_ref      text CHECK (rubric_ref IS NULL OR btrim(rubric_ref) <> ''),
  written_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_question_keys_question_fk FOREIGN KEY (tenant_id, organization_id, question_id)
    REFERENCES public.lms_questions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_question_keys_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_question_keys_version_key UNIQUE (question_id, version_no)
);

CREATE TABLE IF NOT EXISTS public.lms_question_explanations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  quiz_id         uuid NOT NULL,
  question_id     uuid NOT NULL,
  explanation     text NOT NULL CHECK (btrim(explanation) <> ''),
  written_by      uuid NOT NULL,
  intent_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_question_explanations_question_fk FOREIGN KEY (tenant_id, organization_id, question_id)
    REFERENCES public.lms_questions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_question_explanations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_question_explanations_question_key UNIQUE (question_id)
);

CREATE TABLE IF NOT EXISTS public.lms_quiz_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  quiz_id           uuid NOT NULL,
  version_no        integer NOT NULL CHECK (version_no >= 1),
  policy_version_id uuid NOT NULL,
  question_order    jsonb NOT NULL CHECK (jsonb_typeof(question_order) = 'array'),
  published_by      uuid NOT NULL,
  intent_id         uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_quiz_versions_quiz_fk FOREIGN KEY (tenant_id, organization_id, quiz_id)
    REFERENCES public.lms_quizzes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_quiz_versions_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.lms_quiz_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_quiz_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_quiz_versions_version_key UNIQUE (quiz_id, version_no),
  CONSTRAINT lms_quiz_versions_scope_id_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.lms_quiz_attempts (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id              uuid NOT NULL,
  quiz_id                      uuid NOT NULL,
  quiz_version_id              uuid NOT NULL,
  student_id                   uuid NOT NULL,
  attempt_no                   integer NOT NULL CHECK (attempt_no >= 1),
  learner_relationship_version integer NOT NULL CHECK (learner_relationship_version >= 1),
  status                       text NOT NULL DEFAULT 'AUTHORIZED' CHECK (status IN
    ('AUTHORIZED', 'IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED', 'ABANDONED', 'CONFLICTED', 'INVALIDATED')),
  row_version                  integer NOT NULL DEFAULT 1,
  intent_id                    uuid NOT NULL,
  started_at                   timestamptz NOT NULL,
  deadline_at                  timestamptz NOT NULL,
  monotonic_start_ms           bigint NOT NULL CHECK (monotonic_start_ms >= 0),
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_quiz_attempts_deadline CHECK (deadline_at > started_at),
  CONSTRAINT lms_quiz_attempts_version_fk FOREIGN KEY (tenant_id, organization_id, quiz_version_id)
    REFERENCES public.lms_quiz_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_quiz_attempts_student_fk FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_quiz_attempts_intent_key UNIQUE (tenant_id, intent_id),
  -- The allocation race loses here, never in application code.
  CONSTRAINT lms_quiz_attempts_identity_key UNIQUE (tenant_id, organization_id, quiz_version_id, student_id, attempt_no),
  CONSTRAINT lms_quiz_attempts_scope_id_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.lms_attempt_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  attempt_id      uuid NOT NULL,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  from_status     text,
  to_status       text NOT NULL,
  actor_id        uuid NOT NULL,
  source          text NOT NULL CHECK (btrim(source) <> ''),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_transitions_attempt_fk FOREIGN KEY (tenant_id, organization_id, attempt_id)
    REFERENCES public.lms_quiz_attempts (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_attempt_transitions_version_key UNIQUE (attempt_id, version_no)
);

CREATE TABLE IF NOT EXISTS public.lms_answer_entries (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  attempt_id       uuid NOT NULL,
  question_id      uuid NOT NULL,
  question_version integer NOT NULL CHECK (question_version >= 1),
  response_type    text NOT NULL,
  sequence_no      integer NOT NULL CHECK (sequence_no >= 1),
  state            text NOT NULL CHECK (state IN ('SAVED', 'SUBMITTED')),
  response         jsonb NOT NULL,
  monotonic_ms     bigint NOT NULL CHECK (monotonic_ms >= 0),
  intent_id        uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_answer_entries_attempt_fk FOREIGN KEY (tenant_id, organization_id, attempt_id)
    REFERENCES public.lms_quiz_attempts (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_answer_entries_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_answer_entries_sequence_key UNIQUE (attempt_id, question_id, sequence_no)
);

CREATE TABLE IF NOT EXISTS public.lms_attempt_receipts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  attempt_id       uuid NOT NULL,
  final_status     text NOT NULL,
  submitted_at     timestamptz NOT NULL,
  local_value      text NOT NULL,
  local_timezone   text NOT NULL,
  calendar_version text NOT NULL,
  source           text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_receipts_attempt_fk FOREIGN KEY (tenant_id, organization_id, attempt_id)
    REFERENCES public.lms_quiz_attempts (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_attempt_receipts_attempt_key UNIQUE (attempt_id)
);

CREATE TABLE IF NOT EXISTS public.lms_quiz_audit_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  actor_id        uuid NOT NULL,
  action          text NOT NULL CHECK (btrim(action) <> ''),
  subject_type    text NOT NULL,
  subject_id      uuid NOT NULL,
  purpose         text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lms_quizzes_scope_idx ON public.lms_quizzes (tenant_id, organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS lms_questions_quiz_idx ON public.lms_questions (tenant_id, organization_id, quiz_id, position);
CREATE INDEX IF NOT EXISTS lms_quiz_attempts_learner_idx ON public.lms_quiz_attempts (tenant_id, organization_id, student_id);
CREATE INDEX IF NOT EXISTS lms_answer_entries_attempt_idx ON public.lms_answer_entries (attempt_id, question_id, sequence_no);

ALTER TABLE public.lms_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quiz_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_question_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_question_explanations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quiz_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_answer_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_attempt_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_quiz_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_quizzes_deny_direct ON public.lms_quizzes;
CREATE POLICY lms_quizzes_deny_direct ON public.lms_quizzes FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_quiz_policy_versions_deny_direct ON public.lms_quiz_policy_versions;
CREATE POLICY lms_quiz_policy_versions_deny_direct ON public.lms_quiz_policy_versions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_questions_deny_direct ON public.lms_questions;
CREATE POLICY lms_questions_deny_direct ON public.lms_questions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_question_keys_deny_direct ON public.lms_question_keys;
CREATE POLICY lms_question_keys_deny_direct ON public.lms_question_keys FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_question_explanations_deny_direct ON public.lms_question_explanations;
CREATE POLICY lms_question_explanations_deny_direct ON public.lms_question_explanations FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_quiz_versions_deny_direct ON public.lms_quiz_versions;
CREATE POLICY lms_quiz_versions_deny_direct ON public.lms_quiz_versions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_quiz_attempts_deny_direct ON public.lms_quiz_attempts;
CREATE POLICY lms_quiz_attempts_deny_direct ON public.lms_quiz_attempts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_attempt_transitions_deny_direct ON public.lms_attempt_transitions;
CREATE POLICY lms_attempt_transitions_deny_direct ON public.lms_attempt_transitions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_answer_entries_deny_direct ON public.lms_answer_entries;
CREATE POLICY lms_answer_entries_deny_direct ON public.lms_answer_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_attempt_receipts_deny_direct ON public.lms_attempt_receipts;
CREATE POLICY lms_attempt_receipts_deny_direct ON public.lms_attempt_receipts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_quiz_audit_events_deny_direct ON public.lms_quiz_audit_events;
CREATE POLICY lms_quiz_audit_events_deny_direct ON public.lms_quiz_audit_events FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Immutable / append-only tables: no UPDATE, DELETE or TRUNCATE.
DROP TRIGGER IF EXISTS lms_quiz_policy_versions_append_only ON public.lms_quiz_policy_versions;
CREATE TRIGGER lms_quiz_policy_versions_append_only BEFORE UPDATE OR DELETE ON public.lms_quiz_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_question_keys_append_only ON public.lms_question_keys;
CREATE TRIGGER lms_question_keys_append_only BEFORE UPDATE OR DELETE ON public.lms_question_keys
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_quiz_versions_append_only ON public.lms_quiz_versions;
CREATE TRIGGER lms_quiz_versions_append_only BEFORE UPDATE OR DELETE ON public.lms_quiz_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_attempt_transitions_append_only ON public.lms_attempt_transitions;
CREATE TRIGGER lms_attempt_transitions_append_only BEFORE UPDATE OR DELETE ON public.lms_attempt_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_answer_entries_append_only ON public.lms_answer_entries;
CREATE TRIGGER lms_answer_entries_append_only BEFORE UPDATE OR DELETE ON public.lms_answer_entries
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_attempt_receipts_append_only ON public.lms_attempt_receipts;
CREATE TRIGGER lms_attempt_receipts_append_only BEFORE UPDATE OR DELETE ON public.lms_attempt_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_quiz_audit_events_append_only ON public.lms_quiz_audit_events;
CREATE TRIGGER lms_quiz_audit_events_append_only BEFORE UPDATE OR DELETE ON public.lms_quiz_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();

-- Statement-level TRUNCATE refusal for the same append-only tables.
DROP TRIGGER IF EXISTS lms_quiz_policy_versions_no_truncate ON public.lms_quiz_policy_versions;
CREATE TRIGGER lms_quiz_policy_versions_no_truncate BEFORE TRUNCATE ON public.lms_quiz_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_question_keys_no_truncate ON public.lms_question_keys;
CREATE TRIGGER lms_question_keys_no_truncate BEFORE TRUNCATE ON public.lms_question_keys
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_quiz_versions_no_truncate ON public.lms_quiz_versions;
CREATE TRIGGER lms_quiz_versions_no_truncate BEFORE TRUNCATE ON public.lms_quiz_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_attempt_transitions_no_truncate ON public.lms_attempt_transitions;
CREATE TRIGGER lms_attempt_transitions_no_truncate BEFORE TRUNCATE ON public.lms_attempt_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_answer_entries_no_truncate ON public.lms_answer_entries;
CREATE TRIGGER lms_answer_entries_no_truncate BEFORE TRUNCATE ON public.lms_answer_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_attempt_receipts_no_truncate ON public.lms_attempt_receipts;
CREATE TRIGGER lms_attempt_receipts_no_truncate BEFORE TRUNCATE ON public.lms_attempt_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();
DROP TRIGGER IF EXISTS lms_quiz_audit_events_no_truncate ON public.lms_quiz_audit_events;
CREATE TRIGGER lms_quiz_audit_events_no_truncate BEFORE TRUNCATE ON public.lms_quiz_audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_quiz_append_only_guard();

COMMIT;
