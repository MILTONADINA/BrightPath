import { backendApi } from '../backendApi';
import type { UserSession } from './core';

// ============================================================================
// IMPERSONATION
// ============================================================================

export interface ImpersonationLog {
  id: string;
  impersonator_id: string;
  impersonator_name?: string;
  target_user_id: string;
  target_user_name?: string;
  tenant_id: string;
  tenant_name?: string;
  reason?: string;
  started_at: string;
  ended_at?: string;
  actions_performed: number;
}

export interface ImpersonationStats {
  total_sessions: number;
  active_sessions: number;
  unique_impersonators: number;
  unique_targets: number;
  avg_session_duration_minutes: number;
}

export async function fetchImpersonationLogs(
  limit = 100
): Promise<ImpersonationLog[]> {
  const { data } = await backendApi.get<ImpersonationLog[]>('/security/impersonation/logs', {
    params: { limit },
  });
  return data;
}

export async function fetchImpersonationStats(): Promise<ImpersonationStats> {
  const { data } = await backendApi.get<ImpersonationStats>('/security/impersonation/stats');
  return data;
}

export async function endImpersonationSession(sessionId: string): Promise<void> {
  await backendApi.post(`/security/impersonation/${sessionId}/end`);
}

export async function logImpersonationAction(
  sessionId: string,
  action: string
): Promise<void> {
  await backendApi.post(`/security/impersonation/${sessionId}/log-action`, { action });
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

export interface AuthSession {
  id: string;
  user_id: string;
  tenant_id: string;
  access_token: string;
  refresh_token?: string;
  expires_at: string;
  created_at: string;
}

export interface SessionWithDetails extends UserSession {
  user_name?: string;
  user_email?: string;
  tenant_name?: string;
}

export interface TenantSessionSettings {
  max_concurrent_sessions: number;
  session_timeout_minutes: number;
  require_mfa: boolean;
  idle_timeout_minutes: number;
}

export async function getAuthSession(): Promise<AuthSession | null> {
  try {
    const { data } = await backendApi.get<AuthSession>('/security/session/current');
    return data;
  } catch {
    return null;
  }
}

export async function fetchUserSessionsWithDetails(
  userId: string
): Promise<SessionWithDetails[]> {
  const { data } = await backendApi.get<SessionWithDetails[]>(
    `/security/sessions/${userId}/details`
  );
  return data;
}

export async function fetchTenantSessionSettings(): Promise<TenantSessionSettings> {
  const { data } = await backendApi.get<TenantSessionSettings>('/security/session-settings');
  return data;
}

export async function deleteUserSessions(
  userId: string,
  sessionIds: string[]
): Promise<void> {
  await backendApi.post(`/security/sessions/${userId}/delete`, { sessionIds });
}

export async function signOutGlobally(userId: string): Promise<void> {
  await backendApi.post(`/security/sessions/${userId}/sign-out-all`);
}

export async function updateSessionActivity(sessionId: string): Promise<void> {
  await backendApi.post(`/security/sessions/${sessionId}/activity`);
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

export interface AuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  old_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export async function fetchAuditLogs(
  filters?: { userId?: string; action?: string; limit?: number }
): Promise<AuditLog[]> {
  const { data } = await backendApi.get<AuditLog[]>('/security/audit-logs', {
    params: filters,
  });
  return data;
}

export async function createAuditLog(
  log: Omit<AuditLog, 'id' | 'created_at'>
): Promise<AuditLog> {
  const { data } = await backendApi.post<AuditLog>('/security/audit-logs', log);
  return data;
}

// ============================================================================
// SECURITY SETTINGS
// ============================================================================

export interface SecuritySettings {
  require_mfa: boolean;
  session_timeout_minutes: number;
  password_min_length: number;
  password_require_special: boolean;
  max_login_attempts: number;
  lockout_duration_minutes: number;
  ip_whitelist_enabled: boolean;
}

export async function fetchSecuritySettings(): Promise<SecuritySettings> {
  const { data } = await backendApi.get<SecuritySettings>('/security/settings');
  return data;
}

/**
 * Returns default security settings for initialization
 * Used by Settings page when no tenant-specific settings exist
 */
export function getDefaultSecuritySettings(): SecuritySettings {
  return {
    require_mfa: false,
    session_timeout_minutes: 60,
    password_min_length: 8,
    password_require_special: true,
    max_login_attempts: 5,
    lockout_duration_minutes: 15,
    ip_whitelist_enabled: false,
  };
}

// ============================================================================
// USER SESSIONS (Additional)
// ============================================================================

export async function fetchActiveUserSessions(
  limit = 100
): Promise<UserSession[]> {
  const { data } = await backendApi.get<UserSession[]>('/security/sessions/active', {
    params: { limit },
  });
  return data;
}

export async function revokeUserSession(sessionId: string): Promise<void> {
  await backendApi.delete(`/security/sessions/${sessionId}`);
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await backendApi.post(`/security/sessions/${userId}/revoke-all`);
}

// ============================================================================
// MFA SETTINGS
// ============================================================================

export interface MFASettings {
  mfa_enabled: boolean;
  mfa_method?: 'totp' | 'sms' | 'email';
  backup_codes_remaining: number;
  last_verified?: string;
}

export async function fetchMFASettings(userId: string): Promise<MFASettings | null> {
  try {
    const { data } = await backendApi.get<MFASettings>(`/security/mfa/${userId}/settings`);
    return data;
  } catch {
    return null;
  }
}

export async function setupMFASettings(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<{ secret?: string; qrCode?: string }> {
  const { data } = await backendApi.post<{ secret?: string; qrCode?: string }>(
    `/security/mfa/${userId}/setup`,
    { method }
  );
  return data;
}

export async function enableMFASettings(
  userId: string,
  verificationCode: string
): Promise<void> {
  await backendApi.post(`/security/mfa/${userId}/enable`, { code: verificationCode });
}

export async function disableMFASettings(userId: string): Promise<void> {
  await backendApi.post(`/security/mfa/${userId}/disable`);
}
