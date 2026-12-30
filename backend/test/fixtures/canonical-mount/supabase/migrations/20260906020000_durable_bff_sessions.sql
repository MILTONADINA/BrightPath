-- ADR-005 / AUTH-WEB-AC-003,007,010 / INV-CONTRACT-012.
-- Dormant additive server-authentication store; never browser business authority.
-- See BFF_SESSION_STORAGE_SPEC.md for identity scope, custody and activation gates.
BEGIN;

CREATE TABLE public.bff_session_principals (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  epoch integer NOT NULL DEFAULT 0 CHECK (epoch >= 0)
);

CREATE TABLE public.bff_login_attempts (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  epoch integer NOT NULL CHECK (epoch >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  CHECK (expires_at > created_at),
  CHECK (consumed_at IS NULL OR consumed_at >= created_at)
);

CREATE TABLE public.bff_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  scope text NOT NULL CHECK (scope IN ('identity', 'tenant')),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,
  principal_epoch integer NOT NULL CHECK (principal_epoch >= 0),
  handle_hash text NOT NULL UNIQUE CHECK (handle_hash ~ '^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$'),
  credential_envelope text,
  generation integer NOT NULL DEFAULT 0 CHECK (generation >= 0),
  state text NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE','REFRESHING','REAUTH_REQUIRED','REVOKED')),
  refresh_attempt uuid,
  refresh_deadline timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  terminal_at timestamptz,
  CHECK ((scope = 'identity' AND tenant_id IS NULL) OR (scope = 'tenant' AND tenant_id IS NOT NULL)),
  CHECK (created_at < idle_expires_at AND idle_expires_at <= absolute_expires_at),
  CHECK ((state = 'REFRESHING' AND refresh_attempt IS NOT NULL AND refresh_deadline IS NOT NULL)
      OR (state <> 'REFRESHING' AND refresh_attempt IS NULL AND refresh_deadline IS NULL)),
  CHECK (refresh_deadline IS NULL OR refresh_deadline <= LEAST(idle_expires_at, absolute_expires_at)),
  CHECK ((state IN ('ACTIVE','REFRESHING') AND credential_envelope IS NOT NULL AND terminal_at IS NULL)
      OR (state IN ('REAUTH_REQUIRED','REVOKED') AND credential_envelope IS NULL AND terminal_at IS NOT NULL)),
  CHECK (credential_envelope IS NULL OR (octet_length(credential_envelope) BETWEEN 1 AND 393728))
);

-- Old hashes only locate their own session for logout; never authenticate them.
CREATE TABLE public.bff_session_handle_history (
  handle_hash text PRIMARY KEY CHECK (handle_hash ~ '^[A-Za-z0-9_-]{1,32}\.[0-9a-f]{64}$'),
  session_id uuid NOT NULL REFERENCES public.bff_sessions(id) ON DELETE CASCADE
);

CREATE TABLE public.bff_session_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.bff_sessions(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('CREATED','REFRESH_CLAIMED','REFRESHED','REAUTH_REQUIRED','REVOKED','ALL_REVOKED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX bff_login_attempts_expiry ON public.bff_login_attempts(expires_at);
CREATE INDEX bff_sessions_user ON public.bff_sessions(user_id);
CREATE INDEX bff_sessions_tenant ON public.bff_sessions(tenant_id);
CREATE INDEX bff_sessions_expiry ON public.bff_sessions(absolute_expires_at);
CREATE INDEX bff_session_handle_history_session ON public.bff_session_handle_history(session_id);
CREATE INDEX bff_session_events_user ON public.bff_session_events(user_id, created_at);

CREATE FUNCTION public.bff_begin_login(p_user uuid, p_attempt uuid, p_expires timestamptz)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE current_epoch integer;
BEGIN
  IF p_expires IS NULL OR NOT isfinite(p_expires) OR p_expires <= clock_timestamp() THEN
    RAISE EXCEPTION 'BFF login lifetime refused';
  END IF;
  INSERT INTO public.bff_session_principals(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT epoch INTO STRICT current_epoch FROM public.bff_session_principals WHERE user_id = p_user FOR UPDATE;
  INSERT INTO public.bff_login_attempts(id, user_id, epoch, expires_at)
    VALUES(p_attempt, p_user, current_epoch, p_expires);
  RETURN current_epoch;
END $$;

CREATE FUNCTION public.bff_create_session(
  p_attempt uuid, p_user uuid, p_session uuid, p_scope text, p_tenant uuid,
  p_hash text, p_envelope text, p_idle timestamptz, p_absolute timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE current_epoch integer; claimed uuid;
BEGIN
  SELECT epoch INTO current_epoch FROM public.bff_session_principals WHERE user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_idle IS NULL OR p_absolute IS NULL OR NOT isfinite(p_idle) OR NOT isfinite(p_absolute)
    OR p_idle <= clock_timestamp() OR p_idle > p_absolute THEN RETURN false; END IF;
  UPDATE public.bff_login_attempts SET consumed_at = clock_timestamp()
    WHERE id = p_attempt AND user_id = p_user AND epoch = current_epoch
      AND consumed_at IS NULL AND expires_at > clock_timestamp()
    RETURNING id INTO claimed;
  IF claimed IS NULL THEN RETURN false; END IF;
  INSERT INTO public.bff_sessions(id,user_id,scope,tenant_id,principal_epoch,handle_hash,
    credential_envelope,idle_expires_at,absolute_expires_at)
    VALUES(p_session,p_user,p_scope,p_tenant,current_epoch,p_hash,p_envelope,p_idle,p_absolute);
  INSERT INTO public.bff_session_handle_history(handle_hash,session_id) VALUES(p_hash,p_session);
  INSERT INTO public.bff_session_events(user_id,session_id,kind) VALUES(p_user,p_session,'CREATED');
  RETURN true;
END $$;

CREATE FUNCTION public.bff_read_session(p_hash text)
RETURNS SETOF public.bff_sessions LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  SELECT s.* FROM public.bff_sessions s JOIN public.bff_session_principals p ON p.user_id = s.user_id
  WHERE s.handle_hash = p_hash AND s.principal_epoch = p.epoch AND s.state = 'ACTIVE'
    AND s.idle_expires_at > clock_timestamp() AND s.absolute_expires_at > clock_timestamp();
$$;

CREATE FUNCTION public.bff_claim_refresh(p_hash text, p_attempt uuid, p_deadline timestamptz)
RETURNS SETOF public.bff_sessions LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE owner_id uuid; current_epoch integer; claimed public.bff_sessions;
BEGIN
  SELECT user_id INTO owner_id FROM public.bff_sessions WHERE handle_hash = p_hash;
  IF owner_id IS NULL THEN RETURN; END IF;
  SELECT epoch INTO current_epoch FROM public.bff_session_principals WHERE user_id = owner_id FOR UPDATE;
  IF p_attempt IS NULL OR p_deadline IS NULL OR NOT isfinite(p_deadline)
    OR p_deadline <= clock_timestamp() THEN RETURN; END IF;
  UPDATE public.bff_sessions SET state = 'REFRESHING', refresh_attempt = p_attempt, refresh_deadline = p_deadline
    WHERE handle_hash = p_hash AND user_id = owner_id AND state = 'ACTIVE' AND principal_epoch = current_epoch
      AND idle_expires_at >= p_deadline AND absolute_expires_at >= p_deadline
    RETURNING * INTO claimed;
  IF claimed.id IS NULL THEN RETURN; END IF;
  INSERT INTO public.bff_session_events(user_id,session_id,kind) VALUES(owner_id,claimed.id,'REFRESH_CLAIMED');
  RETURN NEXT claimed;
END $$;

CREATE FUNCTION public.bff_finish_refresh(
  p_session uuid, p_user uuid, p_attempt uuid, p_generation integer,
  p_hash text, p_envelope text, p_idle timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE current_epoch integer; changed uuid;
BEGIN
  SELECT epoch INTO current_epoch FROM public.bff_session_principals WHERE user_id = p_user FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_idle IS NULL OR NOT isfinite(p_idle) OR p_idle <= clock_timestamp() THEN RETURN false; END IF;
  UPDATE public.bff_sessions SET state = 'ACTIVE', generation = generation + 1,
    handle_hash = p_hash, credential_envelope = p_envelope, idle_expires_at = p_idle,
    refresh_attempt = NULL, refresh_deadline = NULL
    WHERE id = p_session AND user_id = p_user AND state = 'REFRESHING'
      AND principal_epoch = current_epoch AND generation = p_generation AND refresh_attempt = p_attempt
      AND refresh_deadline > clock_timestamp() AND idle_expires_at > clock_timestamp()
      AND absolute_expires_at > clock_timestamp() AND p_idle <= absolute_expires_at
      AND handle_hash <> p_hash
    RETURNING id INTO changed;
  IF changed IS NULL THEN RETURN false; END IF;
  -- A hash already used by any session can never become a new active handle.
  INSERT INTO public.bff_session_handle_history(handle_hash,session_id) VALUES(p_hash,p_session);
  INSERT INTO public.bff_session_events(user_id,session_id,kind) VALUES(p_user,p_session,'REFRESHED');
  RETURN true;
END $$;

CREATE FUNCTION public.bff_fail_refresh(p_session uuid, p_user uuid, p_attempt uuid, p_generation integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE changed uuid;
BEGIN
  PERFORM 1 FROM public.bff_session_principals WHERE user_id = p_user FOR UPDATE;
  UPDATE public.bff_sessions SET state = 'REAUTH_REQUIRED', credential_envelope = NULL,
    refresh_attempt = NULL, refresh_deadline = NULL, terminal_at = clock_timestamp()
    WHERE id = p_session AND user_id = p_user AND state = 'REFRESHING'
      AND generation = p_generation AND refresh_attempt = p_attempt
    RETURNING id INTO changed;
  IF changed IS NULL THEN RETURN false; END IF;
  INSERT INTO public.bff_session_events(user_id,session_id,kind) VALUES(p_user,p_session,'REAUTH_REQUIRED');
  RETURN true;
END $$;

CREATE FUNCTION public.bff_revoke_session(p_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE owner_id uuid; target_id uuid; changed uuid;
BEGIN
  SELECT s.user_id,s.id INTO owner_id,target_id FROM public.bff_session_handle_history h
    JOIN public.bff_sessions s ON s.id = h.session_id WHERE h.handle_hash = p_hash;
  IF owner_id IS NULL THEN RETURN false; END IF;
  PERFORM 1 FROM public.bff_session_principals WHERE user_id = owner_id FOR UPDATE;
  UPDATE public.bff_sessions SET state = 'REVOKED', credential_envelope = NULL,
    refresh_attempt = NULL, refresh_deadline = NULL, terminal_at = clock_timestamp()
    WHERE id = target_id AND user_id = owner_id AND state IN ('ACTIVE','REFRESHING')
    RETURNING id INTO changed;
  IF changed IS NULL THEN RETURN false; END IF;
  INSERT INTO public.bff_session_events(user_id,session_id,kind) VALUES(owner_id,target_id,'REVOKED');
  RETURN true;
END $$;

CREATE FUNCTION public.bff_revoke_all(p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE new_epoch integer;
BEGIN
  INSERT INTO public.bff_session_principals(user_id) VALUES(p_user) ON CONFLICT DO NOTHING;
  UPDATE public.bff_session_principals SET epoch = epoch + 1 WHERE user_id = p_user RETURNING epoch INTO new_epoch;
  UPDATE public.bff_sessions SET state = 'REVOKED', credential_envelope = NULL,
    refresh_attempt = NULL, refresh_deadline = NULL, terminal_at = clock_timestamp()
    WHERE user_id = p_user AND state IN ('ACTIVE','REFRESHING');
  INSERT INTO public.bff_session_events(user_id,kind) VALUES(p_user,'ALL_REVOKED');
  RETURN new_epoch;
END $$;

ALTER TABLE public.bff_session_principals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_session_handle_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bff_session_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bff_session_principals, public.bff_login_attempts, public.bff_sessions,
  public.bff_session_handle_history, public.bff_session_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bff_session_principals, public.bff_login_attempts,
  public.bff_sessions, public.bff_session_handle_history, public.bff_session_events TO service_role;

-- All eight routines are private backend operations, including read and logout.
DO $$ DECLARE routine regprocedure;
BEGIN
  FOR routine IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY(ARRAY['bff_begin_login','bff_create_session',
      'bff_read_session','bff_claim_refresh','bff_finish_refresh','bff_fail_refresh',
      'bff_revoke_session','bff_revoke_all'])
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', routine);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', routine);
  END LOOP;
END $$;
COMMIT;
