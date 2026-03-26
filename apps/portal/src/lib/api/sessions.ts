/**
 * Sessions & Security API Service
 *
 * Handles user sessions, MFA, and security settings.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface UserSession {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  device_type: 'desktop' | 'mobile' | 'tablet';
  location?: string;
  is_current: boolean;
  created_at: string;
  last_active_at: string;
  expires_at: string;
}

export interface SecurityEvent {
  id: string;
  user_id: string;
  event_type:
    | 'login'
    | 'logout'
    | 'password_change'
    | 'mfa_enabled'
    | 'mfa_disabled'
    | 'suspicious_activity';
  ip_address: string;
  user_agent: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

// ============================================
// Sessions
// ============================================

export async function fetchUserSessions(userId: string): Promise<UserSession[]> {
  const { data } = await backendApi.get<UserSession[]>(`/security/sessions/${userId}`);
  return data;
}

export async function terminateSession(sessionId: string): Promise<void> {
  await backendApi.delete(`/security/sessions/${sessionId}`);
}

export async function terminateAllOtherSessions(
  userId: string,
  currentSessionId: string
): Promise<void> {
  await backendApi.post(`/security/sessions/${userId}/terminate-others`, {
    currentSessionId,
  });
}

// ============================================
// Security Events
// ============================================

export async function fetchSecurityEvents(
  userId: string,
  limit = 50
): Promise<SecurityEvent[]> {
  const { data } = await backendApi.get<SecurityEvent[]>(`/security/events/${userId}`, {
    params: { limit },
  });
  return data;
}

export async function logSecurityEvent(
  event: Omit<SecurityEvent, 'id' | 'created_at'>
): Promise<SecurityEvent> {
  const { data } = await backendApi.post<SecurityEvent>('/security/events', event);
  return data;
}

// ============================================
// MFA
// ============================================

export async function getMFAStatus(
  userId: string
): Promise<{ enabled: boolean; method?: string }> {
  const { data } = await backendApi.get<{ enabled: boolean; method?: string }>(
    `/security/mfa/${userId}/status`
  );
  return data;
}

export async function enableMFA(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<{ secret?: string; qrCode?: string }> {
  const { data } = await backendApi.post<{ secret?: string; qrCode?: string }>(
    `/security/mfa/${userId}/enable`,
    { method }
  );
  return data;
}

export async function disableMFA(userId: string): Promise<void> {
  await backendApi.post(`/security/mfa/${userId}/disable`);
}

// ============================================
// Security Settings
// ============================================

export async function getSecuritySettings(_tenantId?: string) {
  const { data } = await backendApi.get('/security/settings');
  return data;
}

export async function updateSecuritySettings(
  _tenantId: string,
  settings: {
    require_mfa?: boolean;
    session_timeout_minutes?: number;
    password_min_length?: number;
    password_require_special?: boolean;
    max_login_attempts?: number;
  }
) {
  const { data } = await backendApi.post('/security/settings', settings);
  return data;
}

// ============================================
// API Keys
// ============================================

export interface APIKey {
  id: string;
  tenant_id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  rate_limit: number;
  expires_at?: string;
  last_used_at?: string;
  is_active: boolean;
  created_at: string;
}

export async function fetchAPIKeys(): Promise<APIKey[]> {
  const { data } = await backendApi.get<APIKey[]>('/security/api-keys');
  return data;
}

export async function createAPIKey(params: {
  name: string;
  permissions: string[];
  rate_limit?: number;
  expires_at?: string;
}): Promise<{ key: APIKey; secret: string }> {
  const { data } = await backendApi.post<{ key: APIKey; secret: string }>(
    '/security/api-keys',
    params
  );
  return data;
}

export async function revokeAPIKey(id: string): Promise<void> {
  await backendApi.delete(`/security/api-keys/${id}`);
}

// ============================================
// Error Logs
// ============================================

export interface ErrorLog {
  id: string;
  tenant_id?: string;
  user_id?: string;
  error_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  stack_trace?: string;
  context: unknown;
  resolved: boolean;
  resolved_at?: string;
  resolved_by?: string;
  created_at: string;
}

export async function fetchErrorLogs(
  _tenantId?: string,
  limit = 100
): Promise<ErrorLog[]> {
  const { data } = await backendApi.get<ErrorLog[]>('/security/error-logs', {
    params: { limit },
  });
  return data;
}

export async function createErrorLog(
  errorLog: Omit<ErrorLog, 'id' | 'created_at' | 'resolved' | 'resolved_at' | 'resolved_by'>
): Promise<ErrorLog> {
  const { data } = await backendApi.post<ErrorLog>('/security/error-logs', errorLog);
  return data;
}

export async function resolveErrorLog(errorId: string): Promise<void> {
  await backendApi.post(`/security/error-logs/${errorId}/resolve`);
}

// ============================================
// MFA Methods
// ============================================

export interface MFAMethod {
  id: string;
  user_id: string;
  method: 'totp' | 'sms' | 'email';
  secret?: string;
  is_verified: boolean;
  created_at: string;
  verified_at?: string;
  last_used_at?: string;
}

export async function fetchMFAMethods(userId: string): Promise<MFAMethod[]> {
  const { data } = await backendApi.get<MFAMethod[]>(`/security/mfa/${userId}/methods`);
  return data;
}

export async function setupMFAMethod(
  userId: string,
  method: 'totp' | 'sms' | 'email',
  secret?: string
): Promise<MFAMethod> {
  const { data } = await backendApi.post<MFAMethod>(`/security/mfa/${userId}/methods`, {
    method,
    secret,
  });
  return data;
}

export async function getMFAMethodWithSecret(
  mfaId: string,
  userId: string
): Promise<MFAMethod | null> {
  const { data } = await backendApi.get<MFAMethod | null>(
    `/security/mfa/${userId}/methods/${mfaId}`
  );
  return data;
}

export async function verifyMFAMethod(mfaId: string): Promise<void> {
  await backendApi.post(`/security/mfa/methods/${mfaId}/verify`);
}

export async function removeMFAMethod(mfaId: string): Promise<void> {
  await backendApi.delete(`/security/mfa/methods/${mfaId}`);
}

export async function verifyTOTPCode(
  code: string,
  secret: string
): Promise<{ valid: boolean; message?: string }> {
  const { data } = await backendApi.post<{ valid: boolean; message?: string }>(
    '/security/mfa/verify-totp',
    { code, secret }
  );
  return data;
}

// ============================================
// Backup Codes
// ============================================

export interface BackupCode {
  id: string;
  user_id: string;
  code_hash: string;
  is_used: boolean;
  used_at?: string;
  created_at: string;
}

export async function generateBackupCodes(userId: string): Promise<string[]> {
  const { data } = await backendApi.post<{ codes: string[] }>(
    `/security/mfa/${userId}/backup-codes`
  );
  return data.codes;
}

export async function fetchBackupCodesStatus(
  userId: string
): Promise<{ total: number; used: number }> {
  const { data } = await backendApi.get<{ total: number; used: number }>(
    `/security/mfa/${userId}/backup-codes/status`
  );
  return data;
}

export async function validateBackupCode(
  userId: string,
  code: string
): Promise<{ valid: boolean }> {
  const { data } = await backendApi.post<{ valid: boolean }>(
    `/security/mfa/${userId}/backup-codes/validate`,
    { code }
  );
  return data;
}

// ============================================
// Trusted Devices
// ============================================

export interface TrustedDevice {
  id: string;
  user_id: string;
  device_fingerprint: string;
  device_name: string;
  device_type: string;
  browser: string;
  os: string;
  ip_address: string;
  last_used_at: string;
  created_at: string;
}

export async function fetchTrustedDevices(userId: string): Promise<TrustedDevice[]> {
  const { data } = await backendApi.get<TrustedDevice[]>(
    `/security/devices/${userId}/trusted`
  );
  return data;
}

export async function addTrustedDevice(
  userId: string,
  deviceInfo: Omit<TrustedDevice, 'id' | 'user_id' | 'created_at' | 'last_used_at'>
): Promise<TrustedDevice> {
  const { data } = await backendApi.post<TrustedDevice>(
    `/security/devices/${userId}/trusted`,
    deviceInfo
  );
  return data;
}

export async function removeTrustedDevice(deviceId: string): Promise<void> {
  await backendApi.delete(`/security/devices/trusted/${deviceId}`);
}

export async function checkTrustedDevice(
  userId: string,
  fingerprint: string
): Promise<{ isTrusted: boolean }> {
  const { data } = await backendApi.post<{ isTrusted: boolean }>(
    `/security/devices/${userId}/check`,
    { fingerprint }
  );
  return data;
}

// ============================================
// Login Attempts
// ============================================

export interface LoginAttempt {
  id: string;
  user_id?: string;
  email: string;
  ip_address: string;
  user_agent: string;
  success: boolean;
  failure_reason?: string;
  created_at: string;
}

export async function fetchLoginAttempts(
  userId: string,
  limit = 20
): Promise<LoginAttempt[]> {
  const { data } = await backendApi.get<LoginAttempt[]>(
    `/security/login-attempts/${userId}`,
    { params: { limit } }
  );
  return data;
}

export async function logLoginAttempt(
  attempt: Omit<LoginAttempt, 'id' | 'created_at'>
): Promise<void> {
  await backendApi.post('/security/login-attempts', attempt);
}

export async function getFailedLoginCount(
  _identifier: string,
  _windowMinutes = 30
): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/security/login-attempts/failed-count');
  return data.count;
}

export async function clearLoginAttempts(userId: string): Promise<void> {
  await backendApi.delete(`/security/login-attempts/${userId}`);
}

// ============================================
// IP Whitelist
// ============================================

export interface IPWhitelistEntry {
  id: string;
  tenant_id: string;
  ip_address: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  expires_at?: string;
}

export async function fetchIPWhitelist(): Promise<IPWhitelistEntry[]> {
  const { data } = await backendApi.get<IPWhitelistEntry[]>('/security/ip-whitelist');
  return data;
}

export async function addIPToWhitelist(
  entry: Omit<IPWhitelistEntry, 'id' | 'created_at'>
): Promise<IPWhitelistEntry> {
  const { data } = await backendApi.post<IPWhitelistEntry>('/security/ip-whitelist', entry);
  return data;
}

export async function removeIPFromWhitelist(id: string): Promise<void> {
  await backendApi.delete(`/security/ip-whitelist/${id}`);
}

export async function checkIPWhitelist(
  ip: string,
  _tenantId?: string
): Promise<{ isWhitelisted: boolean }> {
  const { data } = await backendApi.post<{ isWhitelisted: boolean }>(
    '/security/ip-whitelist/check',
    { ip }
  );
  return data;
}

// ============================================================================
// SECURITY AUDIT EVENTS
// ============================================================================

export interface SecurityAuditEvent {
  id: string;
  tenant_id: string;
  user_id?: string;
  event_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  ip_address?: string;
  user_agent?: string;
  metadata?: Record<string, unknown>;
  resolved: boolean;
  resolved_at?: string;
  resolved_by?: string;
  created_at: string;
}

export async function fetchSecurityAuditEvents(
  limit = 100
): Promise<SecurityAuditEvent[]> {
  const { data } = await backendApi.get<SecurityAuditEvent[]>('/security/audit-events', {
    params: { limit },
  });
  return data;
}

export async function createSecurityAuditEvent(
  event: Omit<SecurityAuditEvent, 'id' | 'created_at' | 'resolved' | 'resolved_at' | 'resolved_by'>
): Promise<SecurityAuditEvent> {
  const { data } = await backendApi.post<SecurityAuditEvent>('/security/audit-events', event);
  return data;
}

export async function resolveSecurityAuditEvent(eventId: string): Promise<void> {
  await backendApi.post(`/security/audit-events/${eventId}/resolve`);
}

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
