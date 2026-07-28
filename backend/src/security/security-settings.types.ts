import {
  buildEnforcement,
  SecurityEnforcementView,
} from './security-enforcement';

/** Portal SecuritySettings shape. */
export interface SecuritySettingsView {
  require_mfa: boolean;
  session_timeout_minutes: number;
  password_min_length: number;
  password_require_special: boolean;
  max_login_attempts: number;
  lockout_duration_minutes: number;
  ip_whitelist_enabled: boolean;
  /**
   * Which of the controls above the BACKEND actually enforces.
   *
   * Every field here used to be persisted and echoed back, so the compliance
   * screen presented all of them as active while the backend read none of
   * them. Rather than let the UI keep inferring enforcement from "the value
   * saved", the API now states it. A control reported false must not be shown
   * as protecting the tenant.
   */
  enforcement: SecurityEnforcementView;
}

/** Portal SessionSettings shape — mirrors the PATCH payload persisted in
 *  tenant_settings so the GET round-trips every saved field. */
export interface TenantSessionSettingsView {
  idle_timeout_minutes: number;
  absolute_timeout_hours: number;
  remember_me_days: number;
  max_concurrent_sessions: number;
  require_2fa_after_days: number;
}

export const DEFAULT_SESSION_SETTINGS: TenantSessionSettingsView = {
  idle_timeout_minutes: 30,
  absolute_timeout_hours: 24,
  remember_me_days: 30,
  max_concurrent_sessions: 5,
  require_2fa_after_days: 7,
};

export const DEFAULT_SETTINGS: Omit<SecuritySettingsView, 'enforcement'> = {
  require_mfa: false,
  session_timeout_minutes: 60,
  password_min_length: 8,
  password_require_special: true,
  max_login_attempts: 5,
  lockout_duration_minutes: 15,
  ip_whitelist_enabled: false,
};

// Re-exported so the enforcement block travels with the view it describes.
export { buildEnforcement };
export type { SecurityEnforcementView };
