-- FR-017 / US-87.10 (BP-BLUEPRINT-0573-001): tertiary results are immutable,
-- moderated versions. Marks are versioned against a pseudonymous script id
-- (the key table is restricted); a result version can publish only with a
-- moderation approval and a board approval by actors other than the grader
-- (and, when the policy requires it, other than the moderator). Corrections
-- write a new superseding version; no version row is ever updated or deleted.
-- Retake, supplementary and deferred decisions are separate rows with their own
-- reason and notice. Nothing here schedules a retake or computes a GPA.
BEGIN;

-- Grading/moderation/board policy is institution-supplied (OWNER-ONLY). There is
-- no default row: results refuse with POLICY_MISSING until a version is configured.
CREATE TABLE IF NOT EXISTS public.university_exam_grading_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  policy_version integer NOT NULL,
  moderation_required boolean NOT NULL,
  board_approval_required boolean NOT NULL,
  separation_required boolean NOT NULL,
  intent_id uuid NOT NULL,
  configured_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_grading_policies_version_positive CHECK (policy_version >= 1),
  CONSTRAINT university_exam_grading_policies_board_required
    CHECK (board_approval_required = true)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_grading_policies_version_key
  ON public.university_exam_grading_policies (tenant_id, policy_version);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_grading_policies_intent_key
  ON public.university_exam_grading_policies (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_grading_policies_id_tenant_key
  ON public.university_exam_grading_policies (id, tenant_id);

-- Pseudonymous script identity: graders see only script_pseudonym. One key per
-- registration; the mapping is personal data and is reachable only by service_role.
CREATE TABLE IF NOT EXISTS public.university_exam_script_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  script_pseudonym uuid NOT NULL,
  issued_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_script_keys_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_script_keys_registration_key
  ON public.university_exam_script_keys (tenant_id, registration_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_script_keys_pseudonym_key
  ON public.university_exam_script_keys (tenant_id, script_pseudonym);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_script_keys_id_tenant_key
  ON public.university_exam_script_keys (id, tenant_id);

-- Versioned marks. Each mark binds grader, rubric and the exact examined version.
CREATE TABLE IF NOT EXISTS public.university_exam_mark_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  mark_version integer NOT NULL,
  script_pseudonym uuid NOT NULL,
  mark numeric(5,2) NOT NULL,
  grader_user_id text NOT NULL,
  rubric_ref text NOT NULL,
  examined_version_ref text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_mark_entries_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_mark_entries_version_positive CHECK (mark_version >= 1),
  CONSTRAINT university_exam_mark_entries_range CHECK (mark >= 0 AND mark <= 100),
  CONSTRAINT university_exam_mark_entries_rubric_bounded
    CHECK (char_length(rubric_ref) BETWEEN 1 AND 200),
  CONSTRAINT university_exam_mark_entries_examined_bounded
    CHECK (char_length(examined_version_ref) BETWEEN 1 AND 200)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mark_entries_version_key
  ON public.university_exam_mark_entries (tenant_id, registration_id, mark_version);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mark_entries_intent_key
  ON public.university_exam_mark_entries (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mark_entries_id_tenant_key
  ON public.university_exam_mark_entries (id, tenant_id);

-- Moderation and board approvals for one mark version. A mark may carry at most
-- one approval of each kind; the actor and separation checks run in the service.
CREATE TABLE IF NOT EXISTS public.university_exam_result_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  mark_id uuid NOT NULL,
  approval_kind text NOT NULL,
  actor_user_id text NOT NULL,
  conflict_check text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_result_approvals_mark_fk
    FOREIGN KEY (mark_id, tenant_id)
    REFERENCES public.university_exam_mark_entries (id, tenant_id),
  CONSTRAINT university_exam_result_approvals_kind_known
    CHECK (approval_kind IN ('moderation', 'board')),
  CONSTRAINT university_exam_result_approvals_conflict_known
    CHECK (conflict_check = 'clear')
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_approvals_kind_key
  ON public.university_exam_result_approvals (tenant_id, mark_id, approval_kind);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_approvals_intent_key
  ON public.university_exam_result_approvals (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_approvals_id_tenant_key
  ON public.university_exam_result_approvals (id, tenant_id);

-- Immutable result versions. A correction supersedes exactly one prior version
-- and records the transcript and GPA source references it links to.
CREATE TABLE IF NOT EXISTS public.university_exam_result_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  result_version integer NOT NULL,
  mark_id uuid NOT NULL,
  supersedes_id uuid,
  correction_reason text,
  transcript_source_ref text,
  gpa_source_ref text,
  published_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Declared in-table so the self-referencing supersedes FK below has its key.
  CONSTRAINT university_exam_result_versions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT university_exam_result_versions_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_result_versions_mark_fk
    FOREIGN KEY (mark_id, tenant_id)
    REFERENCES public.university_exam_mark_entries (id, tenant_id),
  CONSTRAINT university_exam_result_versions_supersedes_fk
    FOREIGN KEY (supersedes_id, tenant_id)
    REFERENCES public.university_exam_result_versions (id, tenant_id),
  CONSTRAINT university_exam_result_versions_version_positive CHECK (result_version >= 1),
  CONSTRAINT university_exam_result_versions_correction_shape
    CHECK (
      (supersedes_id IS NULL AND correction_reason IS NULL)
      OR (supersedes_id IS NOT NULL AND char_length(correction_reason) BETWEEN 1 AND 500
          AND transcript_source_ref IS NOT NULL AND gpa_source_ref IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_versions_version_key
  ON public.university_exam_result_versions (tenant_id, registration_id, result_version);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_versions_intent_key
  ON public.university_exam_result_versions (tenant_id, intent_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_versions_supersedes_key
  ON public.university_exam_result_versions (tenant_id, supersedes_id)
  WHERE supersedes_id IS NOT NULL;

-- Supplementary, retake and deferred decisions. Each keeps its own reason, notice
-- reference and open appeal state; a decision is never created by publication.
CREATE TABLE IF NOT EXISTS public.university_exam_result_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  result_version_id uuid NOT NULL,
  decision_kind text NOT NULL,
  reason text NOT NULL,
  notice_ref text NOT NULL,
  appeal_status text NOT NULL DEFAULT 'open',
  actor_user_id text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_result_decisions_version_fk
    FOREIGN KEY (result_version_id, tenant_id)
    REFERENCES public.university_exam_result_versions (id, tenant_id),
  CONSTRAINT university_exam_result_decisions_kind_known
    CHECK (decision_kind IN ('supplementary', 'retake', 'deferred')),
  CONSTRAINT university_exam_result_decisions_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500),
  CONSTRAINT university_exam_result_decisions_notice_bounded
    CHECK (char_length(notice_ref) BETWEEN 1 AND 200),
  CONSTRAINT university_exam_result_decisions_appeal_known
    CHECK (appeal_status IN ('open', 'none'))
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_result_decisions_intent_key
  ON public.university_exam_result_decisions (tenant_id, intent_id);
CREATE INDEX IF NOT EXISTS university_exam_result_decisions_registration_idx
  ON public.university_exam_result_decisions (tenant_id, registration_id);

-- RLS on, deny-direct for anon/authenticated (backend reaches these via service_role).
ALTER TABLE public.university_exam_grading_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_script_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_mark_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_result_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_result_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_exam_result_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_grading_policies_deny_direct ON public.university_exam_grading_policies;
CREATE POLICY university_exam_grading_policies_deny_direct ON public.university_exam_grading_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS university_exam_script_keys_deny_direct ON public.university_exam_script_keys;
CREATE POLICY university_exam_script_keys_deny_direct ON public.university_exam_script_keys
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS university_exam_mark_entries_deny_direct ON public.university_exam_mark_entries;
CREATE POLICY university_exam_mark_entries_deny_direct ON public.university_exam_mark_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS university_exam_result_approvals_deny_direct ON public.university_exam_result_approvals;
CREATE POLICY university_exam_result_approvals_deny_direct ON public.university_exam_result_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS university_exam_result_versions_deny_direct ON public.university_exam_result_versions;
CREATE POLICY university_exam_result_versions_deny_direct ON public.university_exam_result_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS university_exam_result_decisions_deny_direct ON public.university_exam_result_decisions;
CREATE POLICY university_exam_result_decisions_deny_direct ON public.university_exam_result_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
