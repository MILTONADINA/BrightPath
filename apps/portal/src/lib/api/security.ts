/**
 * Security API Service
 *
 * Handles visitor logs, gate passes, and security incidents.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface VisitorLog {
  id: string;
  tenant_id: string;
  visitor_name: string;
  visitor_phone?: string | null;
  purpose: string;
  visiting?: string | null;
  badge_number?: string | null;
  check_in_time: string;
  check_out_time?: string | null;
  vehicle_registration?: string | null;
  id_type?: string | null;
  id_number?: string | null;
  status: 'checked_in' | 'checked_out' | 'denied';
  notes?: string | null;
  created_at: string;
}

export interface GatePass {
  id: string;
  tenant_id: string;
  student_id?: string | null;
  staff_id?: string | null;
  pass_type: 'exit' | 'entry' | 'material';
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'used';
  approved_by?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  created_at: string;
}

export interface SecurityIncident {
  id: string;
  tenant_id: string;
  title: string;
  description?: string | null;
  incident_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  location?: string | null;
  reported_by?: string | null;
  status: 'reported' | 'investigating' | 'resolved' | 'closed';
  resolved_at?: string | null;
  created_at: string;
}

export interface SecurityStats {
  todayCheckIns: number;
  onSite: number;
  pendingPasses: number;
  incidents: number;
}

// ============================================
// Stats Functions
// ============================================

export async function fetchSecurityStats(_tenantId?: string): Promise<SecurityStats> {
  const { data } = await backendApi.get<SecurityStats>('/security/stats');
  return data;
}

// ============================================
// Visitor Log Functions
// ============================================

export async function fetchVisitorLogs(
  _tenantId?: string,
  searchTerm?: string,
  limit = 50
): Promise<VisitorLog[]> {
  const { data } = await backendApi.get<VisitorLog[]>('/security/visitors', {
    params: { search: searchTerm, limit },
  });
  return data;
}

export async function fetchCurrentVisitors(_tenantId?: string): Promise<VisitorLog[]> {
  const { data } = await backendApi.get<VisitorLog[]>('/security/visitors/current');
  return data;
}

export interface CheckInVisitorInput {
  visitor_name: string;
  visitor_phone?: string;
  purpose: string;
  visiting?: string;
  vehicle_registration?: string;
}

export async function checkInVisitor(
  _tenantId: string,
  input: CheckInVisitorInput
): Promise<VisitorLog> {
  const { data } = await backendApi.post<VisitorLog>('/security/visitors/check-in', input);
  return data;
}

export async function checkOutVisitor(visitorLogId: string): Promise<VisitorLog> {
  const { data } = await backendApi.post<VisitorLog>(
    `/security/visitors/${visitorLogId}/check-out`
  );
  return data;
}

// ============================================
// Gate Pass Functions
// ============================================

export async function fetchGatePasses(
  _tenantId?: string,
  status?: GatePass['status']
): Promise<GatePass[]> {
  const { data } = await backendApi.get<GatePass[]>('/security/gate-passes', {
    params: { status },
  });
  return data;
}

export async function processGatePass(
  passId: string,
  status: 'approved' | 'rejected',
  _approvedBy?: string
): Promise<void> {
  await backendApi.post(`/security/gate-passes/${passId}/process`, { status });
}

// ============================================
// Security Incident Functions
// ============================================

export async function fetchSecurityIncidents(
  _tenantId?: string,
  limit = 30
): Promise<SecurityIncident[]> {
  const { data } = await backendApi.get<SecurityIncident[]>('/security/incidents', {
    params: { limit },
  });
  return data;
}

export async function createSecurityIncident(
  input: Omit<SecurityIncident, 'id' | 'created_at' | 'tenant_id'>
): Promise<SecurityIncident> {
  const { data } = await backendApi.post<SecurityIncident>('/security/incidents', input);
  return data;
}

export async function updateSecurityIncident(
  id: string,
  updates: Partial<SecurityIncident>
): Promise<SecurityIncident> {
  const { data } = await backendApi.patch<SecurityIncident>(
    `/security/incidents/${id}`,
    updates
  );
  return data;
}

// ============================================
// Two-Factor Authentication
// ============================================

export interface TwoFactorStatus {
  id: string;
  user_id: string;
  enabled: boolean;
  secret?: string;
  backup_codes?: string[];
  created_at?: string;
  updated_at?: string;
}

export async function fetchTwoFactorStatus(): Promise<TwoFactorStatus | null> {
  const { data } = await backendApi.get<TwoFactorStatus | null>('/security/2fa/status');
  return data;
}

export async function enableTwoFactor(): Promise<TwoFactorStatus> {
  const { data } = await backendApi.post<TwoFactorStatus>('/security/2fa/enable');
  return data;
}

export async function disableTwoFactor(): Promise<void> {
  await backendApi.post('/security/2fa/disable');
}

export async function verifyTwoFactorCode(code: string): Promise<{ valid: boolean }> {
  const { data } = await backendApi.post<{ valid: boolean }>('/security/2fa/verify', { code });
  return data;
}

export async function regenerateBackupCodes(): Promise<string[]> {
  const { data } = await backendApi.post<{ codes: string[] }>(
    '/security/2fa/regenerate-backup-codes'
  );
  return data.codes;
}
