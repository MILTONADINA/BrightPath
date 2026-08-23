/**
 * Sessions & Security API Service
 *
 * Handles user sessions, MFA, and security settings.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import axios from 'axios';
import { backendApi } from '../backendApi';

// ============================================
// Types
// ============================================

export interface UserSession {
  id: string;
  user_id: string;
  ip_address: string;
  user_agent: string;
  device_type: 'desktop' | 'mobile' | 'tablet' | 'unknown';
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

// MFA status/enrolment and the derived per-user MFAMethod view live in
// ./sessions-mfa.helper (portal 300-line cap); re-exported here so importers of
// this module — and of the `@/lib/api/sessions` barrel — see the same surface.
export {
  getMFAStatus,
  enableMFA,
  disableMFA,
  fetchMFAMethods,
  setupMFAMethod,
  verifyMFAMethod,
  removeMFAMethod,
  verifyTOTPCode,
} from './sessions-mfa.helper';
export type { MFAMethod } from './sessions-mfa.helper';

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
