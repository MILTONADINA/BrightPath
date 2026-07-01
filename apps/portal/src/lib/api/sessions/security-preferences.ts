import { backendApi } from '../backendApi';

// ----------------------------------------------------------------------------
// USER SECURITY PREFERENCES (per-user, distinct from the tenant password policy
// in ./extended.ts). Persisted via GET/PUT /security/user-preferences;
// user_id/tenant_id are derived from the caller's JWT server-side, never sent.
// ----------------------------------------------------------------------------

/**
 * Per-user security & privacy preferences backing the Settings > Security page
 * (2FA, session, privacy, alerts).
 */
export interface UserSecurityPreferences {
  two_factor_enabled: boolean;
  two_factor_method: 'sms' | 'email' | 'authenticator';
  session_timeout_minutes: number;
  auto_logout_enabled: boolean;
  remember_device_enabled: boolean;
  profile_visibility: 'private' | 'school' | 'public';
  data_sharing_enabled: boolean;
  analytics_tracking_enabled: boolean;
  login_alerts_enabled: boolean;
  password_change_alerts_enabled: boolean;
  security_alerts_enabled: boolean;
}

export async function fetchUserSecurityPreferences(): Promise<UserSecurityPreferences> {
  const { data } = await backendApi.get<UserSecurityPreferences>(
    '/security/user-preferences'
  );
  return data;
}

export async function updateUserSecurityPreferences(
  prefs: Partial<UserSecurityPreferences>
): Promise<UserSecurityPreferences> {
  const { data } = await backendApi.put<UserSecurityPreferences>(
    '/security/user-preferences',
    prefs
  );
  return data;
}
