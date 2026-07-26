import { isAuthHookConfigured } from '../auth/auth-hook-secret.guard';

/**
 * Which tenant security controls the BACKEND actually enforces.
 *
 * Every field of tenant_security_settings used to be persisted by
 * POST /security/settings and echoed back by GET, so a school's compliance
 * screen presented all of them as active while the backend read none of them.
 * An operator could switch on mandatory MFA and a 3-attempt lockout and be
 * protected by neither. Rather than let a UI keep inferring enforcement from
 * "the value saved", the API now states it explicitly.
 *
 * This is a property of the CODE, not of a tenant's row, so it is a constant.
 * When a control becomes enforced, flip it here in the same change.
 */
export interface SecurityEnforcementView {
  /** MfaPolicyGuard 403s a caller with no verified factor. */
  require_mfa: boolean;
  /**
   * True only when the attested login-attempt ingest is switched on
   * (AUTH_HOOK_SECRET set). Without it nothing records a FAILED sign-in, so
   * checkAndLockAccount can never fire and no account would ever lock —
   * reporting true in that state would be the same lie this file exists to
   * end. The thresholds themselves always come from the tenant's settings.
   */
  lockout: boolean;
  /**
   * Password rules cannot be applied per-tenant: passwords are set directly
   * against Supabase Auth, which holds ONE project-wide policy, and never pass
   * through this API. Configure the minimum length and character requirements
   * in the Supabase project's auth settings instead.
   */
  password_policy: boolean;
  /** No component reads tenant_security_settings.ip_whitelist. */
  ip_whitelist: boolean;
  /**
   * Session policy: session_timeout_minutes plus the five fields saved by
   * PATCH /auth/session-settings (idle_timeout_minutes, absolute_timeout_hours,
   * max_concurrent_sessions, require_2fa_after_days, remember_me_days). All six
   * are persisted and echoed back; NONE has an enforcement read. Access-token
   * lifetime is governed by Supabase Auth, not by these values.
   */
  session_policy: boolean;
  /** Human-readable caveats for anything partially enforced. */
  notes: string[];
}

/**
 * Enforcement is a property of the CODE and of the deployment's configuration,
 * so it is computed rather than hardcoded — a control that depends on an unset
 * env var must report false, not "true in principle".
 */
export function buildEnforcement(): SecurityEnforcementView {
  const lockout = isAuthHookConfigured();
  return {
    require_mfa: true,
    lockout,
    password_policy: false,
    ip_whitelist: false,
    session_policy: false,
    notes: [
      lockout
        ? 'Account lockout applies to failed sign-ins reported by the identity ' +
          'provider. A locked account is refused API access immediately and ' +
          'auto-unlocks after the configured duration.'
        : 'Account lockout is NOT active: the identity provider is not yet ' +
          'reporting failed sign-ins to this deployment, so the configured ' +
          'attempt limit has no effect.',
      'Password minimum length and special-character rules are enforced by ' +
        'Supabase Auth project-wide, not per school.',
      'IP allow-listing is stored but not yet enforced.',
      'Session timeout and concurrency limits are stored but not yet enforced; ' +
        'access-token lifetime is governed by Supabase Auth. Signed-in devices ' +
        'ARE now tracked and can be revoked individually.',
    ],
  };
}
