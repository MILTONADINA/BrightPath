/**
 * Sessions & Security API Service
 *
 * Handles user sessions, MFA, and security settings.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import axios from 'axios';
import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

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
  return fetchAllRows<UserSession>(async (cursor) => {
    const { data } = await backendApi.get<UserSessionPage>(
      `/security/sessions/${userId}`,
      { params: { limit: 100, ...(cursor ? { cursor } : {}) } },
    );
    return {
      data: data.items,
      meta: {
        hasMore: data.pageInfo.hasMore,
        nextCursor: data.pageInfo.nextCursor,
      },
    };
  }, { resource: 'Session inventory' });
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
  expires_at?: string | null;
  last_used_at?: string | null;
  is_active: boolean;
  status: 'active' | 'expired' | 'revoked';
  created_at: string;
}

export interface APIKeyEnforcement {
  authenticates_requests: boolean;
  scopes_enforced: boolean;
  rate_limit_enforced: boolean;
  expiry_enforced: boolean;
  notes: string[];
}

export interface APIKeyCreateResponse {
  key: APIKey;
  secret: string;
  enforcement: APIKeyEnforcement;
}

interface APIKeyPage {
  items: APIKey[];
  total: number;
  pageInfo: { hasMore: boolean; nextCursor: string | null };
  enforcement: APIKeyEnforcement;
}

export interface APIKeyInventory {
  keys: APIKey[];
  enforcement: APIKeyEnforcement | null;
}

export function canIssueAPIKeys(
  enforcement: APIKeyEnforcement | null | undefined,
): boolean {
  return Boolean(
    enforcement?.authenticates_requests &&
    enforcement.scopes_enforced &&
    enforcement.rate_limit_enforced &&
    enforcement.expiry_enforced,
  );
}

export async function fetchAPIKeyInventory(): Promise<APIKeyInventory> {
  try {
    let enforcement: APIKeyEnforcement | null = null;
    const keys = await fetchAllRows<APIKey>(async (cursor) => {
      const { data } = await backendApi.get<APIKeyPage>('/security/api-keys', {
        params: { limit: 100, ...(cursor ? { cursor } : {}) },
      });
      if (!data.enforcement) {
        throw new Error('API-key enforcement status is missing from the server response');
      }
      enforcement ??= data.enforcement;
      return {
        data: data.items,
        meta: {
          hasMore: data.pageInfo.hasMore,
          nextCursor: data.pageInfo.nextCursor,
        },
      };
    }, { resource: 'API-key inventory' });
    return { keys, enforcement };
  } catch (error) {
    // A legacy backend with no management route cannot issue a usable key.
    // Preserve the explicit unknown enforcement state instead of pretending
    // that an empty list means authenticated API-key access is available.
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return { keys: [], enforcement: null };
    }
    throw error;
  }
}

export async function fetchAPIKeys(): Promise<APIKey[]> {
  return (await fetchAPIKeyInventory()).keys;
}

export async function createAPIKey(params: {
  name: string;
  permissions: string[];
  rate_limit?: number;
  expires_at?: string;
}): Promise<APIKeyCreateResponse> {
  const { data } = await backendApi.post<APIKeyCreateResponse>(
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
