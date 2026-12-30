-- ====================================================================
-- ADR-007 (Proposed) control-plane completion: key revocation (D-CP-7) and
-- cohort change receipts (D-CP-8). Local implementation only; nothing here
-- installs a boot policy, enables a profile or registers a key.
--
--   release_authority_key_revocations   append-only root-signed key revocations
--   release_authority_cohort_revisions  append-only signed cohort revisions
--
-- Scope classes (scripts/check-migration-review.mjs):
--   release_authority_key_revocations  CONTROL_PLANE  owner: release authority; backend revoke-key only, no tenant route
--   release_authority_cohort_revisions CONTROL_PLANE  owner: release authority; backend change-cohort only, no tenant route
-- history: release_authority_key_revocations, release_authority_cohort_revisions
--
-- Restore path: every object is new and additive; the only behaviour added to
-- existing tables is two refusing triggers. Forward recovery is a new
-- migration; rows are append-only and fenced, never edited. A revocation has
-- no reversal: re-admission needs a successor manifest under D-CP-4 recovery.
--
-- Catalogue class: PLATFORM_CONTROL_PLANE. Both tables are scoped by the
-- server-derived deployment-target key (ADR-009), carry no tenant data and are
-- written only by the backend. anon/authenticated have no authority.
-- ====================================================================

-- ---------------------------------------------------------------------------
-- D-CP-7: key revocations (one per target and key; idempotency bound to digest)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_key_revocations (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_key                text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  key_id                    text NOT NULL CHECK (char_length(key_id) BETWEEN 1 AND 160),
  reason                    text NOT NULL CHECK (reason IN ('COMPROMISED', 'RETIRED')),
  document_digest           text NOT NULL CHECK (document_digest ~ '^sha256:[0-9a-f]{64}$'),
  document_bytes            text NOT NULL CHECK (char_length(document_bytes) BETWEEN 2 AND 65536),
  signer_key_ids            text[] NOT NULL CHECK (cardinality(signer_key_ids) >= 1),
  idempotency_key           text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 1 AND 200),
  actor_ref                 text NOT NULL CHECK (char_length(actor_ref) BETWEEN 1 AND 160),
  effect_id                 uuid NOT NULL UNIQUE,
  generation                bigint NOT NULL CHECK (generation >= 1),
  revoked_profile_digests   text[] NOT NULL DEFAULT '{}',
  revoked_artifact_digests  text[] NOT NULL DEFAULT '{}',
  revoked_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_authority_key_revocations_target_key_key UNIQUE (target_key, key_id)
);

-- ---------------------------------------------------------------------------
-- D-CP-8: cohort revisions (strictly +1 per target and cohort)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.release_authority_cohort_revisions (
  target_key         text NOT NULL CHECK (char_length(target_key) BETWEEN 1 AND 200),
  cohort_id          text NOT NULL CHECK (char_length(cohort_id) BETWEEN 1 AND 160),
  revision           integer NOT NULL CHECK (revision >= 1),
  membership_digest  text NOT NULL CHECK (membership_digest ~ '^sha256:[0-9a-f]{64}$'),
  document_digest    text NOT NULL CHECK (document_digest ~ '^sha256:[0-9a-f]{64}$'),
  document_bytes     text NOT NULL CHECK (char_length(document_bytes) BETWEEN 2 AND 65536),
  signer_key_ids     text[] NOT NULL CHECK (cardinality(signer_key_ids) >= 1),
  classification     text NOT NULL CHECK (classification IN ('WIDENING', 'NARROWING_OR_EQUAL')),
  idempotency_key    text NOT NULL UNIQUE CHECK (char_length(idempotency_key) BETWEEN 1 AND 200),
  actor_ref          text NOT NULL CHECK (char_length(actor_ref) BETWEEN 1 AND 160),
  effect_id          uuid NOT NULL UNIQUE,
  generation         bigint NOT NULL CHECK (generation >= 1),
  committed_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (target_key, cohort_id, revision)
);

-- Both are versioned by a fence step taken in the same transaction; a cohort
-- revision must be exactly the next one (a stale expected revision cannot commit).
CREATE OR REPLACE FUNCTION public.bp_release_authority_control_record_guard()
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
  -- Nested: PL/pgSQL does not short-circuit, and only this table has revision.
  IF TG_TABLE_NAME = 'release_authority_cohort_revisions' THEN
    IF NEW.revision <> 1 + COALESCE((
      SELECT max(r.revision) FROM public.release_authority_cohort_revisions r
      WHERE r.target_key = NEW.target_key AND r.cohort_id = NEW.cohort_id), 0) THEN
      RAISE EXCEPTION 'release_authority.cohort_revision_stale' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_key_revocations_guard ON public.release_authority_key_revocations;
CREATE TRIGGER release_authority_key_revocations_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_authority_key_revocations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_control_record_guard();
DROP TRIGGER IF EXISTS release_authority_key_revocations_no_truncate ON public.release_authority_key_revocations;
CREATE TRIGGER release_authority_key_revocations_no_truncate
  BEFORE TRUNCATE ON public.release_authority_key_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();
DROP TRIGGER IF EXISTS release_authority_cohort_revisions_guard ON public.release_authority_cohort_revisions;
CREATE TRIGGER release_authority_cohort_revisions_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.release_authority_cohort_revisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_control_record_guard();
DROP TRIGGER IF EXISTS release_authority_cohort_revisions_no_truncate ON public.release_authority_cohort_revisions;
CREATE TRIGGER release_authority_cohort_revisions_no_truncate
  BEFORE TRUNCATE ON public.release_authority_cohort_revisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_release_authority_append_only();

-- ---------------------------------------------------------------------------
-- A revoked key's dependents can never be admitted, staged or enabled again
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bp_release_authority_depends_on_revoked(
  p_target_key text, p_receipt jsonb, p_artifact_digest text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.release_authority_key_revocations r
    WHERE r.target_key = p_target_key AND (p_receipt -> 'signer_key_ids') ? r.key_id
  ) OR EXISTS (
    SELECT 1 FROM public.release_authority_manifests a
    JOIN public.release_authority_key_revocations r ON r.target_key = a.target_key
    WHERE a.manifest_digest = p_artifact_digest AND (a.receipt -> 'signer_key_ids') ? r.key_id
  );
$$;

CREATE OR REPLACE FUNCTION public.bp_release_authority_revoked_key_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  m public.release_authority_manifests%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'release_authority_manifests' THEN
    IF public.bp_release_authority_depends_on_revoked(NEW.target_key, NEW.receipt, NEW.artifact_manifest_digest) THEN
      RAISE EXCEPTION 'release_authority.key_revoked' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.state IN ('STAGED', 'ENABLED') THEN
    SELECT * INTO m FROM public.release_authority_manifests WHERE manifest_digest = NEW.manifest_digest;
    IF NOT FOUND OR public.bp_release_authority_depends_on_revoked(m.target_key, m.receipt, m.artifact_manifest_digest) THEN
      RAISE EXCEPTION 'release_authority.key_revoked' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS release_authority_manifests_revoked_key ON public.release_authority_manifests;
CREATE TRIGGER release_authority_manifests_revoked_key
  BEFORE INSERT ON public.release_authority_manifests
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_revoked_key_guard();
DROP TRIGGER IF EXISTS release_authority_activations_revoked_key ON public.release_authority_activations;
CREATE TRIGGER release_authority_activations_revoked_key
  BEFORE UPDATE ON public.release_authority_activations
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_revoked_key_guard();

-- ---------------------------------------------------------------------------
-- No browser authority; the backend role gets SELECT/INSERT only
-- ---------------------------------------------------------------------------
ALTER TABLE public.release_authority_key_revocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_cohort_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_key_revocations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.release_authority_cohort_revisions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS release_authority_key_revocations_deny_direct ON public.release_authority_key_revocations;
CREATE POLICY release_authority_key_revocations_deny_direct ON public.release_authority_key_revocations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS release_authority_cohort_revisions_deny_direct ON public.release_authority_cohort_revisions;
CREATE POLICY release_authority_cohort_revisions_deny_direct ON public.release_authority_cohort_revisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.release_authority_key_revocations, public.release_authority_cohort_revisions
  FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.release_authority_key_revocations,
  public.release_authority_cohort_revisions TO service_role;
REVOKE ALL ON FUNCTION public.bp_release_authority_control_record_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_revoked_key_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.bp_release_authority_depends_on_revoked(text, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bp_release_authority_depends_on_revoked(text, jsonb, text) TO service_role;
