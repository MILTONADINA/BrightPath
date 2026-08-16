/**
 * Sessions & Security API Service
 *
 * Handles user sessions, MFA, and security settings.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import axios from 'axios';
import { backendApi } from '../backendApi';
import { getCurrentUser } from '../user-context';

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

interface UserSessionPage {
  items: UserSession[];
  pageInfo: { hasMore: boolean; nextCursor: string | null };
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
  const sessions: UserSession[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;

  do {
    const { data } = await backendApi.get<UserSessionPage>(
      `/security/sessions/${userId}`,
      { params: { limit: 100, ...(cursor ? { cursor } : {}) } },
    );
    sessions.push(...data.items);
    if (!data.pageInfo.hasMore) return sessions;

    const nextCursor = data.pageInfo.nextCursor;
    if (!nextCursor || seenCursors.has(nextCursor)) {
      throw new Error('Session inventory pagination did not advance');
    }
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  } while (cursor);

  return sessions;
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
  _userId: string
): Promise<{ enabled: boolean; method?: string; verified?: boolean }> {
  const { data } = await backendApi.get<{
    enabled: boolean;
    method?: string;
    verified?: boolean;
  }>('/security/2fa/status');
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
  try {
    const { data } = await backendApi.get<APIKey[]>('/security/api-keys');
    return Array.isArray(data) ? data : [];
  } catch (error) {
    // Tenant API-key management is not yet implemented on the backend;
    // degrade to an empty list so the page renders an empty state.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    throw error;
  }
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
  qrCode?: string;
  is_verified: boolean;
  created_at: string;
  verified_at?: string;
  last_used_at?: string;
}

// MFA is modelled per user (one enrollment); there is no GET .../methods route
// (it always 404'd — R20). Derive the zero-or-one method from /status.
export async function fetchMFAMethods(userId: string): Promise<MFAMethod[]> {
  const status = await getMFAStatus(userId);
  if (!status.enabled) return [];
  return [{
    id: userId,
    user_id: userId,
    method: (status.method as MFAMethod['method']) ?? 'totp',
    is_verified: status.verified ?? false,
    created_at: new Date().toISOString(),
  }];
}

// Enroll a method. The TOTP secret + QR are minted SERVER-SIDE by .../enable
// (otplib); the browser never generates the secret. POST .../methods never existed.
export async function setupMFAMethod(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<MFAMethod> {
  const { secret, qrCode } = await enableMFA(userId, method);
  return { id: userId, user_id: userId, method, secret, qrCode, is_verified: false, created_at: new Date().toISOString() };
}

export async function verifyMFAMethod(mfaId: string): Promise<void> {
  await backendApi.post(`/security/mfa/methods/${mfaId}/verify`);
}

export async function removeMFAMethod(mfaId: string): Promise<void> {
  await backendApi.delete(`/security/mfa/methods/${mfaId}`);
}

// Hardened server-side verifier: POST /security/mfa/:userId/verify (otplib +
// single-use backup codes). The secret is held server-side and NOT shipped from
// the browser, so `secret` is accepted for back-compat but unused. The old
// /security/mfa/verify-totp route never existed (always 404'd) — R9-32.
export async function verifyTOTPCode(
  code: string,
  _secret?: string
): Promise<{ valid: boolean; message?: string }> {
  const user = await getCurrentUser();
  if (!user?.id) return { valid: false, message: 'Not authenticated' };
  const { data } = await backendApi.post<{ valid: boolean; message?: string }>(
    `/security/mfa/${user.id}/verify`,
    { code }
  );
  return data;
}

// ============================================
