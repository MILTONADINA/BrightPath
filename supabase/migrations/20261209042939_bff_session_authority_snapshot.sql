-- INV-SEC-166 / BP-REVOCATION-001: bind authority freshness to a session,
-- not to the last request for the principal on a particular backend instance.
-- Additive, server-only columns inherit bff_sessions RLS and privileges.
-- Existing sessions deliberately remain unbound and must sign in again.
-- Forward recovery: retain these columns and the immutable snapshots. Repair
-- the trigger forward and require a new sign-in; never backfill old sessions
-- with current authority or lower an authority generation to restore access.
BEGIN;

ALTER TABLE public.bff_sessions
  ADD COLUMN authority_tenant_generation bigint CHECK (authority_tenant_generation >= 0),
  ADD COLUMN authority_principal_generation bigint CHECK (authority_principal_generation >= 0);

CREATE FUNCTION public.bff_capture_session_authority()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
      OR NEW.authority_tenant_generation IS DISTINCT FROM OLD.authority_tenant_generation
      OR NEW.authority_principal_generation IS DISTINCT FROM OLD.authority_principal_generation THEN
      RAISE EXCEPTION 'BFF session authority snapshot is immutable';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.tenant_id IS NULL THEN
    NEW.authority_tenant_generation := NULL;
    NEW.authority_principal_generation := NULL;
  ELSE
    -- Both components come from one statement snapshot. The trigger covers
    -- password, recovery/setup and provider-created sessions alike. Rotation
    -- updates the existing session and cannot recapture authority.
    SELECT
      COALESCE(max(generation) FILTER (WHERE subject_kind = 'tenant' AND subject_id = NEW.tenant_id), 0),
      COALESCE(max(generation) FILTER (WHERE subject_kind = 'principal' AND subject_id = NEW.user_id), 0)
    INTO NEW.authority_tenant_generation, NEW.authority_principal_generation
    FROM public.authority_generations
    WHERE tenant_id = NEW.tenant_id
      AND ((subject_kind = 'tenant' AND subject_id = NEW.tenant_id)
        OR (subject_kind = 'principal' AND subject_id = NEW.user_id));
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.bff_capture_session_authority() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bff_capture_session_authority() TO service_role;

CREATE TRIGGER bff_session_authority_snapshot
BEFORE INSERT OR UPDATE OF user_id, tenant_id, authority_tenant_generation, authority_principal_generation
ON public.bff_sessions FOR EACH ROW EXECUTE FUNCTION public.bff_capture_session_authority();

COMMIT;
