-- Feature 95 (BPB-WORKFLOW-FILES-OFFLINE-JOBS): durable job leases, gate
-- decisions, versioned schedule policies/runs and versioned retention.
--
-- Expand-only: every new job_queue column is nullable, so the previous worker
-- version stays safe against this schema (reversible until the unfenced code
-- paths are removed). Rows `processing` at cutover have no lease and are
-- recovered by the reaper's legacy locked_at cutoff (backfill by expiry).
--
-- Closed catalogue classes (no tenant_id, server-derived scope, platform
-- control plane only, no school content): job_schedule_policies,
-- job_schedule_runs (scope_tenant_id names the scope; NULL = global),
-- job_retention_policies. job_gate_decisions carries tenant_id and the leaf
-- organization_id of the job it decided (NULL tenant only for catalogued
-- global jobs). Browser roles get no grants: RLS on + explicit deny policies.

BEGIN;

-- ---------------------------------------------------------------------------
-- job_queue: lease, effect identity, gate state and scope columns (FR-002..FR-005)
-- ---------------------------------------------------------------------------
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS lease_token uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS claimed_by text;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS dedupe_key text;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS effect_id uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS effect_state text;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS gate_state text;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS actor_user_id uuid;
ALTER TABLE public.job_queue ADD COLUMN IF NOT EXISTS schedule_run_id uuid;

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_status_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_status_check
  CHECK (status IN ('pending', 'processing', 'dispatching', 'completed', 'failed', 'blocked', 'cancelled'));

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_effect_state_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_effect_state_check
  CHECK (effect_state IS NULL OR effect_state IN ('none', 'dispatched', 'indeterminate', 'reconciled'));

-- A leaf-school job always carries its tenant (NULL organization is never a wildcard).
ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_school_requires_tenant_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_school_requires_tenant_check
  CHECK (organization_id IS NULL OR tenant_id IS NOT NULL);

-- A live lease has both its token and its expiry.
ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_lease_pair_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_lease_pair_check
  CHECK ((lease_token IS NULL) = (lease_expires_at IS NULL));

CREATE UNIQUE INDEX IF NOT EXISTS uq_job_queue_queue_dedupe_key
  ON public.job_queue (queue, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_queue_status_lease_expires
  ON public.job_queue (status, lease_expires_at);
CREATE INDEX IF NOT EXISTS idx_job_queue_effect_state
  ON public.job_queue (effect_state) WHERE effect_state = 'indeterminate';
CREATE INDEX IF NOT EXISTS idx_job_queue_schedule_run
  ON public.job_queue (schedule_run_id) WHERE schedule_run_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_job_queue_tenant_org_status
  ON public.job_queue (tenant_id, organization_id, status);

-- ---------------------------------------------------------------------------
-- job_gate_decisions: recorded pre-effect gate results (FR-004)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_gate_decisions (
  id              uuid        NOT NULL DEFAULT gen_random_uuid(),
  job_id          uuid        NOT NULL,
  tenant_id       uuid,
  organization_id uuid,
  queue           text        NOT NULL,
  gate            text        NOT NULL,
  reason_class    text        NOT NULL,
  open            boolean     NOT NULL,
  decided_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT job_gate_decisions_pkey PRIMARY KEY (id),
  CONSTRAINT job_gate_decisions_gate_check
    CHECK (gate IN ('profile', 'authorization', 'entitlement', 'provider')),
  CONSTRAINT job_gate_decisions_school_requires_tenant_check
    CHECK (organization_id IS NULL OR tenant_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_job_gate_decisions_tenant_job
  ON public.job_gate_decisions (tenant_id, job_id);

-- ---------------------------------------------------------------------------
-- job_schedule_policies: append-only versioned policy (FR-007, FR-010)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_schedule_policies (
  id                       uuid         NOT NULL DEFAULT gen_random_uuid(),
  policy_key               varchar(64)  NOT NULL,
  version                  integer      NOT NULL,
  timezone                 varchar(64)  NOT NULL,
  calendar_ref             varchar(128),
  local_times              text[]       NOT NULL DEFAULT '{}',
  weekdays                 integer[]    NOT NULL DEFAULT '{}',
  gap_rule                 varchar(16)  NOT NULL,
  repeated_hour_rule       varchar(16)  NOT NULL,
  misfire_rule             varchar(32)  NOT NULL,
  misfire_grace_seconds    integer      NOT NULL,
  overlap_rule             varchar(16)  NOT NULL,
  max_work                 integer      NOT NULL,
  fairness_rule            varchar(32)  NOT NULL,
  tenant_share_percent     integer,
  starvation_bound_seconds integer,
  target_queue             varchar(32),
  target_job_name          varchar(64),
  enabled                  boolean      NOT NULL,
  effective_at             timestamptz  NOT NULL,
  reason                   varchar(500) NOT NULL,
  supersedes               uuid,
  intent_id                uuid         NOT NULL,
  request_digest           char(64)     NOT NULL,
  created_by               uuid         NOT NULL,
  created_at               timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT job_schedule_policies_pkey PRIMARY KEY (id),
  CONSTRAINT uq_job_schedule_policies_key_version UNIQUE (policy_key, version),
  CONSTRAINT uq_job_schedule_policies_intent UNIQUE (intent_id),
  CONSTRAINT job_schedule_policies_version_check CHECK (version >= 1),
  CONSTRAINT job_schedule_policies_gap_rule_check CHECK (gap_rule IN ('shift_forward', 'skip')),
  CONSTRAINT job_schedule_policies_repeated_rule_check CHECK (repeated_hour_rule IN ('first', 'second')),
  CONSTRAINT job_schedule_policies_misfire_rule_check CHECK (misfire_rule IN ('skip_and_record', 'catch_up_one')),
  CONSTRAINT job_schedule_policies_overlap_rule_check CHECK (overlap_rule IN ('forbid', 'allow')),
  CONSTRAINT job_schedule_policies_fairness_rule_check CHECK (fairness_rule IN ('none', 'tenant_share')),
  CONSTRAINT job_schedule_policies_max_work_check CHECK (max_work BETWEEN 1 AND 10000),
  CONSTRAINT job_schedule_policies_share_check
    CHECK (tenant_share_percent IS NULL OR tenant_share_percent BETWEEN 1 AND 100),
  CONSTRAINT job_schedule_policies_grace_check CHECK (misfire_grace_seconds BETWEEN 0 AND 86400),
  CONSTRAINT job_schedule_policies_supersedes_fkey
    FOREIGN KEY (supersedes) REFERENCES public.job_schedule_policies (id)
);
CREATE INDEX IF NOT EXISTS idx_job_schedule_policies_key_effective
  ON public.job_schedule_policies (policy_key, effective_at);

-- Append-only: no UPDATE or DELETE, for any role.
CREATE OR REPLACE FUNCTION public.job_schedule_policies_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'job_schedule_policies is append-only';
END;
$$;
DROP TRIGGER IF EXISTS trg_job_schedule_policies_append_only ON public.job_schedule_policies;
CREATE TRIGGER trg_job_schedule_policies_append_only
  BEFORE UPDATE OR DELETE ON public.job_schedule_policies
  FOR EACH ROW EXECUTE FUNCTION public.job_schedule_policies_append_only();

-- ---------------------------------------------------------------------------
-- job_schedule_runs: one run per logical fire key (FR-008)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_schedule_runs (
  id              uuid         NOT NULL DEFAULT gen_random_uuid(),
  policy_id       uuid         NOT NULL,
  policy_key      varchar(64)  NOT NULL,
  policy_version  integer      NOT NULL,
  scope_tenant_id uuid,
  scope_key       uuid         NOT NULL,
  logical_fire_at timestamptz  NOT NULL,
  local_key       varchar(32)  NOT NULL,
  status          varchar(16)  NOT NULL,
  skip_reason     varchar(32),
  job_id          uuid,
  work_count      integer      NOT NULL DEFAULT 0,
  started_at      timestamptz,
  finished_at     timestamptz,
  created_at      timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT job_schedule_runs_pkey PRIMARY KEY (id),
  CONSTRAINT uq_job_schedule_runs_fire_key
    UNIQUE (policy_key, policy_version, scope_key, logical_fire_at),
  CONSTRAINT job_schedule_runs_status_check
    CHECK (status IN ('running', 'completed', 'failed', 'skipped', 'cancelled')),
  CONSTRAINT job_schedule_runs_scope_key_check
    CHECK (scope_key = COALESCE(scope_tenant_id, '00000000-0000-0000-0000-000000000000'::uuid)),
  CONSTRAINT job_schedule_runs_policy_fkey
    FOREIGN KEY (policy_id) REFERENCES public.job_schedule_policies (id)
);
CREATE INDEX IF NOT EXISTS idx_job_schedule_runs_policy_fire
  ON public.job_schedule_runs (policy_key, logical_fire_at DESC);
CREATE INDEX IF NOT EXISTS idx_job_schedule_runs_status
  ON public.job_schedule_runs (status);

-- ---------------------------------------------------------------------------
-- job_retention_policies: versioned per-queue retention (FR-012, LB-08)
-- No row is seeded: periods are set by counsel's matrix, never defaulted here.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.job_retention_policies (
  id                       uuid         NOT NULL DEFAULT gen_random_uuid(),
  queue                    varchar(32)  NOT NULL,
  version                  integer      NOT NULL,
  completed_retention_days integer      NOT NULL,
  terminal_retention_days  integer      NOT NULL,
  effective_at             timestamptz  NOT NULL,
  reason                   varchar(500) NOT NULL,
  created_by               uuid         NOT NULL,
  created_at               timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT job_retention_policies_pkey PRIMARY KEY (id),
  CONSTRAINT uq_job_retention_policies_queue_version UNIQUE (queue, version),
  CONSTRAINT job_retention_policies_days_check
    CHECK (completed_retention_days >= 1 AND terminal_retention_days >= 1)
);

-- ---------------------------------------------------------------------------
-- RLS: enabled with explicit deny for browser roles (backend bypasses RLS)
-- ---------------------------------------------------------------------------
ALTER TABLE public.job_gate_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_gate_decisions_deny_direct ON public.job_gate_decisions;
CREATE POLICY job_gate_decisions_deny_direct ON public.job_gate_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.job_schedule_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_schedule_policies_deny_direct ON public.job_schedule_policies;
CREATE POLICY job_schedule_policies_deny_direct ON public.job_schedule_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.job_schedule_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_schedule_runs_deny_direct ON public.job_schedule_runs;
CREATE POLICY job_schedule_runs_deny_direct ON public.job_schedule_runs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.job_retention_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_retention_policies_deny_direct ON public.job_retention_policies;
CREATE POLICY job_retention_policies_deny_direct ON public.job_retention_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.job_gate_decisions FROM anon, authenticated;
REVOKE ALL ON public.job_schedule_policies FROM anon, authenticated;
REVOKE ALL ON public.job_schedule_runs FROM anon, authenticated;
REVOKE ALL ON public.job_retention_policies FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.job_schedule_policies_append_only() FROM PUBLIC, anon, authenticated;

COMMIT;
