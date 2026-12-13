-- ====================================================================
-- ADR-007 (Proposed) signed operation-level release authority: durable
-- control plane (sections 5-7; RELEASE-AUTH-AC-003; INV-AUTHZ-042).
--
--   release_authority_manifests          admitted manifests + immutable receipts
--   release_authority_audit              append-only transition/admission audit
--   release_authority_fences             per-target monotonic profile generation
--   release_authority_activations        exact ADR state machine, CAS row_version
--   release_authority_cohort_assignments server-owned staged cohort assignment
--
-- Scope classes (scripts/check-migration-review.mjs):
--   release_authority_manifests   CONTROL_PLANE  owner: release authority; backend admission only, no tenant route
--   release_authority_audit       CONTROL_PLANE  owner: release authority; backend admission/transition only
--   release_authority_fences      CONTROL_PLANE  owner: release authority; backend transition only
--   release_authority_activations CONTROL_PLANE  owner: release authority; backend transition only
-- history: release_authority_audit, release_authority_cohort_assignments
--
-- Restore path: every object is new and additive; nothing existing is altered.
-- Forward recovery is a new migration; the tables are append-only/fenced, so
-- a bad row is superseded by a later audited transition, never edited.
--
-- Catalogue class of the first four tables: PLATFORM_CONTROL_PLANE (closed
-- class, scripts/migration-rls-control-plane-allowlist.json). They carry no
-- tenant_id because a release profile is scoped by the server-derived
-- deployment-target key (Vercel project/environment or self-hosted instance,
-- ADR-009); only the backend writes them. Cohort assignments are tenant-scoped
-- and carry tenant_id. anon/authenticated have no authority on any of them.
--
-- A transition is committed only together with its audit row and a +1 bump of
-- the target's fence generation in the SAME transaction: the activation guard
-- requires an audit row whose generation equals the current fence generation,
-- and the fence guard permits only +1 steps with a non-decreasing clock.
-- Nothing here enables a profile; ADR-007 stays Proposed (AC-012 owner gate).
-- ====================================================================

-- The exact ADR-007 section 5 edge table. Keep identical to
-- RELEASE_ACTIVATION_EDGES in backend/src/release-activation/release-activation-states.ts
-- (asserted by backend/src/release-authority/release-auth-ac-003.state-machine.spec.ts).
CREATE OR REPLACE FUNCTION public.bp_release_authority_allowed_edge(from_state text, to_state text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE from_state
    WHEN 'DISABLED'  THEN to_state IN ('STAGED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    WHEN 'STAGED'    THEN to_state IN ('ENABLED', 'DISABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    WHEN 'ENABLED'   THEN to_state IN ('SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    WHEN 'SUSPENDED' THEN to_state IN ('ENABLED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.bp_release_authority_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'release_authority.append_only:%', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END;
$$;

-- ---------------------------------------------------------------------------
-- Admitted manifests (immutable)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_manifests (
  manifest_digest           text PRIMARY KEY CHECK (manifest_digest ~ '^sha256:[0-9a-f]{64}$'),
  kind                      text NOT NULL CHECK (kind IN ('ARTIFACT', 'PROFILE')),
  target_key                text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  artifact_manifest_digest  text REFERENCES public.release_authority_manifests (manifest_digest) ON DELETE RESTRICT,
  sequence                  bigint,
  cohort_id                 text CHECK (cohort_id IS NULL OR char_length(cohort_id) BETWEEN 1 AND 160),
  cohort_revision           integer,
  effective_from            timestamptz,
  effective_to              timestamptz,
  enabled_operations        text[] NOT NULL DEFAULT '{}',
  manifest_bytes            text NOT NULL CHECK (char_length(manifest_bytes) BETWEEN 2 AND 1048576),
  receipt                   jsonb NOT NULL,
  receipt_digest            text NOT NULL UNIQUE CHECK (receipt_digest ~ '^sha256:[0-9a-f]{64}$'),
  policy_digest             text NOT NULL CHECK (policy_digest ~ '^sha256:[0-9a-f]{64}$'),
  admitted_at               timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_authority_manifests_kind_shape CHECK (
    (kind = 'ARTIFACT' AND artifact_manifest_digest IS NULL AND sequence IS NULL
       AND cohort_id IS NULL AND cohort_revision IS NULL
       AND effective_from IS NULL AND effective_to IS NULL
       AND cardinality(enabled_operations) = 0)
    OR (kind = 'PROFILE' AND artifact_manifest_digest IS NOT NULL AND sequence >= 1
       AND effective_from IS NOT NULL AND effective_to IS NOT NULL
       AND effective_from < effective_to
       AND cardinality(enabled_operations) > 0
       AND ((cohort_id IS NULL AND cohort_revision IS NULL)
            OR (cohort_id IS NOT NULL AND cohort_revision >= 1)))
  ),
  -- Anti-rollback: one profile per (target, sequence).
  CONSTRAINT release_authority_manifests_target_sequence_key UNIQUE (target_key, sequence)
);

DROP TRIGGER IF EXISTS release_authority_manifests_immutable ON public.release_authority_manifests;
CREATE TRIGGER release_authority_manifests_immutable
  BEFORE UPDATE OR DELETE ON public.release_authority_manifests
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_append_only();
DROP TRIGGER IF EXISTS release_authority_manifests_no_truncate ON public.release_authority_manifests;
CREATE TRIGGER release_authority_manifests_no_truncate
  BEFORE TRUNCATE ON public.release_authority_manifests
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- ---------------------------------------------------------------------------
-- Append-only audit (one row per intent; effect identity is server-issued)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_audit (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_key       text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  manifest_digest  text NOT NULL REFERENCES public.release_authority_manifests (manifest_digest) ON DELETE RESTRICT,
  action           text NOT NULL CHECK (action IN ('ADMIT_ARTIFACT', 'ADMIT', 'TRANSITION')),
  from_state       text,
  to_state         text NOT NULL,
  intent_id        text NOT NULL UNIQUE CHECK (char_length(intent_id) BETWEEN 1 AND 160),
  idempotency_key  text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 1 AND 200),
  request_id       text NOT NULL CHECK (char_length(request_id) BETWEEN 1 AND 160),
  effect_id        uuid NOT NULL UNIQUE,
  generation       bigint NOT NULL CHECK (generation >= 0),
  actor_ref        text NOT NULL CHECK (char_length(actor_ref) BETWEEN 1 AND 160),
  request_digest   text NOT NULL CHECK (request_digest ~ '^sha256:[0-9a-f]{64}$'),
  -- Review F4: digest of the verified owner receipt that authorized a widening edge.
  owner_receipt_digest   text CHECK (owner_receipt_digest IS NULL OR owner_receipt_digest ~ '^sha256:[0-9a-f]{64}$'),
  -- Review F5: true only when an ANTI_ROLLBACK owner receipt was verified.
  anti_rollback_approved boolean NOT NULL DEFAULT false,
  committed_at     timestamptz NOT NULL DEFAULT now(),
  -- A widening edge (DISABLED->STAGED, any ->ENABLED) carries an owner receipt.
  CONSTRAINT release_authority_audit_widening_receipt CHECK (
    NOT (action = 'TRANSITION' AND (to_state = 'ENABLED' OR (from_state = 'DISABLED' AND to_state = 'STAGED')))
    OR owner_receipt_digest IS NOT NULL),
  CONSTRAINT release_authority_audit_anti_rollback_receipt CHECK (
    NOT anti_rollback_approved OR (owner_receipt_digest IS NOT NULL AND to_state = 'ENABLED')),
  CONSTRAINT release_authority_audit_shape CHECK (
    (action = 'ADMIT_ARTIFACT' AND from_state IS NULL AND to_state = 'ADMITTED')
    OR (action = 'ADMIT' AND from_state IS NULL AND to_state = 'DISABLED')
    OR (action = 'TRANSITION' AND from_state IS NOT NULL
        AND public.bp_release_authority_allowed_edge(from_state, to_state))
  )
);
CREATE INDEX IF NOT EXISTS release_authority_audit_manifest_idx
  ON public.release_authority_audit (manifest_digest, committed_at DESC);

DROP TRIGGER IF EXISTS release_authority_audit_append_only ON public.release_authority_audit;
CREATE TRIGGER release_authority_audit_append_only
  BEFORE UPDATE OR DELETE ON public.release_authority_audit
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_append_only();
DROP TRIGGER IF EXISTS release_authority_audit_no_truncate ON public.release_authority_audit;
CREATE TRIGGER release_authority_audit_no_truncate
  BEFORE TRUNCATE ON public.release_authority_audit
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- ---------------------------------------------------------------------------
-- Per-target monotonic fence (ADR-007 section 7)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_fences (
  target_key          text PRIMARY KEY CHECK (char_length(target_key) BETWEEN 1 AND 200),
  generation          bigint NOT NULL CHECK (generation >= 0),
  last_transition_at  timestamptz NOT NULL,
  -- Review F5: highest manifest sequence ever ENABLED for the target (non-decreasing).
  max_enabled_sequence bigint NOT NULL DEFAULT 0 CHECK (max_enabled_sequence >= 0),
  -- Review F9: the transaction that last advanced the fence (one step per transaction).
  last_xact           text
);

CREATE OR REPLACE FUNCTION public.bp_release_authority_fence_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'release_authority.fence_no_delete' USING ERRCODE = 'check_violation';
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.generation <> 0 OR NEW.max_enabled_sequence <> 0 THEN
      RAISE EXCEPTION 'release_authority.fence_must_start_at_zero' USING ERRCODE = 'check_violation';
    END IF;
    NEW.last_xact := NULL;
  ELSE
    IF OLD.last_xact IS NOT DISTINCT FROM pg_catalog.pg_current_xact_id()::text THEN
      RAISE EXCEPTION 'release_authority.fence_one_step_per_transaction' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.max_enabled_sequence < OLD.max_enabled_sequence THEN
      RAISE EXCEPTION 'release_authority.max_enabled_sequence_decreased' USING ERRCODE = 'check_violation';
    END IF;
    NEW.last_xact := pg_catalog.pg_current_xact_id()::text;
    IF NEW.target_key <> OLD.target_key OR NEW.generation <> OLD.generation + 1 THEN
      RAISE EXCEPTION 'release_authority.fence_not_monotonic' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.last_transition_at < OLD.last_transition_at THEN
      RAISE EXCEPTION 'release_authority.clock_rollback' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_fences_guard ON public.release_authority_fences;
CREATE TRIGGER release_authority_fences_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_authority_fences
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_fence_guard();
DROP TRIGGER IF EXISTS release_authority_fences_no_truncate ON public.release_authority_fences;
CREATE TRIGGER release_authority_fences_no_truncate
  BEFORE TRUNCATE ON public.release_authority_fences
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- ---------------------------------------------------------------------------
-- Activations: exact state machine, CAS on row_version, receipt + fence bound
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_activations (
  manifest_digest  text PRIMARY KEY REFERENCES public.release_authority_manifests (manifest_digest) ON DELETE RESTRICT,
  target_key       text NOT NULL,
  cohort_id        text,
  state            text NOT NULL CHECK (state IN
                     ('DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED', 'REVOKED', 'EXPIRED', 'SUPERSEDED')),
  row_version      integer NOT NULL CHECK (row_version >= 1),
  last_audit_id    uuid NOT NULL REFERENCES public.release_authority_audit (id) ON DELETE RESTRICT,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  -- A cohort manifest is selectable only while STAGED; ENABLED is the
  -- cohort-free baseline tier (ADR-007 section 6).
  CONSTRAINT release_authority_activations_enabled_is_baseline CHECK (
    cohort_id IS NULL OR state NOT IN ('ENABLED', 'SUSPENDED'))
);

-- Selector exclusion: at most one serving baseline per target and at most one
-- staged manifest per (target, cohort), so overlapping selection cannot commit.
CREATE UNIQUE INDEX IF NOT EXISTS release_authority_activations_one_baseline_key
  ON public.release_authority_activations (target_key)
  WHERE cohort_id IS NULL AND state IN ('ENABLED', 'SUSPENDED');
CREATE UNIQUE INDEX IF NOT EXISTS release_authority_activations_one_staged_cohort_key
  ON public.release_authority_activations (target_key, cohort_id)
  WHERE cohort_id IS NOT NULL AND state = 'STAGED';

CREATE OR REPLACE FUNCTION public.bp_release_authority_activation_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  a public.release_authority_audit%ROWTYPE;
  m public.release_authority_manifests%ROWTYPE;
  fence_generation bigint;
  prior_state text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'release_authority.activation_no_delete' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO a FROM public.release_authority_audit WHERE id = NEW.last_audit_id;
  IF NOT FOUND OR a.manifest_digest <> NEW.manifest_digest OR a.to_state <> NEW.state
     OR a.target_key <> NEW.target_key THEN
    RAISE EXCEPTION 'release_authority.audit_mismatch' USING ERRCODE = 'check_violation';
  END IF;
  SELECT generation INTO fence_generation FROM public.release_authority_fences
    WHERE target_key = NEW.target_key;
  IF fence_generation IS NULL OR a.generation <> fence_generation THEN
    RAISE EXCEPTION 'release_authority.fence_not_committed' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT * INTO m FROM public.release_authority_manifests WHERE manifest_digest = NEW.manifest_digest;
    IF NOT FOUND OR m.kind <> 'PROFILE' OR m.target_key <> NEW.target_key
       OR m.cohort_id IS DISTINCT FROM NEW.cohort_id THEN
      RAISE EXCEPTION 'release_authority.manifest_mismatch' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.state <> 'DISABLED' OR NEW.row_version <> 1 OR a.action <> 'ADMIT' THEN
      RAISE EXCEPTION 'release_authority.admitted_begins_disabled' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  prior_state := OLD.state;
  IF NEW.manifest_digest <> OLD.manifest_digest OR NEW.target_key <> OLD.target_key
     OR NEW.cohort_id IS DISTINCT FROM OLD.cohort_id THEN
    RAISE EXCEPTION 'release_authority.identity_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.row_version <> OLD.row_version + 1 OR NEW.last_audit_id = OLD.last_audit_id THEN
    RAISE EXCEPTION 'release_authority.cas_receipt_required' USING ERRCODE = 'check_violation';
  END IF;
  -- The fence row must have been advanced by THIS transaction (the +1 step
  -- itself is enforced by the fence guard), so a transition can never commit
  -- under a fence generation another transition already acknowledged.
  IF NOT EXISTS (
    SELECT 1 FROM public.release_authority_fences
    WHERE target_key = NEW.target_key AND last_xact = pg_catalog.pg_current_xact_id()::text
  ) THEN
    RAISE EXCEPTION 'release_authority.fence_not_committed' USING ERRCODE = 'check_violation';
  END IF;
  IF a.action <> 'TRANSITION' OR a.from_state <> prior_state
     OR NOT public.bp_release_authority_allowed_edge(prior_state, NEW.state) THEN
    RAISE EXCEPTION 'release_authority.forbidden_edge:%->%', prior_state, NEW.state
      USING ERRCODE = 'check_violation';
  END IF;
  -- Review F5 anti-rollback from durable state: an ENABLED manifest's sequence
  -- must be the target's highest ever enabled (the same transaction raised the
  -- fence maximum to it), unless an ANTI_ROLLBACK owner receipt was verified.
  IF NEW.state = 'ENABLED' AND NOT a.anti_rollback_approved THEN
    SELECT * INTO m FROM public.release_authority_manifests WHERE manifest_digest = NEW.manifest_digest;
    IF NOT EXISTS (
      SELECT 1 FROM public.release_authority_fences
      WHERE target_key = NEW.target_key AND max_enabled_sequence = m.sequence
    ) THEN
      RAISE EXCEPTION 'release_authority.sequence_rollback' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_activations_guard ON public.release_authority_activations;
CREATE TRIGGER release_authority_activations_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_authority_activations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_activation_guard();
DROP TRIGGER IF EXISTS release_authority_activations_no_truncate ON public.release_authority_activations;
CREATE TRIGGER release_authority_activations_no_truncate
  BEFORE TRUNCATE ON public.release_authority_activations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- Every audit row must be the committed receipt of the activation it names:
-- checked at COMMIT, so an audit/fence write whose CAS update matched no row
-- (a concurrent loser) or a partial persistence rolls back as a whole.
CREATE OR REPLACE FUNCTION public.bp_release_authority_audit_applied()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.action = 'ADMIT_ARTIFACT' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.release_authority_manifests
      WHERE manifest_digest = NEW.manifest_digest AND kind = 'ARTIFACT' AND target_key = NEW.target_key
    ) THEN
      RAISE EXCEPTION 'release_authority.audit_not_applied' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NULL;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.release_authority_activations
    WHERE manifest_digest = NEW.manifest_digest AND last_audit_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'release_authority.audit_not_applied' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

-- Review F9: every admitted manifest (artifact or profile) is auditable: its
-- admission audit row must exist when the admitting transaction commits.
CREATE OR REPLACE FUNCTION public.bp_release_authority_manifest_audited()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.release_authority_audit
    WHERE manifest_digest = NEW.manifest_digest AND target_key = NEW.target_key
      AND action = CASE NEW.kind WHEN 'ARTIFACT' THEN 'ADMIT_ARTIFACT' ELSE 'ADMIT' END
  ) THEN
    RAISE EXCEPTION 'release_authority.admission_not_audited' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_manifests_audited ON public.release_authority_manifests;
CREATE CONSTRAINT TRIGGER release_authority_manifests_audited
  AFTER INSERT ON public.release_authority_manifests
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_manifest_audited();

DROP TRIGGER IF EXISTS release_authority_audit_applied ON public.release_authority_audit;
CREATE CONSTRAINT TRIGGER release_authority_audit_applied
  AFTER INSERT ON public.release_authority_audit
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_audit_applied();

-- ---------------------------------------------------------------------------
-- Server-owned cohort assignments (tenant-scoped; never caller-chosen)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_cohort_assignments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_key      text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  tenant_id       uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  school_id       uuid REFERENCES public.organizations (id) ON DELETE CASCADE,
  -- NULL cohort_id is an explicit unassignment. Rows are append-only: a newer
  -- row (higher generation) for the same scope replaces an older one.
  cohort_id       text CHECK (cohort_id IS NULL OR char_length(cohort_id) BETWEEN 1 AND 160),
  revision        integer NOT NULL CHECK (revision >= 1),
  generation      bigint NOT NULL CHECK (generation >= 1),
  effective_from  timestamptz NOT NULL,
  effective_to    timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_authority_cohort_assignments_window CHECK (effective_from < effective_to)
);
CREATE INDEX IF NOT EXISTS release_authority_cohort_assignments_scope_idx
  ON public.release_authority_cohort_assignments (tenant_id, target_key, school_id, generation DESC);

-- Review F9: an assignment changes selection, so it is versioned by a fence
-- step taken in the same transaction and can never be rewritten.
CREATE OR REPLACE FUNCTION public.bp_release_authority_cohort_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'release_authority.append_only:%', TG_TABLE_NAME USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.release_authority_fences
    WHERE target_key = NEW.target_key AND generation = NEW.generation
      AND last_xact = pg_catalog.pg_current_xact_id()::text
  ) THEN
    RAISE EXCEPTION 'release_authority.fence_not_committed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_cohort_assignments_guard ON public.release_authority_cohort_assignments;
CREATE TRIGGER release_authority_cohort_assignments_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_authority_cohort_assignments
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_cohort_guard();
DROP TRIGGER IF EXISTS release_authority_cohort_assignments_no_truncate ON public.release_authority_cohort_assignments;
CREATE TRIGGER release_authority_cohort_assignments_no_truncate
  BEFORE TRUNCATE ON public.release_authority_cohort_assignments
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- ---------------------------------------------------------------------------
-- No browser authority on any release-authority table
-- ---------------------------------------------------------------------------
ALTER TABLE public.release_authority_manifests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_fences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_activations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_cohort_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_manifests FORCE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_audit FORCE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_fences FORCE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_activations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_cohort_assignments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS release_authority_manifests_deny_direct ON public.release_authority_manifests;
CREATE POLICY release_authority_manifests_deny_direct ON public.release_authority_manifests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_authority_audit_deny_direct ON public.release_authority_audit;
CREATE POLICY release_authority_audit_deny_direct ON public.release_authority_audit
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_authority_fences_deny_direct ON public.release_authority_fences;
CREATE POLICY release_authority_fences_deny_direct ON public.release_authority_fences
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_authority_activations_deny_direct ON public.release_authority_activations;
CREATE POLICY release_authority_activations_deny_direct ON public.release_authority_activations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_authority_cohort_assignments_deny_direct ON public.release_authority_cohort_assignments;
CREATE POLICY release_authority_cohort_assignments_deny_direct ON public.release_authority_cohort_assignments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.release_authority_manifests FROM anon, authenticated;
REVOKE ALL ON public.release_authority_audit FROM anon, authenticated;
REVOKE ALL ON public.release_authority_fences FROM anon, authenticated;
REVOKE ALL ON public.release_authority_activations FROM anon, authenticated;
REVOKE ALL ON public.release_authority_cohort_assignments FROM anon, authenticated;
-- Review F9: the backend role gets exactly what ReleaseAuthorityStore needs:
-- no DELETE/TRUNCATE anywhere, UPDATE only on the activation and fence rows.
REVOKE ALL ON public.release_authority_manifests, public.release_authority_audit,
  public.release_authority_fences, public.release_authority_activations,
  public.release_authority_cohort_assignments FROM service_role;
GRANT SELECT, INSERT ON public.release_authority_manifests, public.release_authority_audit,
  public.release_authority_cohort_assignments TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.release_authority_fences,
  public.release_authority_activations TO service_role;
REVOKE ALL ON FUNCTION public.bp_release_authority_allowed_edge(text, text) FROM PUBLIC, anon, authenticated;
-- The audit CHECK constraint evaluates the edge table as the backend role.
GRANT EXECUTE ON FUNCTION public.bp_release_authority_allowed_edge(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.bp_release_authority_append_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_fence_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_activation_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_audit_applied() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_cohort_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_manifest_audited() FROM PUBLIC, anon, authenticated;
