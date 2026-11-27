-- BPB-LMS-ASSIGNMENT-MODEL (feature 65): FR-001..FR-007, US-65.1..US-65.5.
-- Exactly-one delivery anchor, immutable assessment policy versions, versioned
-- attempts with authoritative receipts, lateness facts apart from results.
-- Expand step only: the legacy columns (is_published, allow_late_submission,
-- late_penalty_percent, course_id) stay readable for the legacy /assignments path
-- and are dropped in a later release after a recorded zero-read period.
BEGIN;

-- ---------------------------------------------------------------------------
-- lms_assignments: school scope, anchor kind, versions
-- ---------------------------------------------------------------------------
ALTER TABLE public.lms_assignments
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS anchor_kind text NOT NULL DEFAULT 'legacy',
  ADD COLUMN IF NOT EXISTS creator_assignment_version text,
  ADD COLUMN IF NOT EXISTS assignment_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS policy_version integer,
  ADD COLUMN IF NOT EXISTS lifecycle_state text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS submission_format text;

-- Backfill the leaf school of legacy class-anchored rows. Legacy rows keep
-- anchor_kind = 'legacy' (listed for the school, never auto-repaired).
UPDATE public.lms_assignments a
   SET organization_id = c.organization_id
  FROM public.classes c
 WHERE a.class_id = c.id
   AND a.tenant_id = c.tenant_id
   AND a.organization_id IS NULL;

ALTER TABLE public.lms_assignments
  DROP CONSTRAINT IF EXISTS lms_assignments_anchor_kind_check,
  DROP CONSTRAINT IF EXISTS lms_assignments_anchor_exactly_one,
  DROP CONSTRAINT IF EXISTS lms_assignments_lifecycle_state_check,
  DROP CONSTRAINT IF EXISTS lms_assignments_submission_format_check,
  DROP CONSTRAINT IF EXISTS lms_assignments_no_mutable_penalty,
  DROP CONSTRAINT IF EXISTS lms_assignments_published_has_policy;

ALTER TABLE public.lms_assignments
  ADD CONSTRAINT lms_assignments_anchor_kind_check
    CHECK (anchor_kind IN ('legacy', 'course_offering', 'class_subject')),
  ADD CONSTRAINT lms_assignments_lifecycle_state_check
    CHECK (lifecycle_state IN ('draft', 'published')),
  ADD CONSTRAINT lms_assignments_submission_format_check
    CHECK (submission_format IS NULL
      OR submission_format IN ('text_entry', 'external_link', 'file_upload', 'online_quiz')),
  -- Exactly one approved anchor: one course offering, or one class plus subject
  -- in one leaf school. course_id is never an approved anchor.
  ADD CONSTRAINT lms_assignments_anchor_exactly_one
    CHECK (
      anchor_kind = 'legacy'
      OR (anchor_kind = 'course_offering'
          AND course_offering_id IS NOT NULL
          AND class_id IS NULL AND subject_id IS NULL AND course_id IS NULL)
      OR (anchor_kind = 'class_subject'
          AND class_id IS NOT NULL AND subject_id IS NOT NULL
          AND course_offering_id IS NULL AND course_id IS NULL
          AND organization_id IS NOT NULL)
    ),
  -- No mutable penalty or late switch on an enabled-path assignment.
  ADD CONSTRAINT lms_assignments_no_mutable_penalty
    CHECK (anchor_kind = 'legacy'
      OR (late_penalty_percent IS NULL AND COALESCE(allow_late_submission, false) = false)),
  ADD CONSTRAINT lms_assignments_published_has_policy
    CHECK (lifecycle_state = 'draft' OR policy_version IS NOT NULL);

ALTER TABLE public.lms_assignments
  DROP CONSTRAINT IF EXISTS lms_assignments_tenant_id_id_key;
ALTER TABLE public.lms_assignments
  ADD CONSTRAINT lms_assignments_tenant_id_id_key UNIQUE (tenant_id, id);

CREATE INDEX IF NOT EXISTS idx_lms_assignments_tenant_org
  ON public.lms_assignments (tenant_id, organization_id);

-- The anchor members must share the assignment's tenant and leaf school. Checked in the
-- database so a direct write cannot store a cross-school class + subject pair.
CREATE OR REPLACE FUNCTION public.bp_lms_assignment_anchor_scope_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_class_org uuid;
  v_class_tenant uuid;
  v_subject_tenant uuid;
  v_subject_org uuid;
  v_offering_tenant uuid;
BEGIN
  IF NEW.anchor_kind = 'class_subject' THEN
    SELECT c.organization_id, c.tenant_id INTO v_class_org, v_class_tenant
      FROM public.classes c WHERE c.id = NEW.class_id;
    SELECT s.tenant_id, d.organization_id INTO v_subject_tenant, v_subject_org
      FROM public.subjects s
      LEFT JOIN public.departments d ON d.id = s.department_id
     WHERE s.id = NEW.subject_id;
    IF v_class_tenant IS DISTINCT FROM NEW.tenant_id
       OR v_subject_tenant IS DISTINCT FROM NEW.tenant_id
       OR v_class_org IS DISTINCT FROM NEW.organization_id
       OR (v_subject_org IS NOT NULL AND v_subject_org IS DISTINCT FROM NEW.organization_id) THEN
      RAISE EXCEPTION 'lms.assignment_anchor_scope_mismatch'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSIF NEW.anchor_kind = 'course_offering' THEN
    SELECT o.tenant_id INTO v_offering_tenant
      FROM public.course_offerings o WHERE o.id = NEW.course_offering_id;
    IF v_offering_tenant IS DISTINCT FROM NEW.tenant_id THEN
      RAISE EXCEPTION 'lms.assignment_anchor_scope_mismatch'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lms_assignments_anchor_scope_guard ON public.lms_assignments;
CREATE TRIGGER lms_assignments_anchor_scope_guard
  BEFORE INSERT OR UPDATE ON public.lms_assignments
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_assignment_anchor_scope_guard();

-- A published assignment's anchor, window, score and format are immutable; later terms
-- change only through a superseding policy version (US-65.2).
CREATE OR REPLACE FUNCTION public.bp_lms_assignment_published_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.lifecycle_state = 'published' AND OLD.anchor_kind <> 'legacy' THEN
    IF NEW.lifecycle_state <> 'published'
       OR NEW.anchor_kind IS DISTINCT FROM OLD.anchor_kind
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.course_offering_id IS DISTINCT FROM OLD.course_offering_id
       OR NEW.class_id IS DISTINCT FROM OLD.class_id
       OR NEW.subject_id IS DISTINCT FROM OLD.subject_id
       OR NEW.due_date IS DISTINCT FROM OLD.due_date
       OR NEW.max_score IS DISTINCT FROM OLD.max_score
       OR NEW.submission_format IS DISTINCT FROM OLD.submission_format
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.instructions IS DISTINCT FROM OLD.instructions THEN
      RAISE EXCEPTION 'lms.assignment_published_immutable'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lms_assignments_published_guard ON public.lms_assignments;
CREATE TRIGGER lms_assignments_published_guard
  BEFORE UPDATE ON public.lms_assignments
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_assignment_published_guard();

-- ---------------------------------------------------------------------------
-- Shared guards
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bp_lms_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'lms.append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

-- Child rows take their school from the assignment, never from the caller.
CREATE OR REPLACE FUNCTION public.bp_lms_scope_from_assignment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_org uuid;
  v_tenant uuid;
BEGIN
  SELECT a.organization_id, a.tenant_id INTO v_org, v_tenant
    FROM public.lms_assignments a WHERE a.id = NEW.assignment_id;
  IF v_tenant IS DISTINCT FROM NEW.tenant_id THEN
    RAISE EXCEPTION 'lms.scope_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  NEW.organization_id := v_org;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- lms_assignment_policy_versions (immutable)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_assignment_policy_versions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid,
  assignment_id         uuid NOT NULL,
  version               integer NOT NULL CHECK (version >= 1),
  kind                  text NOT NULL CHECK (kind IN ('publish', 'extension', 'correction')),
  supersedes_version    integer,
  reason                text,
  max_score             numeric(9, 3) NOT NULL CHECK (max_score > 0),
  score_unit            text NOT NULL CHECK (btrim(score_unit) <> ''),
  score_precision       smallint NOT NULL CHECK (score_precision BETWEEN 0 AND 3),
  due_local             timestamp NOT NULL,
  tz_name               text NOT NULL CHECK (btrim(tz_name) <> ''),
  tz_calendar_version   text NOT NULL CHECK (btrim(tz_calendar_version) <> ''),
  due_instant           timestamptz NOT NULL,
  component_ref         uuid,
  component_weight      numeric(7, 4) CHECK (component_weight IS NULL OR (component_weight > 0 AND component_weight <= 100)),
  submission_format     text NOT NULL CHECK (submission_format IN ('text_entry', 'external_link', 'file_upload', 'online_quiz')),
  text_max_chars        integer CHECK (text_max_chars IS NULL OR (text_max_chars BETWEEN 1 AND 50000)),
  attempts_allowed      integer NOT NULL CHECK (attempts_allowed >= 1),
  file_policy           jsonb,
  accommodation_rule_ref text NOT NULL CHECK (btrim(accommodation_rule_ref) <> ''),
  extension_rule_ref    text NOT NULL CHECK (btrim(extension_rule_ref) <> ''),
  lateness_rule_ref     text NOT NULL CHECK (btrim(lateness_rule_ref) <> ''),
  correction_rule_ref   text NOT NULL CHECK (btrim(correction_rule_ref) <> ''),
  appeal_rule_ref       text NOT NULL CHECK (btrim(appeal_rule_ref) <> ''),
  created_by            uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_policy_versions_assignment_fk FOREIGN KEY (tenant_id, assignment_id)
    REFERENCES public.lms_assignments (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_policy_versions_kind_shape CHECK (
    (kind = 'publish' AND version = 1 AND supersedes_version IS NULL AND reason IS NULL)
    OR (kind IN ('extension', 'correction') AND version >= 2
        AND supersedes_version = version - 1
        AND reason IS NOT NULL AND btrim(reason) <> '' AND char_length(reason) <= 500)
  ),
  CONSTRAINT lms_policy_versions_file_policy_shape CHECK (
    (submission_format = 'file_upload') = (file_policy IS NOT NULL)
  ),
  CONSTRAINT lms_policy_versions_version_key UNIQUE (tenant_id, assignment_id, version)
);

ALTER TABLE public.lms_assignment_policy_versions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_policy_versions_scope ON public.lms_assignment_policy_versions;
CREATE TRIGGER lms_policy_versions_scope
  BEFORE INSERT ON public.lms_assignment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_policy_versions_append_only ON public.lms_assignment_policy_versions;
CREATE TRIGGER lms_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_assignment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_policy_versions_no_truncate ON public.lms_assignment_policy_versions;
CREATE TRIGGER lms_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.lms_assignment_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_assignment_policy_versions FROM anon, authenticated;
DROP POLICY IF EXISTS lms_policy_versions_deny_direct ON public.lms_assignment_policy_versions;
CREATE POLICY lms_policy_versions_deny_direct ON public.lms_assignment_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_assignment_transitions (append-only publish / extension / correction events)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_assignment_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid,
  assignment_id   uuid NOT NULL,
  kind            text NOT NULL CHECK (kind IN ('publish', 'extension', 'correction')),
  base_version    integer NOT NULL CHECK (base_version >= 1),
  to_policy_version integer NOT NULL CHECK (to_policy_version >= 1),
  actor_id        uuid NOT NULL,
  authority       text NOT NULL CHECK (btrim(authority) <> ''),
  reason          text CHECK (reason IS NULL OR (btrim(reason) <> '' AND char_length(reason) <= 500)),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL,
  occurred_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_transitions_assignment_fk FOREIGN KEY (tenant_id, assignment_id)
    REFERENCES public.lms_assignments (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_transitions_policy_fk FOREIGN KEY (tenant_id, assignment_id, to_policy_version)
    REFERENCES public.lms_assignment_policy_versions (tenant_id, assignment_id, version) ON DELETE RESTRICT,
  CONSTRAINT lms_transitions_reason_required CHECK (kind = 'publish' OR reason IS NOT NULL),
  CONSTRAINT lms_transitions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.lms_assignment_transitions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_transitions_scope ON public.lms_assignment_transitions;
CREATE TRIGGER lms_transitions_scope
  BEFORE INSERT ON public.lms_assignment_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_transitions_append_only ON public.lms_assignment_transitions;
CREATE TRIGGER lms_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_assignment_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_transitions_no_truncate ON public.lms_assignment_transitions;
CREATE TRIGGER lms_transitions_no_truncate
  BEFORE TRUNCATE ON public.lms_assignment_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_assignment_transitions FROM anon, authenticated;
DROP POLICY IF EXISTS lms_transitions_deny_direct ON public.lms_assignment_transitions;
CREATE POLICY lms_transitions_deny_direct ON public.lms_assignment_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_assignment_attempts (stable attempt identity; state is the latest projection)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_assignment_attempts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid,
  assignment_id         uuid NOT NULL,
  student_id            uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  attempt_no            integer NOT NULL CHECK (attempt_no >= 1),
  intent_id             uuid NOT NULL,
  idempotency_key       text NOT NULL CHECK (btrim(idempotency_key) <> '' AND char_length(idempotency_key) <= 255),
  assignment_version    integer NOT NULL CHECK (assignment_version >= 1),
  base_version          integer NOT NULL CHECK (base_version >= 1),
  policy_version        integer NOT NULL CHECK (policy_version >= 1),
  audience_version      text NOT NULL CHECK (btrim(audience_version) <> ''),
  state                 text NOT NULL DEFAULT 'draft'
    CHECK (state IN ('draft', 'submitted', 'withdrawn', 'superseded', 'corrected')),
  current_version_no    integer NOT NULL DEFAULT 1 CHECK (current_version_no >= 1),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempts_assignment_fk FOREIGN KEY (tenant_id, assignment_id)
    REFERENCES public.lms_assignments (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_attempts_number_key UNIQUE (tenant_id, assignment_id, student_id, attempt_no),
  CONSTRAINT lms_attempts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_attempts_scope_key UNIQUE (tenant_id, assignment_id, id)
);

ALTER TABLE public.lms_assignment_attempts ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.bp_lms_attempt_identity_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'lms.append_only' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.assignment_id IS DISTINCT FROM OLD.assignment_id
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.attempt_no IS DISTINCT FROM OLD.attempt_no
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
     OR NEW.assignment_version IS DISTINCT FROM OLD.assignment_version
     OR NEW.base_version IS DISTINCT FROM OLD.base_version
     OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
     OR NEW.audience_version IS DISTINCT FROM OLD.audience_version
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'lms.attempt_identity_immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS lms_attempts_scope ON public.lms_assignment_attempts;
CREATE TRIGGER lms_attempts_scope
  BEFORE INSERT ON public.lms_assignment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_attempts_identity ON public.lms_assignment_attempts;
CREATE TRIGGER lms_attempts_identity
  BEFORE UPDATE OR DELETE ON public.lms_assignment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_attempt_identity_guard();
DROP TRIGGER IF EXISTS lms_attempts_no_truncate ON public.lms_assignment_attempts;
CREATE TRIGGER lms_attempts_no_truncate
  BEFORE TRUNCATE ON public.lms_assignment_attempts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_assignment_attempts FROM anon, authenticated;
DROP POLICY IF EXISTS lms_attempts_deny_direct ON public.lms_assignment_attempts;
CREATE POLICY lms_attempts_deny_direct ON public.lms_assignment_attempts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_attempt_versions (immutable content versions; exactly one payload when submitted)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_attempt_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid,
  assignment_id   uuid NOT NULL,
  attempt_id      uuid NOT NULL,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  state           text NOT NULL CHECK (state IN ('draft', 'submitted', 'withdrawn', 'superseded', 'corrected')),
  payload_type    text CHECK (payload_type IS NULL OR payload_type IN ('file', 'text', 'link')),
  text_content    text,
  link_url        text CHECK (link_url IS NULL OR (link_url ~ '^https://' AND char_length(link_url) <= 2048)),
  file_id         uuid,
  actor_id        uuid NOT NULL,
  reason          text CHECK (reason IS NULL OR (btrim(reason) <> '' AND char_length(reason) <= 500)),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_attempt_versions_attempt_fk FOREIGN KEY (tenant_id, assignment_id, attempt_id)
    REFERENCES public.lms_assignment_attempts (tenant_id, assignment_id, id) ON DELETE RESTRICT,
  -- Exactly one payload column matches payload_type; a draft may hold none yet.
  CONSTRAINT lms_attempt_versions_exactly_one_payload CHECK (
    (payload_type IS NULL AND text_content IS NULL AND link_url IS NULL AND file_id IS NULL
       AND state IN ('draft', 'withdrawn', 'superseded', 'corrected'))
    OR (payload_type = 'text' AND text_content IS NOT NULL AND btrim(text_content) <> ''
        AND link_url IS NULL AND file_id IS NULL)
    OR (payload_type = 'link' AND link_url IS NOT NULL AND text_content IS NULL AND file_id IS NULL)
    OR (payload_type = 'file' AND file_id IS NOT NULL AND text_content IS NULL AND link_url IS NULL)
  ),
  CONSTRAINT lms_attempt_versions_submitted_has_payload CHECK (
    state <> 'submitted' OR payload_type IS NOT NULL
  ),
  CONSTRAINT lms_attempt_versions_number_key UNIQUE (attempt_id, version_no),
  CONSTRAINT lms_attempt_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT lms_attempt_versions_scope_key UNIQUE (tenant_id, assignment_id, attempt_id, id)
);

ALTER TABLE public.lms_attempt_versions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_attempt_versions_scope ON public.lms_attempt_versions;
CREATE TRIGGER lms_attempt_versions_scope
  BEFORE INSERT ON public.lms_attempt_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_attempt_versions_append_only ON public.lms_attempt_versions;
CREATE TRIGGER lms_attempt_versions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_attempt_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_attempt_versions_no_truncate ON public.lms_attempt_versions;
CREATE TRIGGER lms_attempt_versions_no_truncate
  BEFORE TRUNCATE ON public.lms_attempt_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_attempt_versions FROM anon, authenticated;
DROP POLICY IF EXISTS lms_attempt_versions_deny_direct ON public.lms_attempt_versions;
CREATE POLICY lms_attempt_versions_deny_direct ON public.lms_attempt_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_submission_receipts (one per submitted version; immutable)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_submission_receipts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid,
  assignment_id         uuid NOT NULL,
  attempt_id            uuid NOT NULL,
  attempt_version_id    uuid NOT NULL,
  received_at           timestamptz NOT NULL,
  local_value           timestamp NOT NULL,
  tz_name               text NOT NULL CHECK (btrim(tz_name) <> ''),
  tz_calendar_version   text NOT NULL CHECK (btrim(tz_calendar_version) <> ''),
  client_captured_at    timestamptz,
  policy_version        integer NOT NULL CHECK (policy_version >= 1),
  assignment_version    integer NOT NULL CHECK (assignment_version >= 1),
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_receipts_version_fk FOREIGN KEY (tenant_id, assignment_id, attempt_id, attempt_version_id)
    REFERENCES public.lms_attempt_versions (tenant_id, assignment_id, attempt_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_receipts_version_key UNIQUE (attempt_version_id),
  CONSTRAINT lms_receipts_scope_key UNIQUE (tenant_id, assignment_id, id)
);

ALTER TABLE public.lms_submission_receipts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_receipts_scope ON public.lms_submission_receipts;
CREATE TRIGGER lms_receipts_scope
  BEFORE INSERT ON public.lms_submission_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_receipts_append_only ON public.lms_submission_receipts;
CREATE TRIGGER lms_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.lms_submission_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_receipts_no_truncate ON public.lms_submission_receipts;
CREATE TRIGGER lms_receipts_no_truncate
  BEFORE TRUNCATE ON public.lms_submission_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_submission_receipts FROM anon, authenticated;
DROP POLICY IF EXISTS lms_receipts_deny_direct ON public.lms_submission_receipts;
CREATE POLICY lms_receipts_deny_direct ON public.lms_submission_receipts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_lateness_facts (derived facts; no penalty column)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_lateness_facts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid,
  assignment_id       uuid NOT NULL,
  attempt_id          uuid NOT NULL,
  receipt_id          uuid NOT NULL,
  policy_version      integer NOT NULL CHECK (policy_version >= 1),
  deadline_instant    timestamptz NOT NULL,
  extension_version   integer NOT NULL CHECK (extension_version >= 1),
  is_late             boolean NOT NULL,
  late_by_seconds     integer NOT NULL CHECK (late_by_seconds >= 0),
  derived_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_lateness_receipt_fk FOREIGN KEY (tenant_id, assignment_id, receipt_id)
    REFERENCES public.lms_submission_receipts (tenant_id, assignment_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_lateness_shape CHECK ((is_late AND late_by_seconds > 0) OR (NOT is_late AND late_by_seconds = 0)),
  CONSTRAINT lms_lateness_receipt_version_key UNIQUE (receipt_id, policy_version),
  CONSTRAINT lms_lateness_scope_key UNIQUE (tenant_id, assignment_id, id)
);

ALTER TABLE public.lms_lateness_facts ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_lateness_scope ON public.lms_lateness_facts;
CREATE TRIGGER lms_lateness_scope
  BEFORE INSERT ON public.lms_lateness_facts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_lateness_append_only ON public.lms_lateness_facts;
CREATE TRIGGER lms_lateness_append_only
  BEFORE UPDATE OR DELETE ON public.lms_lateness_facts
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_lateness_no_truncate ON public.lms_lateness_facts;
CREATE TRIGGER lms_lateness_no_truncate
  BEFORE TRUNCATE ON public.lms_lateness_facts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_lateness_facts FROM anon, authenticated;
DROP POLICY IF EXISTS lms_lateness_deny_direct ON public.lms_lateness_facts;
CREATE POLICY lms_lateness_deny_direct ON public.lms_lateness_facts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- lms_lateness_consequences: the only place a late-work consequence may exist. An
-- authorized decision, never a column on the submission or a default (LB-07: 'none').
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_lateness_consequences (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid,
  assignment_id     uuid NOT NULL,
  lateness_fact_id  uuid NOT NULL,
  decision          text NOT NULL CHECK (decision IN ('none', 'deduction')),
  deduction_points  numeric(9, 3),
  decided_by        uuid NOT NULL,
  authority         text NOT NULL CHECK (btrim(authority) <> ''),
  reason            text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL,
  decided_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_consequences_fact_fk FOREIGN KEY (tenant_id, assignment_id, lateness_fact_id)
    REFERENCES public.lms_lateness_facts (tenant_id, assignment_id, id) ON DELETE RESTRICT,
  CONSTRAINT lms_consequences_shape CHECK (
    (decision = 'none' AND deduction_points IS NULL)
    OR (decision = 'deduction' AND deduction_points IS NOT NULL AND deduction_points > 0)
  ),
  CONSTRAINT lms_consequences_fact_key UNIQUE (tenant_id, lateness_fact_id),
  CONSTRAINT lms_consequences_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.lms_lateness_consequences ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS lms_consequences_scope ON public.lms_lateness_consequences;
CREATE TRIGGER lms_consequences_scope
  BEFORE INSERT ON public.lms_lateness_consequences
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_scope_from_assignment();
DROP TRIGGER IF EXISTS lms_consequences_append_only ON public.lms_lateness_consequences;
CREATE TRIGGER lms_consequences_append_only
  BEFORE UPDATE OR DELETE ON public.lms_lateness_consequences
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_append_only_guard();
DROP TRIGGER IF EXISTS lms_consequences_no_truncate ON public.lms_lateness_consequences;
CREATE TRIGGER lms_consequences_no_truncate
  BEFORE TRUNCATE ON public.lms_lateness_consequences
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_append_only_guard();

REVOKE ALL ON public.lms_lateness_consequences FROM anon, authenticated;
DROP POLICY IF EXISTS lms_consequences_deny_direct ON public.lms_lateness_consequences;
CREATE POLICY lms_consequences_deny_direct ON public.lms_lateness_consequences
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
