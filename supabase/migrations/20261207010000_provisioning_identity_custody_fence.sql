-- INV-TENANCY-001 / W2-01a R6: the attempt row is the shared custody fence.
-- Additive only. No TTL/claim stealing: an interrupted provider request remains
-- quarantined until an operator establishes its outcome. Resolved claims remain
-- tombstones, so a delayed provider request cannot destroy a newly attached ID.
ALTER TABLE public.security_audit_events
  ADD COLUMN provisioning_cleanup_claim uuid,
  ADD COLUMN provisioning_identity_attached boolean NOT NULL DEFAULT false;

CREATE INDEX provisioning_identity_custody_lookup
  ON public.security_audit_events ((metadata->>'auth_user_id'))
  WHERE event_type IN ('account_provisioning_attempt', 'provisioning_cleanup_required');

CREATE FUNCTION public.guard_provisioning_cleanup_claim() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE identity_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.provisioning_cleanup_claim IS NOT NULL THEN
      RAISE EXCEPTION 'Provisioning cleanup claim is retained';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.provisioning_cleanup_claim IS NOT NULL THEN
      RAISE EXCEPTION 'Provisioning cleanup requires a persisted create receipt';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.provisioning_identity_attached AND NOT NEW.provisioning_identity_attached THEN
    RAISE EXCEPTION 'Provisioning attachment custody is retained';
  END IF;
  IF OLD.provisioning_cleanup_claim IS NOT NULL THEN
    IF NEW.provisioning_cleanup_claim IS DISTINCT FROM OLD.provisioning_cleanup_claim
      OR NEW.id IS DISTINCT FROM OLD.id OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
      OR NEW.event_type IS DISTINCT FROM OLD.event_type
      OR NEW.metadata->>'auth_user_id' IS DISTINCT FROM OLD.metadata->>'auth_user_id'
      OR NEW.metadata->'schema_version' IS DISTINCT FROM OLD.metadata->'schema_version'
      OR NEW.metadata->>'identity_custody' IS DISTINCT FROM OLD.metadata->>'identity_custody'
      OR NEW.provisioning_identity_attached THEN
      RAISE EXCEPTION 'Provisioning cleanup claim is retained';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.provisioning_cleanup_claim IS NULL THEN RETURN NEW; END IF;
  IF OLD.resolved IS DISTINCT FROM false
    OR OLD.event_type NOT IN ('account_provisioning_attempt', 'provisioning_cleanup_required')
    OR OLD.metadata->'schema_version' IS DISTINCT FROM '1'::jsonb
    OR OLD.metadata->>'identity_custody' IS DISTINCT FROM 'verified'
    OR OLD.metadata->>'auth_user_id' IS NULL
    OR NEW.metadata IS DISTINCT FROM OLD.metadata
    OR NEW.provisioning_identity_attached THEN
    RAISE EXCEPTION 'Provisioning identity custody is not verified';
  END IF;
  identity_id := (OLD.metadata->>'auth_user_id')::uuid;
  -- All attachment writers take this identity-global lock too. A deadlock loser
  -- aborts without a claim or attachment; neither path may proceed on an error.
  PERFORM pg_advisory_xact_lock(hashtextextended(identity_id::text, 6201));
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = identity_id)
    OR EXISTS (SELECT 1 FROM public.users WHERE id = identity_id) THEN
    RAISE EXCEPTION 'Provisioning identity is already attached';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER provisioning_cleanup_claim_guard
BEFORE INSERT OR UPDATE OR DELETE ON public.security_audit_events
FOR EACH ROW EXECUTE FUNCTION public.guard_provisioning_cleanup_claim();

CREATE FUNCTION public.retain_provisioning_cleanup_claims() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.security_audit_events WHERE provisioning_cleanup_claim IS NOT NULL) THEN
    RAISE EXCEPTION 'Provisioning cleanup claim is retained';
  END IF;
  RETURN NULL;
END;
$$;
CREATE TRIGGER provisioning_cleanup_claim_truncate_guard
BEFORE TRUNCATE ON public.security_audit_events
FOR EACH STATEMENT EXECUTE FUNCTION public.retain_provisioning_cleanup_claims();

CREATE FUNCTION public.fence_provisioning_identity_attachment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE attempt record;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.id::text, 6201));
  FOR attempt IN
    SELECT id, tenant_id FROM public.security_audit_events
    WHERE event_type IN ('account_provisioning_attempt', 'provisioning_cleanup_required')
      AND metadata->>'auth_user_id' = NEW.id::text
    ORDER BY id
  LOOP
    -- Compare-and-set against the SAME durable attempt row as cleanup. This is
    -- not restricted to the writer's tenant: presence is a deny-only boundary.
    UPDATE public.security_audit_events
      SET provisioning_identity_attached = true
      WHERE id = attempt.id AND tenant_id = attempt.tenant_id
        AND provisioning_cleanup_claim IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Provisioning identity is held for cleanup';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_provisioning_custody_fence
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.fence_provisioning_identity_attachment();
CREATE TRIGGER users_provisioning_custody_fence
BEFORE INSERT OR UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.fence_provisioning_identity_attachment();

REVOKE ALL ON FUNCTION public.guard_provisioning_cleanup_claim() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.retain_provisioning_cleanup_claims() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fence_provisioning_identity_attachment() FROM PUBLIC;
