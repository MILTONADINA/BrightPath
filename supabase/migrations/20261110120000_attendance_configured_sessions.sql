-- BP-ATTENDANCE-POLICY-001 / BP-ATTENDANCE-SESSION-001 / BP-ATTENDANCE-COMMIT-001
-- (FR-006, FR-011, FR-012, FR-017; US-31.2; feature-31-record-boundaries.md).
--
-- A configured attendance session is one aggregate per (tenant, cohort, date,
-- configured_session_id), so two same-day sessions never collide. Every learner
-- starts UNMARKED. The session stamps the policy version and the roster version
-- it was opened against. A commit is one append-only aggregate with a unique
-- intent_id and one server-issued effect_id per session (effect cardinality
-- ZERO_OR_ONE), and it refuses stale rosters, changed policies and incomplete marks.
--
-- Policy VALUES are the school's own (LB-07-ATTENDANCE). There is no default
-- policy: a session can only be opened against a PUBLISHED policy version whose
-- configuration was supplied by the school, and publishing refuses to run without it.
BEGIN;

-- Scope keys the composite foreign keys below reference. Pre-existing parents
-- already carry theirs: organizations (tenant_id, id), academic_years (id, tenant_id)
-- and students (tenant_id, organization_id, id) via idx_students_tenant_org_identity.
CREATE UNIQUE INDEX IF NOT EXISTS classes_tenant_org_id_key
  ON public.classes (tenant_id, organization_id, id);

-- ---------------------------------------------------------------------------
-- Shared guards
-- ---------------------------------------------------------------------------

-- Append-only: committed attendance facts are never updated, deleted or truncated.
CREATE OR REPLACE FUNCTION public.bp_attendance_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'attendance.commit_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

-- Versioned policy rows: a draft may be edited or discarded; a published version
-- is immutable except for the single transition published -> superseded, which
-- may change nothing but status.
CREATE OR REPLACE FUNCTION public.bp_attendance_policy_version_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'TRUNCATE' THEN
    RAISE EXCEPTION 'attendance.policy_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'attendance.policy_immutable' USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'draft' THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'published' AND NEW.status = 'superseded'
     AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'attendance.policy_immutable' USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- Attendance policy versions (BP-ATTENDANCE-POLICY-001)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.attendance_policy_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  version_no       integer NOT NULL CHECK (version_no >= 1),
  status           text NOT NULL CHECK (status IN ('draft', 'published', 'superseded')),
  -- No default: configuration is written by the school. JSON shape:
  -- { "sessions": [{ "id": "<configured_session_id>" }, ...],
  --   "statuses": ["PRESENT" | "ABSENT" | "EXCUSED", ...] }
  configuration    jsonb CHECK (configuration IS NULL OR jsonb_typeof(configuration) = 'object'),
  published_by     uuid,
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_policy_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  -- A published or superseded version is complete: configured and attributed.
  CONSTRAINT attendance_policy_published_complete CHECK (
    status = 'draft'
    OR (configuration IS NOT NULL AND published_by IS NOT NULL AND published_at IS NOT NULL)
  ),
  CONSTRAINT attendance_policy_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_policy_version_no_key UNIQUE (tenant_id, organization_id, version_no)
);

-- Exactly one authoritative published policy per school.
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_policy_one_published
  ON public.attendance_policy_versions (tenant_id, organization_id) WHERE status = 'published';

DROP TRIGGER IF EXISTS attendance_policy_versions_guard ON public.attendance_policy_versions;
CREATE TRIGGER attendance_policy_versions_guard
  BEFORE UPDATE OR DELETE ON public.attendance_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_policy_version_guard();

DROP TRIGGER IF EXISTS attendance_policy_versions_no_truncate ON public.attendance_policy_versions;
CREATE TRIGGER attendance_policy_versions_no_truncate
  BEFORE TRUNCATE ON public.attendance_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_policy_version_guard();

-- A new policy version is always created as a draft; publishing is a deliberate,
-- validated act performed by attendance_policy_publish.
CREATE OR REPLACE FUNCTION public.attendance_policy_version_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'draft' THEN
    RAISE EXCEPTION 'attendance.policy_publish_required' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_policy_versions_insert_guard ON public.attendance_policy_versions;
CREATE TRIGGER attendance_policy_versions_insert_guard
  BEFORE INSERT ON public.attendance_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.attendance_policy_version_insert_guard();

-- Publish a draft policy. Refuses without a school-supplied configuration with at
-- least one session and one enabled status, and never publishes a status outside
-- PRESENT/ABSENT/EXCUSED (UNMARKED is never a configurable mark). The previous
-- published version is superseded in the same transaction, so already-committed
-- aggregates keep the interpretation they were committed under.
CREATE OR REPLACE FUNCTION public.attendance_policy_publish(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
  v_config jsonb;
BEGIN
  SELECT status, configuration INTO v_status, v_config
    FROM public.attendance_policy_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'attendance.policy_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'attendance.policy_not_draft' USING ERRCODE = 'check_violation';
  END IF;
  IF v_config IS NULL
     OR jsonb_typeof(v_config -> 'sessions') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'sessions') < 1
     OR jsonb_typeof(v_config -> 'statuses') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'statuses') < 1 THEN
    RAISE EXCEPTION 'attendance.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'statuses') AS s(value)
     WHERE jsonb_typeof(s.value) <> 'string'
        OR (s.value #>> '{}') NOT IN ('PRESENT', 'ABSENT', 'EXCUSED')
  ) THEN
    RAISE EXCEPTION 'attendance.policy_status_invalid' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'sessions') AS x(value)
     WHERE jsonb_typeof(x.value -> 'id') <> 'string'
        OR (x.value ->> 'id') !~ '^[a-z][a-z0-9_-]{0,63}$'
  ) THEN
    RAISE EXCEPTION 'attendance.policy_session_invalid' USING ERRCODE = 'check_violation';
  END IF;
  IF (SELECT count(DISTINCT x.value ->> 'id')
        FROM jsonb_array_elements(v_config -> 'sessions') AS x(value))
     <> jsonb_array_length(v_config -> 'sessions') THEN
    RAISE EXCEPTION 'attendance.policy_session_duplicate' USING ERRCODE = 'unique_violation';
  END IF;

  UPDATE public.attendance_policy_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND status = 'published';

  UPDATE public.attendance_policy_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now()
   WHERE id = p_version_id;
END;
$$;

-- ---------------------------------------------------------------------------
-- Configured sessions and roster (BP-ATTENDANCE-SESSION-001)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id               uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id         uuid NOT NULL,
  cohort_id               uuid NOT NULL,
  session_date            date NOT NULL,
  configured_session_id   text NOT NULL CHECK (configured_session_id ~ '^[a-z][a-z0-9_-]{0,63}$'),
  policy_version_id       uuid NOT NULL,
  -- Roster version stamp: bumped on every roster membership change.
  roster_version          integer NOT NULL DEFAULT 1 CHECK (roster_version >= 1),
  status                  text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'committed')),
  opened_by               uuid NOT NULL,
  opened_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_sessions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT attendance_sessions_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_sessions_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.attendance_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_sessions_scope_key UNIQUE (tenant_id, organization_id, id),
  -- Two sessions on one cohort and day are distinct only by configured session id.
  CONSTRAINT attendance_sessions_distinct_key UNIQUE (tenant_id, cohort_id, session_date, configured_session_id)
);

ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.attendance_session_marks (
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  session_id       uuid NOT NULL,
  learner_id       uuid NOT NULL,
  -- Default UNMARKED: no learner is ever defaulted to present.
  status           text NOT NULL DEFAULT 'UNMARKED'
    CHECK (status IN ('UNMARKED', 'PRESENT', 'ABSENT', 'EXCUSED')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, learner_id),
  CONSTRAINT attendance_session_marks_session_fk FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.attendance_sessions (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT attendance_session_marks_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_attendance_session_marks_scope
  ON public.attendance_session_marks (tenant_id, organization_id, session_id);

ALTER TABLE public.attendance_session_marks ENABLE ROW LEVEL SECURITY;

-- Opening a session requires a PUBLISHED policy of the same school, and the
-- configured session id must be one the policy configures.
CREATE OR REPLACE FUNCTION public.attendance_session_open_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
  v_config jsonb;
BEGIN
  SELECT status, configuration INTO v_status, v_config
    FROM public.attendance_policy_versions
   WHERE tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
     AND id = NEW.policy_version_id;
  IF NOT FOUND OR v_status <> 'published' THEN
    RAISE EXCEPTION 'attendance.policy_not_published' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'sessions') AS x(value)
     WHERE x.value ->> 'id' = NEW.configured_session_id
  ) THEN
    RAISE EXCEPTION 'attendance.session_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_sessions_open_guard ON public.attendance_sessions;
CREATE TRIGGER attendance_sessions_open_guard
  BEFORE INSERT ON public.attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION public.attendance_session_open_guard();

-- A committed session is closed: its stamps and status never change.
CREATE OR REPLACE FUNCTION public.attendance_session_update_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'committed' THEN
    RAISE EXCEPTION 'attendance.session_committed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_sessions_update_guard ON public.attendance_sessions;
CREATE TRIGGER attendance_sessions_update_guard
  BEFORE UPDATE ON public.attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION public.attendance_session_update_guard();

-- Roster membership is frozen once committed. Every membership change bumps the
-- roster version that a commit must present.
CREATE OR REPLACE FUNCTION public.attendance_session_marks_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_session uuid;
  v_status text;
BEGIN
  v_session := COALESCE(NEW.session_id, OLD.session_id);
  SELECT status INTO v_status FROM public.attendance_sessions WHERE id = v_session FOR UPDATE;
  IF v_status = 'committed' THEN
    RAISE EXCEPTION 'attendance.session_committed' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' THEN
    UPDATE public.attendance_sessions SET roster_version = roster_version + 1 WHERE id = v_session;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.attendance_sessions SET roster_version = roster_version + 1 WHERE id = v_session;
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_session_marks_guard ON public.attendance_session_marks;
CREATE TRIGGER attendance_session_marks_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.attendance_session_marks
  FOR EACH ROW EXECUTE FUNCTION public.attendance_session_marks_guard();

-- ---------------------------------------------------------------------------
-- Commits (BP-ATTENDANCE-COMMIT-001): append-only, one per intent, one per session
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.attendance_commits (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  session_id             uuid NOT NULL,
  intent_id              uuid NOT NULL,
  -- The sole server-issued effect id of this session (ZERO_OR_ONE).
  effect_id              uuid NOT NULL DEFAULT gen_random_uuid(),
  base_roster_version    integer NOT NULL CHECK (base_roster_version >= 1),
  policy_version_id      uuid NOT NULL,
  entry_count            integer NOT NULL CHECK (entry_count >= 1),
  committed_by           uuid NOT NULL,
  committed_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_commits_session_fk FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.attendance_sessions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_commits_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.attendance_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_commits_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_commits_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_commits_session_key UNIQUE (tenant_id, session_id),
  CONSTRAINT attendance_commits_effect_key UNIQUE (effect_id)
);

ALTER TABLE public.attendance_commits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.attendance_commit_marks (
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL,
  commit_id        uuid NOT NULL,
  session_id       uuid NOT NULL,
  learner_id       uuid NOT NULL,
  -- Committed marks are never UNMARKED.
  status           text NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'EXCUSED')),
  PRIMARY KEY (commit_id, learner_id),
  CONSTRAINT attendance_commit_marks_commit_fk FOREIGN KEY (tenant_id, organization_id, commit_id)
    REFERENCES public.attendance_commits (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_commit_marks_roster_fk FOREIGN KEY (session_id, learner_id)
    REFERENCES public.attendance_session_marks (session_id, learner_id) ON DELETE RESTRICT
);

ALTER TABLE public.attendance_commit_marks ENABLE ROW LEVEL SECURITY;

-- Commit-time check, under a row lock on the session: the commit must present the
-- current roster version and the policy version the session was opened against,
-- and that policy must still be published. Concurrent commits serialise here.
CREATE OR REPLACE FUNCTION public.attendance_commit_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_session_status text;
  v_roster_version integer;
  v_session_policy uuid;
  v_policy_status text;
BEGIN
  SELECT status, roster_version, policy_version_id
    INTO v_session_status, v_roster_version, v_session_policy
    FROM public.attendance_sessions
   WHERE tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
     AND id = NEW.session_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'attendance.session_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_session_status <> 'open' THEN
    RAISE EXCEPTION 'attendance.session_committed' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.base_roster_version <> v_roster_version THEN
    RAISE EXCEPTION 'attendance.roster_conflict' USING ERRCODE = 'serialization_failure';
  END IF;
  IF NEW.policy_version_id <> v_session_policy THEN
    RAISE EXCEPTION 'attendance.policy_conflict' USING ERRCODE = 'serialization_failure';
  END IF;
  SELECT status INTO v_policy_status
    FROM public.attendance_policy_versions
   WHERE tenant_id = NEW.tenant_id
     AND organization_id = NEW.organization_id
     AND id = NEW.policy_version_id;
  IF v_policy_status IS DISTINCT FROM 'published' THEN
    RAISE EXCEPTION 'attendance.policy_conflict' USING ERRCODE = 'serialization_failure';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS attendance_commits_guard ON public.attendance_commits;
CREATE TRIGGER attendance_commits_guard
  BEFORE INSERT ON public.attendance_commits
  FOR EACH ROW EXECUTE FUNCTION public.attendance_commit_guard();

-- Complete aggregate, checked when the transaction commits: every roster learner
-- has exactly one committed mark with the roster's own status, and nothing else.
-- Accepted commits close the session.
CREATE OR REPLACE FUNCTION public.attendance_commit_complete_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_marks integer;
  v_roster integer;
  v_mismatch integer;
BEGIN
  SELECT count(*) INTO v_marks
    FROM public.attendance_commit_marks WHERE commit_id = NEW.id;
  SELECT count(*) INTO v_roster
    FROM public.attendance_session_marks WHERE session_id = NEW.session_id;
  SELECT count(*) INTO v_mismatch
    FROM public.attendance_session_marks r
    LEFT JOIN public.attendance_commit_marks c
      ON c.commit_id = NEW.id AND c.learner_id = r.learner_id
   WHERE r.session_id = NEW.session_id
     AND (c.learner_id IS NULL OR c.status IS DISTINCT FROM r.status);
  IF v_marks <> NEW.entry_count OR v_roster <> NEW.entry_count OR v_mismatch <> 0 THEN
    RAISE EXCEPTION 'attendance.commit_incomplete' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE public.attendance_sessions SET status = 'committed' WHERE id = NEW.session_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS attendance_commits_complete ON public.attendance_commits;
CREATE CONSTRAINT TRIGGER attendance_commits_complete
  AFTER INSERT ON public.attendance_commits
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.attendance_commit_complete_check();

-- Append-only: commits and their marks are never updated, deleted or truncated.
DROP TRIGGER IF EXISTS attendance_commits_append_only ON public.attendance_commits;
CREATE TRIGGER attendance_commits_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_commits
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_commits_no_truncate ON public.attendance_commits;
CREATE TRIGGER attendance_commits_no_truncate
  BEFORE TRUNCATE ON public.attendance_commits
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_commit_marks_append_only ON public.attendance_commit_marks;
CREATE TRIGGER attendance_commit_marks_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_commit_marks
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_commit_marks_no_truncate ON public.attendance_commit_marks;
CREATE TRIGGER attendance_commit_marks_no_truncate
  BEFORE TRUNCATE ON public.attendance_commit_marks
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

-- ---------------------------------------------------------------------------
-- Direct client access is denied; NestJS (service_role) is the only writer.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS attendance_policy_versions_deny_direct ON public.attendance_policy_versions;
ALTER TABLE public.attendance_policy_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY attendance_policy_versions_deny_direct ON public.attendance_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS attendance_sessions_deny_direct ON public.attendance_sessions;
CREATE POLICY attendance_sessions_deny_direct ON public.attendance_sessions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS attendance_session_marks_deny_direct ON public.attendance_session_marks;
CREATE POLICY attendance_session_marks_deny_direct ON public.attendance_session_marks
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS attendance_commits_deny_direct ON public.attendance_commits;
CREATE POLICY attendance_commits_deny_direct ON public.attendance_commits
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS attendance_commit_marks_deny_direct ON public.attendance_commit_marks;
CREATE POLICY attendance_commit_marks_deny_direct ON public.attendance_commit_marks
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
