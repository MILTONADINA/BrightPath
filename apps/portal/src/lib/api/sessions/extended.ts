import { backendApi } from '../backendApi';
import type { UserSession } from './core';
import {
  mapAuditLogs,
  type AuditLog,
  type AuditLogFilters,
  type BackendAuditLogRow,
} from './audit-log-mapper';
export type { AuditLog, AuditLogFilters } from './audit-log-mapper';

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

export interface ImpersonationLogFilters {
  startDate?: string;
  endDate?: string;
  impersonatorId?: string;
  impersonatedId?: string;
  isActive?: boolean;
  limit?: number;
}

// The backend derives tenant_id from the caller's JWT — it is NEVER sent from
// the client. Real route is GET /auth/impersonation/logs (ImpersonationLogsQueryDto).
export async function fetchImpersonationLogs(
  filters?: ImpersonationLogFilters
): Promise<ImpersonationLog[]> {
  const params: Record<string, string | number> = {
    limit: filters?.limit ?? 100,
  };
  if (filters?.startDate) params.startDate = filters.startDate;
  if (filters?.endDate) params.endDate = filters.endDate;
  if (filters?.impersonatorId) params.impersonatorId = filters.impersonatorId;
  if (filters?.impersonatedId) params.impersonatedId = filters.impersonatedId;
  if (filters?.isActive !== undefined) params.isActive = String(filters.isActive);
  const { data } = await backendApi.get<ImpersonationLog[]>('/auth/impersonation/logs', {
    params,
  });
  return data;
}

// Real route is GET /auth/impersonation/stats (ImpersonationStatsQueryDto).
export async function fetchImpersonationStats(
  periodDays = 30
): Promise<ImpersonationStats> {
  const { data } = await backendApi.get<ImpersonationStats>('/auth/impersonation/stats', {
    params: { periodDays },
  });
  return data;
}

export async function endImpersonationSession(sessionId: string): Promise<void> {
  await backendApi.post(`/auth/impersonation/${sessionId}/end`);
}

export async function logImpersonationAction(
  sessionId: string,
  action: string
): Promise<void> {
  await backendApi.post(`/auth/impersonation/${sessionId}/log-action`, { action });
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

export interface AuthSession {
  id: string;
  user_id: string;
  tenant_id: string;
  /** Device-session identifier (Supabase `session_id`) — NOT a bearer token. */
  session_id: string;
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

export async function fetchAuditLogs(
  filters?: AuditLogFilters
): Promise<AuditLog[]> {
  const requestedLimit = Number.isFinite(filters?.limit)
    ? Math.trunc(filters?.limit as number)
    : 100;
  const params: Record<string, string | number> = {
    limit: Math.min(100, Math.max(1, requestedLimit)),
    page: Math.max(1, Math.trunc(filters?.page ?? 1)),
  };
  if (filters?.action) params.action = filters.action;
  if (filters?.entity_type) params.entity_type = filters.entity_type;
  if (filters?.user_id ?? filters?.userId) {
    params.user_id = (filters?.user_id ?? filters?.userId) as string;
  }
  if (filters?.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters?.dateTo) params.dateTo = filters.dateTo;

  const { data } = await backendApi.get<{
    data: BackendAuditLogRow[];
    meta: { page: number; limit: number; hasMore: boolean };
  }>('/settings/audit-logs', {
    params,
  });
  return mapAuditLogs(data.data);
}

/**
 * Body accepted by the backend audit-write route POST /audit-logs
 * (AuditController + CreateAuditLogDto). tenant_id and user_id are derived
 * server-side from the caller's JWT and are intentionally NOT sent — the DTO
 * does not whitelist them and the global ValidationPipe runs
 * forbidNonWhitelisted, so any extra key (tenant_id, user_id, old_values,
 * new_values, ip_address, user_agent, …) would deterministically 400.
 */
export interface CreateAuditLogInput {
  action: string;
  entity_type?: string;
  /** Must be a UUID v4 when supplied (CreateAuditLogDto @IsUUID('4')). */
  entity_id?: string;
  metadata?: Record<string, unknown>;
}

export async function createAuditLog(
  log: CreateAuditLogInput
): Promise<AuditLog> {
  // POST /audit-logs is the real registered write route (AuditController).
  // The old target /security/audit-logs only has a @Get, so it 404'd.
  const body: CreateAuditLogInput = { action: log.action };
  if (log.entity_type) body.entity_type = log.entity_type;
  if (log.entity_id) body.entity_id = log.entity_id;
  if (log.metadata) body.metadata = log.metadata;
  const { data } = await backendApi.post<AuditLog>('/audit-logs', body);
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

// Mirrors GET /security/mfa/:userId/status (SecurityMfaService.getMFAStatus).
export interface MFASettings {
  enabled: boolean;
  method?: 'totp' | 'sms' | 'email';
  verified: boolean;
}

export async function fetchMFASettings(userId: string): Promise<MFASettings | null> {
  try {
    // Real read route is `:userId/status`; there is no `/settings` route, so the
    // old path 404'd and the config card (Enable/Disable) never rendered.
    const { data } = await backendApi.get<MFASettings>(`/security/mfa/${userId}/status`);
    return data;
  } catch {
    return null;
  }
}

export async function setupMFASettings(
  userId: string,
  method: 'totp' | 'sms' | 'email'
): Promise<{ secret?: string; qrCode?: string; backupCodes?: string[] }> {
  // `:userId/enable` returns the secret + QR + backup codes (EnableMfaDto.method).
  const { data } = await backendApi.post<{
    secret?: string;
    qrCode?: string;
    backupCodes?: string[];
  }>(`/security/mfa/${userId}/enable`, { method });
  return data;
}

export async function enableMFASettings(userId: string, code: string): Promise<void> {
  // Completing enrollment is the VERIFY step. `{ code }` on /enable 400s
  // (EnableMfaDto wants `method`); the real route is :userId/verify (VerifyMfaDto).
  await backendApi.post(`/security/mfa/${userId}/verify`, { code });
}

export async function disableMFASettings(userId: string): Promise<void> {
  await backendApi.post(`/security/mfa/${userId}/disable`);
}
