-- ADR-007 Amendment 4 §8 / INV-AUTHZ-130: atomic first-baseline bootstrap.
-- No new table or scope. Existing release-authority tables remain CONTROL_PLANE,
-- server-derived target scope, RLS enabled, anon/authenticated denied.
-- Restore path: additive forward migration only. Stop/remove protected boot inputs;
-- never delete immutable receipts or re-enable a stopped baseline through boot.
-- Existing state-machine edges, fence floor and ordinary DISABLED admission are
-- preserved. The sole additional act is the signed v2 installation bootstrap.

ALTER TABLE public.release_authority_audit DROP CONSTRAINT release_authority_audit_action_check;
ALTER TABLE public.release_authority_audit ADD CONSTRAINT release_authority_audit_action_check
  CHECK (action IN ('ADMIT_ARTIFACT', 'ADMIT', 'TRANSITION', 'BOOTSTRAP_BASELINE'));
ALTER TABLE public.release_authority_audit DROP CONSTRAINT release_authority_audit_shape;
ALTER TABLE public.release_authority_audit ADD CONSTRAINT release_authority_audit_shape CHECK (
  (action = 'ADMIT_ARTIFACT' AND from_state IS NULL AND to_state = 'ADMITTED')
  OR (action = 'ADMIT' AND from_state IS NULL AND to_state = 'DISABLED')
  OR (action = 'TRANSITION' AND from_state IS NOT NULL
    AND public.bp_release_authority_allowed_edge(from_state, to_state))
  OR (action = 'BOOTSTRAP_BASELINE' AND from_state IS NULL AND to_state = 'ENABLED'
    AND owner_receipt_digest IS NOT NULL AND NOT anti_rollback_approved AND generation = 1)
);
CREATE UNIQUE INDEX release_authority_audit_bootstrap_once_per_target
  ON public.release_authority_audit (target_key) WHERE action = 'BOOTSTRAP_BASELINE';

CREATE OR REPLACE FUNCTION public.bp_release_authority_bootstrap_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE b jsonb;
BEGIN
  IF NEW.action <> 'BOOTSTRAP_BASELINE' THEN RETURN NEW; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('release_authority_boot:' || NEW.target_key));
  IF NOT EXISTS (SELECT 1 FROM public.release_authority_boot_installations i
    WHERE i.target_key = NEW.target_key AND i.receipt_digest = NEW.owner_receipt_digest
      AND i.boot_policy_digest = NEW.request_digest AND i.idempotency_key = NEW.idempotency_key
      AND i.xmin::text = pg_catalog.pg_current_xact_id()::text)
    OR EXISTS (SELECT 1 FROM public.release_authority_audit a
      WHERE a.target_key = NEW.target_key AND a.to_state = 'ENABLED')
    OR EXISTS (SELECT 1 FROM public.release_authority_manifests m
      WHERE m.target_key = NEW.target_key AND m.xmin::text <> pg_catalog.pg_current_xact_id()::text)
    OR EXISTS (SELECT 1 FROM auth.users) OR EXISTS (SELECT 1 FROM public.profiles) THEN
    RAISE EXCEPTION 'release_authority.bootstrap_target_not_empty' USING ERRCODE = 'check_violation';
  END IF;
  SELECT manifest_bytes::jsonb->'body' INTO b FROM public.release_authority_manifests
    WHERE manifest_digest = NEW.manifest_digest AND target_key = NEW.target_key
      AND policy_digest = NEW.request_digest AND kind = 'PROFILE';
  IF b IS NULL OR b->'cohort' <> 'null'::jsonb OR b->'scope'->>'kind' <> 'PUBLICATION'
     OR b->'scope'->>'publication_id' <> NEW.target_key
     OR jsonb_array_length(b->'enabled_operations') <> 3
     OR NOT (b->'enabled_operations' @> '["backend:POST /api/v1/auth/web-session/login","backend:POST /api/v1/auth/web-session/refresh","backend:POST /api/v1/auth/web-session/logout"]'::jsonb) THEN
    RAISE EXCEPTION 'release_authority.bootstrap_manifest_invalid' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER release_authority_bootstrap_guard BEFORE INSERT ON public.release_authority_audit
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_authority_bootstrap_guard();
REVOKE ALL ON FUNCTION public.bp_release_authority_bootstrap_guard() FROM PUBLIC, anon, authenticated;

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
    -- Amendment 4 §8: only the separately audited, once-per-target signed boot
    -- installation can INSERT ENABLED. Every ordinary admission stays DISABLED.
    IF a.action = 'BOOTSTRAP_BASELINE' THEN
      IF NEW.state <> 'ENABLED' OR NEW.row_version <> 1 OR NEW.cohort_id IS NOT NULL
         OR m.manifest_bytes::jsonb->'body'->'scope'->>'kind' <> 'PUBLICATION'
         OR m.manifest_bytes::jsonb->'body'->'scope'->>'publication_id' <> NEW.target_key
         OR NOT EXISTS (SELECT 1 FROM public.release_authority_fences f
           WHERE f.target_key = NEW.target_key AND f.generation = 1
             AND f.max_enabled_sequence = m.sequence
             AND f.last_xact = pg_catalog.pg_current_xact_id()::text) THEN
        RAISE EXCEPTION 'release_authority.bootstrap_activation_invalid' USING ERRCODE = 'check_violation';
      END IF;
      RETURN NEW;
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


CREATE OR REPLACE FUNCTION public.bp_release_authority_manifest_audited()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.release_authority_audit
    WHERE manifest_digest = NEW.manifest_digest AND target_key = NEW.target_key
      AND (action = CASE NEW.kind WHEN 'ARTIFACT' THEN 'ADMIT_ARTIFACT' ELSE 'ADMIT' END
        OR (NEW.kind = 'PROFILE' AND action = 'BOOTSTRAP_BASELINE'))
  ) THEN
    RAISE EXCEPTION 'release_authority.admission_not_audited' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
