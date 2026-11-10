-- BPB-LMS-DISCUSSION-UNLOCKING (feature 67): discussion transitions, the sealed
-- safeguarding partition, author corrections, signed discussion policy, holds,
-- retention plans/outcomes, and the contract-level prerequisite graph with
-- completion evidence and overrides. Every table carries tenant_id and the
-- ADR-006 leaf organization_id, has RLS enabled and denies direct client access;
-- the NestJS backend is the only path. Transitions, graph versions and overrides
-- are append-only. No retention period is defined here (LB-08).
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_lms_discussion_append_only_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% on % is not permitted (append-only)', TG_OP, TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

-- Transitions -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_discussion_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  operation       varchar(20) NOT NULL CHECK (operation IN ('draft','publish','reply','report','quarantine','block','escalate','correct','appeal','pin','lock','unlock','endorse')),
  object_kind     varchar(20) NOT NULL CHECK (object_kind IN ('topic','contribution','participant')),
  object_id       uuid NOT NULL,
  scope_ref       uuid,
  base_version    integer NOT NULL CHECK (base_version >= 0),
  result_version  integer NOT NULL CHECK (result_version >= 0),
  state_changing  boolean NOT NULL,
  actor_id        uuid NOT NULL,
  capability      varchar(64) NOT NULL,
  reason          varchar(500),
  evidence_ref    varchar(200),
  outcome         jsonb NOT NULL DEFAULT '{}'::jsonb,
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_discussion_transitions_version_step CHECK (
    (state_changing AND result_version = base_version + 1)
    OR (NOT state_changing AND result_version = base_version)),
  CONSTRAINT lms_discussion_transitions_escalate_minimal CHECK (
    operation <> 'escalate' OR (reason IS NULL AND evidence_ref IS NULL)),
  CONSTRAINT lms_discussion_transitions_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS lms_discussion_transitions_object_idx
  ON public.lms_discussion_transitions (tenant_id, organization_id, object_kind, object_id, result_version);
CREATE INDEX IF NOT EXISTS lms_discussion_transitions_scope_idx
  ON public.lms_discussion_transitions (tenant_id, organization_id, scope_ref, operation);
-- Compare-and-set: one state-changing transition per object version.
CREATE UNIQUE INDEX IF NOT EXISTS lms_discussion_transitions_cas_key
  ON public.lms_discussion_transitions (tenant_id, object_kind, object_id, result_version)
  WHERE state_changing;
-- One report per actor and contribution version.
CREATE UNIQUE INDEX IF NOT EXISTS lms_discussion_transitions_report_key
  ON public.lms_discussion_transitions (tenant_id, object_id, base_version, actor_id)
  WHERE operation = 'report';
ALTER TABLE public.lms_discussion_transitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_transitions_deny_direct ON public.lms_discussion_transitions;
CREATE POLICY lms_discussion_transitions_deny_direct ON public.lms_discussion_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_discussion_transitions_append_only ON public.lms_discussion_transitions;
CREATE TRIGGER lms_discussion_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_discussion_transitions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();
DROP TRIGGER IF EXISTS lms_discussion_transitions_no_truncate ON public.lms_discussion_transitions;
CREATE TRIGGER lms_discussion_transitions_no_truncate
  BEFORE TRUNCATE ON public.lms_discussion_transitions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

-- Sealed safeguarding partition -----------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_safeguarding_evidence (
  id                   uuid PRIMARY KEY,
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  contribution_id      uuid NOT NULL,
  contribution_version integer NOT NULL CHECK (contribution_version >= 1),
  transition_id        uuid NOT NULL REFERENCES public.lms_discussion_transitions(id) ON DELETE RESTRICT,
  reason               varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref         varchar(200),
  note                 varchar(5000) NOT NULL CHECK (btrim(note) <> ''),
  created_by           uuid NOT NULL,
  created_at           timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_safeguarding_evidence_transition_key UNIQUE (tenant_id, transition_id)
);
CREATE INDEX IF NOT EXISTS lms_safeguarding_evidence_contribution_idx
  ON public.lms_safeguarding_evidence (tenant_id, organization_id, contribution_id);
ALTER TABLE public.lms_safeguarding_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_safeguarding_evidence_deny_direct ON public.lms_safeguarding_evidence;
CREATE POLICY lms_safeguarding_evidence_deny_direct ON public.lms_safeguarding_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_safeguarding_evidence_append_only ON public.lms_safeguarding_evidence;
CREATE TRIGGER lms_safeguarding_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.lms_safeguarding_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();
DROP TRIGGER IF EXISTS lms_safeguarding_evidence_no_truncate ON public.lms_safeguarding_evidence;
CREATE TRIGGER lms_safeguarding_evidence_no_truncate
  BEFORE TRUNCATE ON public.lms_safeguarding_evidence
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

-- Author corrections (bodies may be redacted only by an approved plan) --------
CREATE TABLE IF NOT EXISTS public.lms_discussion_corrections (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  contribution_id    uuid NOT NULL,
  version            integer NOT NULL CHECK (version >= 2),
  supersedes_version integer NOT NULL CHECK (supersedes_version = version - 1),
  transition_id      uuid NOT NULL REFERENCES public.lms_discussion_transitions(id) ON DELETE RESTRICT,
  body               varchar(5000) NOT NULL,
  created_by         uuid NOT NULL,
  created_at         timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_discussion_corrections_version_key UNIQUE (tenant_id, organization_id, contribution_id, version)
);
ALTER TABLE public.lms_discussion_corrections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_corrections_deny_direct ON public.lms_discussion_corrections;
CREATE POLICY lms_discussion_corrections_deny_direct ON public.lms_discussion_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_discussion_corrections_no_delete ON public.lms_discussion_corrections;
CREATE TRIGGER lms_discussion_corrections_no_delete
  BEFORE DELETE ON public.lms_discussion_corrections
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();
DROP TRIGGER IF EXISTS lms_discussion_corrections_no_truncate ON public.lms_discussion_corrections;
CREATE TRIGGER lms_discussion_corrections_no_truncate
  BEFORE TRUNCATE ON public.lms_discussion_corrections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

-- Signed discussion policy (LB-07 Option A; values come only from the school) --
CREATE TABLE IF NOT EXISTS public.lms_discussion_policy_versions (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id              uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version                      integer NOT NULL CHECK (version >= 1),
  appeal_window_days           integer CHECK (appeal_window_days IS NULL OR appeal_window_days >= 1),
  quarantine_hides_descendants boolean,
  signed_by                    uuid,
  signed_at                    timestamptz(6),
  created_at                   timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_discussion_policy_versions_signed CHECK ((signed_at IS NULL) = (signed_by IS NULL)),
  CONSTRAINT lms_discussion_policy_versions_version_key UNIQUE (tenant_id, organization_id, version)
);
ALTER TABLE public.lms_discussion_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_policy_versions_deny_direct ON public.lms_discussion_policy_versions;
CREATE POLICY lms_discussion_policy_versions_deny_direct ON public.lms_discussion_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Holds -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_discussion_holds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  contribution_id uuid NOT NULL,
  hold_ref        varchar(200) NOT NULL CHECK (btrim(hold_ref) <> ''),
  created_by      uuid NOT NULL,
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  released_at     timestamptz(6)
);
CREATE INDEX IF NOT EXISTS lms_discussion_holds_contribution_idx
  ON public.lms_discussion_holds (tenant_id, organization_id, contribution_id);
ALTER TABLE public.lms_discussion_holds ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_holds_deny_direct ON public.lms_discussion_holds;
CREATE POLICY lms_discussion_holds_deny_direct ON public.lms_discussion_holds
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Retention plans, items and outcomes ------------------------------------------
CREATE TABLE IF NOT EXISTS public.lms_discussion_retention_plans (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  purpose         varchar(40) NOT NULL,
  policy_ref      varchar(200),
  status          varchar(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','executed')),
  approved_by     uuid,
  approved_at     timestamptz(6),
  executed_at     timestamptz(6),
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_discussion_retention_plans_approval CHECK (
    status = 'draft' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL AND policy_ref IS NOT NULL)),
  CONSTRAINT lms_discussion_retention_plans_scope_key UNIQUE (tenant_id, organization_id, id)
);
ALTER TABLE public.lms_discussion_retention_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_retention_plans_deny_direct ON public.lms_discussion_retention_plans;
CREATE POLICY lms_discussion_retention_plans_deny_direct ON public.lms_discussion_retention_plans
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.lms_discussion_retention_plan_items (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  plan_id         uuid NOT NULL REFERENCES public.lms_discussion_retention_plans(id) ON DELETE RESTRICT,
  item_kind       varchar(30) NOT NULL CHECK (item_kind IN ('contribution','safeguarding_evidence')),
  contribution_id uuid NOT NULL,
  CONSTRAINT lms_discussion_retention_plan_items_scope_fk FOREIGN KEY (tenant_id, organization_id, plan_id)
    REFERENCES public.lms_discussion_retention_plans (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS lms_discussion_retention_plan_items_plan_idx
  ON public.lms_discussion_retention_plan_items (tenant_id, organization_id, plan_id);
ALTER TABLE public.lms_discussion_retention_plan_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_discussion_retention_plan_items_deny_direct ON public.lms_discussion_retention_plan_items;
CREATE POLICY lms_discussion_retention_plan_items_deny_direct ON public.lms_discussion_retention_plan_items
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.lms_retention_outcomes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan_id          uuid NOT NULL REFERENCES public.lms_discussion_retention_plans(id) ON DELETE RESTRICT,
  plan_item_id     uuid NOT NULL REFERENCES public.lms_discussion_retention_plan_items(id) ON DELETE RESTRICT,
  contribution_id  uuid NOT NULL,
  outcome          varchar(20) NOT NULL CHECK (outcome IN ('completed','excepted')),
  exception_reason varchar(40),
  executed_by      uuid NOT NULL,
  intent_id        uuid NOT NULL,
  created_at       timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_retention_outcomes_reason CHECK ((outcome = 'excepted') = (exception_reason IS NOT NULL)),
  CONSTRAINT lms_retention_outcomes_item_key UNIQUE (tenant_id, plan_item_id)
);
CREATE INDEX IF NOT EXISTS lms_retention_outcomes_contribution_idx
  ON public.lms_retention_outcomes (tenant_id, organization_id, contribution_id);
ALTER TABLE public.lms_retention_outcomes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_retention_outcomes_deny_direct ON public.lms_retention_outcomes;
CREATE POLICY lms_retention_outcomes_deny_direct ON public.lms_retention_outcomes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_retention_outcomes_append_only ON public.lms_retention_outcomes;
CREATE TRIGGER lms_retention_outcomes_append_only
  BEFORE UPDATE OR DELETE ON public.lms_retention_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

-- Prerequisite graph versions (acyclic, immutable) -----------------------------
CREATE OR REPLACE FUNCTION public.bp_lms_prerequisite_acyclic_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    WITH RECURSIVE e AS (
      SELECT (x->>'module_id')::uuid AS m, (x->>'requires_module_id')::uuid AS r
      FROM jsonb_array_elements(NEW.edges) AS x
    ), walk(start_m, cur) AS (
      SELECT m, r FROM e
      UNION
      SELECT w.start_m, e.r FROM walk w JOIN e ON e.m = w.cur
    )
    SELECT 1 FROM walk WHERE start_m = cur
  ) THEN
    RAISE EXCEPTION 'prerequisite graph contains a cycle' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.lms_prerequisite_graph_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id       uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  version         integer NOT NULL CHECK (version >= 1),
  edges           jsonb NOT NULL CHECK (jsonb_typeof(edges) = 'array'),
  intent_id       uuid NOT NULL,
  request_digest  varchar(64) NOT NULL,
  created_by      uuid NOT NULL,
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_prerequisite_graph_versions_version_key UNIQUE (tenant_id, organization_id, course_id, version),
  CONSTRAINT lms_prerequisite_graph_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.lms_prerequisite_graph_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_prerequisite_graph_versions_deny_direct ON public.lms_prerequisite_graph_versions;
CREATE POLICY lms_prerequisite_graph_versions_deny_direct ON public.lms_prerequisite_graph_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_prerequisite_graph_versions_acyclic ON public.lms_prerequisite_graph_versions;
CREATE TRIGGER lms_prerequisite_graph_versions_acyclic
  BEFORE INSERT ON public.lms_prerequisite_graph_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_prerequisite_acyclic_guard();
DROP TRIGGER IF EXISTS lms_prerequisite_graph_versions_append_only ON public.lms_prerequisite_graph_versions;
CREATE TRIGGER lms_prerequisite_graph_versions_append_only
  BEFORE UPDATE OR DELETE ON public.lms_prerequisite_graph_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

-- Completion evidence (authoritative; revocation is the only update) -----------
CREATE TABLE IF NOT EXISTS public.lms_completion_evidence (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id        uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  module_id        uuid NOT NULL REFERENCES public.course_units(id) ON DELETE RESTRICT,
  learner_id       uuid NOT NULL,
  evidence_version integer NOT NULL CHECK (evidence_version >= 1),
  source           varchar(40) NOT NULL,
  revoked_at       timestamptz(6),
  created_at       timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_completion_evidence_version_key
    UNIQUE (tenant_id, organization_id, course_id, learner_id, module_id, evidence_version)
);
ALTER TABLE public.lms_completion_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_completion_evidence_deny_direct ON public.lms_completion_evidence;
CREATE POLICY lms_completion_evidence_deny_direct ON public.lms_completion_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Unlock overrides (reasoned, append-only history) ------------------------------
CREATE TABLE IF NOT EXISTS public.lms_unlock_overrides (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  course_id         uuid NOT NULL REFERENCES public.courses(id) ON DELETE RESTRICT,
  module_id         uuid NOT NULL REFERENCES public.course_units(id) ON DELETE RESTRICT,
  learner_id        uuid,
  kind              varchar(20) NOT NULL CHECK (kind IN ('prerequisite','completion')),
  corrected_version integer NOT NULL CHECK (corrected_version >= 1),
  reason            varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  actor_id          uuid NOT NULL,
  supersedes_id     uuid REFERENCES public.lms_unlock_overrides(id) ON DELETE RESTRICT,
  intent_id         uuid NOT NULL,
  request_digest    varchar(64) NOT NULL,
  created_at        timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT lms_unlock_overrides_learner CHECK ((kind = 'completion') = (learner_id IS NOT NULL)),
  CONSTRAINT lms_unlock_overrides_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS lms_unlock_overrides_module_idx
  ON public.lms_unlock_overrides (tenant_id, organization_id, course_id, module_id);
ALTER TABLE public.lms_unlock_overrides ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS lms_unlock_overrides_deny_direct ON public.lms_unlock_overrides;
CREATE POLICY lms_unlock_overrides_deny_direct ON public.lms_unlock_overrides
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS lms_unlock_overrides_append_only ON public.lms_unlock_overrides;
CREATE TRIGGER lms_unlock_overrides_append_only
  BEFORE UPDATE OR DELETE ON public.lms_unlock_overrides
  FOR EACH ROW EXECUTE FUNCTION public.bp_lms_discussion_append_only_guard();

COMMIT;
