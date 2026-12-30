-- ADR-007 Amendment 4, OD-RUNTIME-1 as completed by ruling R1
-- (CTO-RELEASE-CONTROL-RUNTIME-002; INV-AUTHZ-044, INV-AUTHZ-110): an
-- operation-bound, single-use PLATFORM_RELEASE_CONTROL step-up.
--   * bound_idempotency_key / bound_evidence_digest: the idempotency key and
--     evidence digest of the ONE control operation the operator approved in
--     the step-up. Required for PLATFORM_RELEASE_CONTROL, forbidden for every
--     other purpose, and immutable once written.
--   * consumed_at: set once, in the same transaction as the control operation
--     whose key and digest match; a consumed elevation is also revoked, so no
--     reader ever honours it again. Only a PLATFORM_RELEASE_CONTROL row is
--     ever consumed, and a consumption is never undone.
-- Additive: three nullable columns on an existing table, two CHECKs and one
-- row trigger. Existing rows carry no PLATFORM_RELEASE_CONTROL elevation with
-- a binding: a stored release-control row without one (written before this
-- migration, at most 5 minutes old) is revoked first so the new CHECK holds.
-- RLS is unchanged.
BEGIN;

ALTER TABLE public.session_elevations
  ADD COLUMN IF NOT EXISTS bound_idempotency_key text,
  ADD COLUMN IF NOT EXISTS bound_evidence_digest text,
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz;

UPDATE public.session_elevations
   SET revoked_at = COALESCE(revoked_at, now()),
       bound_idempotency_key = 'sha256:' || repeat('0', 64),
       bound_evidence_digest = 'sha256:' || repeat('0', 64)
 WHERE purpose = 'PLATFORM_RELEASE_CONTROL'
   AND (bound_idempotency_key IS NULL OR bound_evidence_digest IS NULL);

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_release_control_bound;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_release_control_bound CHECK (
    CASE WHEN purpose = 'PLATFORM_RELEASE_CONTROL'
      -- IS NOT NULL first: a NULL would make the match NULL and pass the CHECK.
      THEN bound_idempotency_key IS NOT NULL
       AND bound_evidence_digest IS NOT NULL
       AND bound_idempotency_key ~ '^sha256:[0-9a-f]{64}$'
       AND bound_evidence_digest ~ '^sha256:[0-9a-f]{64}$'
      ELSE bound_idempotency_key IS NULL
       AND bound_evidence_digest IS NULL
       AND consumed_at IS NULL
    END
  );

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_consumed_is_revoked;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_consumed_is_revoked CHECK (
    consumed_at IS NULL OR revoked_at IS NOT NULL
  );

CREATE OR REPLACE FUNCTION public.session_elevations_binding_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.bound_idempotency_key IS DISTINCT FROM OLD.bound_idempotency_key
     OR NEW.bound_evidence_digest IS DISTINCT FROM OLD.bound_evidence_digest
     OR NEW.purpose IS DISTINCT FROM OLD.purpose THEN
    RAISE EXCEPTION 'session_elevations binding is immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.consumed_at IS NOT NULL
     AND NEW.consumed_at IS DISTINCT FROM OLD.consumed_at THEN
    RAISE EXCEPTION 'a consumed session elevation stays consumed'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL
     AND OLD.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'a revoked session elevation cannot be consumed'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS session_elevations_binding_guard
  ON public.session_elevations;
CREATE TRIGGER session_elevations_binding_guard
  BEFORE UPDATE ON public.session_elevations
  FOR EACH ROW EXECUTE FUNCTION public.session_elevations_binding_guard();

REVOKE ALL ON FUNCTION public.session_elevations_binding_guard()
  FROM PUBLIC, anon, authenticated;

COMMIT;

-- ROLLBACK (manual, forward-only otherwise; run in one transaction):
--   BEGIN;
--   DROP TRIGGER IF EXISTS session_elevations_binding_guard ON public.session_elevations;
--   DROP FUNCTION IF EXISTS public.session_elevations_binding_guard();
--   ALTER TABLE public.session_elevations DROP CONSTRAINT IF EXISTS session_elevations_consumed_is_revoked;
--   ALTER TABLE public.session_elevations DROP CONSTRAINT IF EXISTS session_elevations_release_control_bound;
--   ALTER TABLE public.session_elevations DROP COLUMN IF EXISTS consumed_at;
--   ALTER TABLE public.session_elevations DROP COLUMN IF EXISTS bound_evidence_digest;
--   ALTER TABLE public.session_elevations DROP COLUMN IF EXISTS bound_idempotency_key;
--   COMMIT;
