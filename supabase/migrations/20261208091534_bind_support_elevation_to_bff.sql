-- SEC-039 / ADR-005 decision 8: web support authority never leaves BFF custody.
-- Existing tenant-scoped, RLS-protected impersonation_logs owns target scope.
-- No new catalogue or credential-bearing browser table. Dormant: no route activation.
BEGIN;
ALTER TABLE public.impersonation_logs
  ADD COLUMN web_only boolean NOT NULL DEFAULT false,
  ADD COLUMN web_intent_id uuid,
  ADD COLUMN web_session_id uuid REFERENCES public.bff_sessions(id) ON DELETE SET NULL,
  ADD CONSTRAINT impersonation_web_binding CHECK (web_only OR web_session_id IS NULL);
CREATE UNIQUE INDEX impersonation_one_live_web_elevation
  ON public.impersonation_logs(web_session_id)
  WHERE web_only AND ended_at IS NULL;
CREATE UNIQUE INDEX impersonation_web_start_intent
  ON public.impersonation_logs(web_session_id,web_intent_id) WHERE web_only;

CREATE FUNCTION public.bff_close_support_elevations(p_session uuid, p_actor uuid, p_force boolean)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  WITH ended AS (
    UPDATE public.impersonation_logs il SET ended_at = clock_timestamp()
    WHERE il.web_only AND il.web_session_id = p_session AND il.admin_id = p_actor
      AND il.ended_at IS NULL AND (p_force OR il.expires_at IS NULL
        OR il.expires_at <= clock_timestamp() OR NOT EXISTS (
          SELECT 1 FROM public.bff_sessions s
          JOIN public.bff_session_principals p ON p.user_id = s.user_id
          WHERE s.id = p_session AND s.user_id = p_actor
            AND s.principal_epoch = p.epoch AND s.state IN ('ACTIVE','REFRESHING')
            AND s.terminal_at IS NULL AND s.idle_expires_at > clock_timestamp()
            AND s.absolute_expires_at > clock_timestamp()))
    RETURNING il.*
  ) INSERT INTO public.audit_logs
    (user_id,action,resource_type,resource_id,changes,status,tenant_id,created_at)
    SELECT admin_id,'impersonation.ended','impersonation',id,
      jsonb_build_object('originalAdminId',admin_id,'targetUserId',target_user_id),
      'success',tenant_id,clock_timestamp() FROM ended;
$$;

CREATE FUNCTION public.bff_read_support_elevation(p_session uuid, p_actor uuid)
RETURNS SETOF public.impersonation_logs LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM public.bff_close_support_elevations(p_session,p_actor,false);
  RETURN QUERY SELECT il.* FROM public.impersonation_logs il
    JOIN public.bff_sessions s ON s.id = il.web_session_id AND s.user_id = il.admin_id
    JOIN public.bff_session_principals p ON p.user_id = s.user_id
    WHERE il.web_only AND il.web_session_id = p_session AND il.admin_id = p_actor
      AND il.ended_at IS NULL AND il.expires_at > clock_timestamp()
      AND s.state = 'ACTIVE' AND s.terminal_at IS NULL AND s.principal_epoch = p.epoch
      AND s.idle_expires_at > clock_timestamp() AND s.absolute_expires_at > clock_timestamp();
END $$;

CREATE FUNCTION public.bff_lock_support_session(p_session uuid, p_actor uuid, p_generation integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE current_epoch integer;
BEGIN
  SELECT epoch INTO current_epoch FROM public.bff_session_principals WHERE user_id=p_actor FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM 1 FROM public.bff_sessions WHERE id=p_session AND user_id=p_actor
    AND generation=p_generation AND principal_epoch=current_epoch AND state='ACTIVE'
    AND terminal_at IS NULL AND idle_expires_at > clock_timestamp()
    AND absolute_expires_at > clock_timestamp() FOR UPDATE;
  RETURN FOUND;
END $$;

CREATE FUNCTION public.bff_end_support_on_session_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.bff_close_support_elevations(OLD.id,OLD.user_id,true);
    RETURN OLD;
  END IF;
  IF NEW.state NOT IN ('ACTIVE','REFRESHING') OR NEW.terminal_at IS NOT NULL
    OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    PERFORM public.bff_close_support_elevations(OLD.id,OLD.user_id,true);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bff_support_session_terminal BEFORE UPDATE OR DELETE ON public.bff_sessions
  FOR EACH ROW EXECUTE FUNCTION public.bff_end_support_on_session_change();

CREATE FUNCTION public.bff_end_support_on_epoch_change()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE s record;
BEGIN
  IF NEW.epoch IS DISTINCT FROM OLD.epoch THEN
    FOR s IN SELECT id FROM public.bff_sessions WHERE user_id=NEW.user_id LOOP
      PERFORM public.bff_close_support_elevations(s.id,NEW.user_id,true);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bff_support_epoch_terminal AFTER UPDATE ON public.bff_session_principals
  FOR EACH ROW EXECUTE FUNCTION public.bff_end_support_on_epoch_change();

REVOKE ALL ON FUNCTION public.bff_close_support_elevations(uuid,uuid,boolean),
  public.bff_read_support_elevation(uuid,uuid), public.bff_lock_support_session(uuid,uuid,integer),
  public.bff_end_support_on_session_change(), public.bff_end_support_on_epoch_change()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bff_close_support_elevations(uuid,uuid,boolean),
  public.bff_read_support_elevation(uuid,uuid), public.bff_lock_support_session(uuid,uuid,integer),
  public.bff_end_support_on_session_change(), public.bff_end_support_on_epoch_change() TO service_role;
COMMIT;
