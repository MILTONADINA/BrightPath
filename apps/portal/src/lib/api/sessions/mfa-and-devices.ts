import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '../backendApi';
import {
  fetchSecurityAuditEventPage,
  type SecurityAuditEventFilters,
} from './security-audit-pages';

export { fetchAllSecurityAuditEvents } from './security-audit-pages';

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

// ============================================
// MFA Settings
// ============================================

// Uses the current-user status endpoint, which is reachable during mandatory MFA setup.
export interface MFASettings {
  enabled: boolean;
  method?: 'totp';
  verified: boolean;
}

export async function fetchMFASettings(_userId: string): Promise<MFASettings | null> {
  const { data } = await backendApi.get<MFASettings | null>(
    at('Security2faController_status')
  );
  return data;
}

export async function setupMFASettings(
  userId: string,
  method: 'totp'
): Promise<{ secret?: string; qrCode?: string; backupCodes?: string[] }> {
  const { data } = await backendApi.post<{
    secret?: string;
    qrCode?: string;
    backupCodes?: string[];
  }>(at('SecurityMfaController_enableMfa', userId), { method });
  return data;
}

export async function enableMFASettings(userId: string, code: string): Promise<void> {
  await backendApi.post(at('SecurityMfaController_verifyMfa', userId), { code });
}

export async function disableMFASettings(_userId: string): Promise<void> {
  await backendApi.post(at('Security2faController_disable'));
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
    at('SecurityMfaController_regenerateBackupCodes', userId)
  );
  return data.codes;
}

export async function fetchBackupCodesStatus(
  userId: string
): Promise<{ total: number; used: number }> {
  const { data } = await backendApi.get<{ total: number; used: number }>(
    at('SecurityMfaBackupCodesController_status', userId)
  );
  return data;
}

export async function validateBackupCode(
  userId: string,
  code: string
): Promise<{ valid: boolean }> {
  const { data } = await backendApi.post<{ valid: boolean }>(
    at('SecurityMfaBackupCodesController_validate', userId),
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
    at('SecurityDevicesController_getTrustedDevices', userId)
  );
  return data;
}

export async function addTrustedDevice(
  userId: string,
  deviceInfo: Omit<TrustedDevice, 'id' | 'user_id' | 'created_at' | 'last_used_at'>
): Promise<TrustedDevice> {
  const { data } = await backendApi.post<TrustedDevice>(
    at('SecurityDevicesController_addTrustedDevice', userId),
    deviceInfo
  );
  return data;
}

export async function removeTrustedDevice(deviceId: string): Promise<void> {
  await backendApi.delete(at('SecurityWriteController_removeTrustedDevice', deviceId));
}

export async function checkTrustedDevice(
  userId: string,
  fingerprint: string
): Promise<{ isTrusted: boolean }> {
  const { data } = await backendApi.post<{ isTrusted: boolean }>(
    at('SecurityDevicesController_checkTrustedDevice', userId),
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
    at('SecurityLoginAttemptsController_listForUser', userId),
    { params: { limit } }
  );
  return data;
}

export async function logLoginAttempt(
  _attempt: Omit<LoginAttempt, 'id' | 'created_at'>
): Promise<void> {
  // Authoritative outcomes are observed by the server's BFF ceremonies.
  throw new Error('Browser-authored login attempts are not available. Login outcomes are recorded by the server.');
}

export async function getFailedLoginCount(
  _identifier: string,
  _windowMinutes = 30
): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(at('SecurityLoginAttemptsController_failedCount'));
  return data.count;
}

export async function clearLoginAttempts(userId: string): Promise<void> {
  await backendApi.delete(at('SecurityWriteController_clearLoginAttempts', userId));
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
  const { data } = await backendApi.get<IPWhitelistEntry[]>(at('MiscSecurityController_listIps'));
  return data;
}

export async function addIPToWhitelist(
  entry: Omit<IPWhitelistEntry, 'id' | 'created_at'>
): Promise<IPWhitelistEntry> {
  const { data } = await backendApi.post<IPWhitelistEntry>(at('MiscSecurityController_createIp'), entry);
  return data;
}

export async function removeIPFromWhitelist(id: string): Promise<void> {
  await backendApi.delete(at('MiscSecurityController_removeIp', id));
}

export async function checkIPWhitelist(
  ip: string,
  _tenantId?: string
): Promise<{ isWhitelisted: boolean }> {
  const { data } = await backendApi.post<{ isWhitelisted: boolean }>(
    at('MiscSecurityController_checkIp'),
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

// Tenant-scoped recent security audit events. The backend exposes the list at
// GET /security/audit-logs (tenant derived from the JWT — no userId param); the
// legacy GET /security/audit-events route never existed and always 404'd.
export async function fetchSecurityAuditEvents(
  limit = 100,
  filters: SecurityAuditEventFilters = {},
): Promise<SecurityAuditEvent[]> {
  const page = await fetchSecurityAuditEventPage(limit, filters);
  return page.data;
}

// Create maps to POST /security/events (LogSecurityEventDto). tenant_id/user_id
// are derived server-side from the caller's JWT, so only the event payload is
// sent. The legacy POST /security/audit-events route never existed.
export async function createSecurityAuditEvent(
  event: Omit<SecurityAuditEvent, 'id' | 'created_at' | 'resolved' | 'resolved_at' | 'resolved_by'>
): Promise<SecurityAuditEvent> {
  const { data } = await backendApi.post<SecurityAuditEvent>(at('SecurityEventsController_logEvent'), {
    event_type: event.event_type,
    severity: event.severity,
    description: event.description,
    ...(event.user_id ? { user_id: event.user_id } : {}),
  });
  return data;
}

export async function resolveSecurityAuditEvent(eventId: string): Promise<void> {
  await backendApi.post(at('SecurityWriteController_resolveAuditEvent', eventId));
}

// ============================================================================
