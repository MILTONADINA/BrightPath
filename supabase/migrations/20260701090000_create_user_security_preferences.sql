-- Migration: per-user security & privacy preferences.
--
-- Problem: the portal Settings > Security page (SecuritySettings.tsx) manages
-- PER-USER preferences — 2FA toggle/method, session auto-logout, remember-device,
-- profile visibility, data-sharing, analytics tracking, and login/password/security
-- alert switches. It was (mis)wired to POST /security/settings, whose DTO
-- (UpdateSecuritySettingsDto) whitelists ONLY the tenant password-policy fields
-- (require_mfa, session_timeout_minutes, password_min_length, …). Because the
-- global ValidationPipe runs forbidNonWhitelisted:true, every one of the 10
-- per-user keys made the whole request 400 — "Save Security Settings" could
-- never succeed, and on load none of the fields existed on the tenant-policy
-- response so every toggle silently rendered its default.
--
-- Solution: a dedicated user_security_preferences table (one row per user,
-- tenant-scoped) fronted by GET/PUT /security/user-preferences with its own
-- DTO. tenant_id/user_id are derived from the caller's JWT server-side, never
-- from the client body.
--
-- RLS posture: the NestJS backend reaches Postgres via the service_role
-- (rolbypassrls) and enforces tenant/user scoping in code (user_id = req.user.sub).
-- RLS is still enabled with owner-scoped policies so any direct authenticated
-- client is confined to its own row.

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_security_preferences (
  id                             uuid        NOT NULL DEFAULT gen_random_uuid(),
  tenant_id                      uuid        NOT NULL,
  user_id                        uuid        NOT NULL,
  two_factor_enabled             boolean     NOT NULL DEFAULT false,
  two_factor_method              text        NOT NULL DEFAULT 'sms',
  session_timeout_minutes        integer     NOT NULL DEFAULT 30,
  auto_logout_enabled            boolean     NOT NULL DEFAULT true,
  remember_device_enabled        boolean     NOT NULL DEFAULT true,
  profile_visibility             text        NOT NULL DEFAULT 'school',
  data_sharing_enabled           boolean     NOT NULL DEFAULT false,
  analytics_tracking_enabled     boolean     NOT NULL DEFAULT true,
  login_alerts_enabled           boolean     NOT NULL DEFAULT true,
  password_change_alerts_enabled boolean     NOT NULL DEFAULT true,
  security_alerts_enabled        boolean     NOT NULL DEFAULT true,
  created_at                     timestamptz NOT NULL DEFAULT now(),
  updated_at                     timestamptz NOT NULL DEFAULT now(),
  deleted_at                     timestamptz,
  CONSTRAINT user_security_preferences_pkey PRIMARY KEY (id),
  CONSTRAINT user_security_preferences_user_id_key UNIQUE (user_id),
  CONSTRAINT user_security_preferences_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES public.profiles (id) ON DELETE CASCADE,
  CONSTRAINT user_security_preferences_tenant_id_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants (id) ON DELETE CASCADE,
  CONSTRAINT user_security_preferences_two_factor_method_check
    CHECK (two_factor_method IN ('sms', 'email', 'authenticator')),
  CONSTRAINT user_security_preferences_profile_visibility_check
    CHECK (profile_visibility IN ('private', 'school', 'public')),
  CONSTRAINT user_security_preferences_session_timeout_check
    CHECK (session_timeout_minutes BETWEEN 1 AND 1440)
);

CREATE INDEX IF NOT EXISTS idx_user_security_preferences_tenant
  ON public.user_security_preferences (tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_security_preferences_deleted_at
  ON public.user_security_preferences (deleted_at);

-- RLS: auth.uid() wrapped in (SELECT ...) so it evaluates once per query.
ALTER TABLE public.user_security_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_security_preferences_select_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_select_own ON public.user_security_preferences
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_security_preferences_insert_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_insert_own ON public.user_security_preferences
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_security_preferences_update_own ON public.user_security_preferences;
CREATE POLICY user_security_preferences_update_own ON public.user_security_preferences
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE ON public.user_security_preferences TO authenticated;

COMMIT;
