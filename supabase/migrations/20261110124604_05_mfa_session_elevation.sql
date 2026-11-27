-- Feature 05 FR-004 / FR-014 / US-05.4 (SECURITY_SPEC 1.6, BP-BLUEPRINT-0148/0149/0150).
-- Provider-owned MFA elevation of ONE provider session. No factor secret, no
-- code, no otpauth URI is ever stored. Closed control-plane class (principal +
-- provider session scoped, like bff_session_principals): no tenant_id, no
-- client grant, server-derived scope only (the authenticated subject and the
-- session id of its verified provider token).
-- Requires 20260906020000_durable_bff_sessions.sql (bff_session_principals).
BEGIN;

CREATE TABLE public.auth_mfa_elevations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_user_id uuid NOT NULL
    REFERENCES public.bff_session_principals(user_id) ON DELETE CASCADE,
  provider_session_id text NOT NULL
    CHECK (provider_session_id ~ '^[A-Za-z0-9._:-]{1,128}$'),
  factor_id text NOT NULL CHECK (factor_id ~ '^[A-Za-z0-9-]{1,64}$'),
  principal_epoch integer NOT NULL CHECK (principal_epoch >= 0),
  elevated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_at timestamptz,
  CHECK (revoked_at IS NULL OR revoked_at >= elevated_at)
);

-- Exactly one live elevation per (subject, provider session): the CAS target.
CREATE UNIQUE INDEX auth_mfa_elevations_live
  ON public.auth_mfa_elevations(subject_user_id, provider_session_id)
  WHERE revoked_at IS NULL;
CREATE INDEX auth_mfa_elevations_subject
  ON public.auth_mfa_elevations(subject_user_id, elevated_at);

-- Elevate one session. Binds the row to the subject's CURRENT principal epoch,
-- so any later bff_revoke_all (factor removal/replacement, recovery, operator
-- reset) makes it non-assurance in the same commit. Returns false when the
-- session already holds a live elevation (replay / concurrent challenge).
CREATE FUNCTION public.auth_mfa_elevate(p_user uuid, p_session text, p_factor text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE current_epoch integer; created uuid;
BEGIN
  INSERT INTO public.bff_session_principals(user_id) VALUES (p_user) ON CONFLICT DO NOTHING;
  SELECT epoch INTO STRICT current_epoch
    FROM public.bff_session_principals WHERE user_id = p_user FOR SHARE;
  -- A row from an older epoch is already dead assurance; retire it so the
  -- live-row unique index does not block a legitimate new elevation.
  UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
    WHERE subject_user_id = p_user AND provider_session_id = p_session
      AND revoked_at IS NULL AND principal_epoch <> current_epoch;
  INSERT INTO public.auth_mfa_elevations(subject_user_id, provider_session_id, factor_id, principal_epoch)
    VALUES (p_user, p_session, p_factor, current_epoch)
    ON CONFLICT (subject_user_id, provider_session_id) WHERE revoked_at IS NULL DO NOTHING
    RETURNING id INTO created;
  RETURN created IS NOT NULL;
END $$;

-- Revoke every live elevation of a subject (factor removal or replacement).
CREATE FUNCTION public.auth_mfa_drop_elevations(p_user uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE dropped integer;
BEGIN
  UPDATE public.auth_mfa_elevations SET revoked_at = clock_timestamp()
    WHERE subject_user_id = p_user AND revoked_at IS NULL;
  GET DIAGNOSTICS dropped = ROW_COUNT;
  RETURN dropped;
END $$;

ALTER TABLE public.auth_mfa_elevations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.auth_mfa_elevations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auth_mfa_elevations TO service_role;
CREATE POLICY auth_mfa_elevations_deny_direct ON public.auth_mfa_elevations
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON FUNCTION public.auth_mfa_elevate(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_mfa_elevate(uuid, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.auth_mfa_drop_elevations(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auth_mfa_drop_elevations(uuid) TO service_role;

COMMENT ON TABLE public.auth_mfa_elevations IS
  'Feature 05 FR-004/FR-014: provider-owned MFA elevation of one provider session. No factor secret or code. Closed control-plane class; no client grant. Assurance only while unrevoked AND principal_epoch = bff_session_principals.epoch.';

COMMIT;
