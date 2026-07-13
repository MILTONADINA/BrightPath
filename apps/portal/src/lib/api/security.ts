/**
 * Security API Service
 *
 * Handles visitor logs, gate passes, and security incidents.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import axios from 'axios';
import { backendApi } from './backendApi';

/**
 * The on-prem security module (visitor logs, gate passes, incidents) is not yet
 * implemented on the backend. Treat 404 as an empty result so the dashboard
 * renders its empty states instead of surfacing a hard error.
 */
function emptyOn404<T>(error: unknown, fallback: T): T {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return fallback;
  }
  throw error;
}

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
  const empty: SecurityStats = { todayCheckIns: 0, onSite: 0, pendingPasses: 0, incidents: 0 };
  try {
    const { data } = await backendApi.get<SecurityStats>('/security/stats');
    return data ?? empty;
  } catch (error) {
    return emptyOn404(error, empty);
  }
}

// ============================================
// Visitor Log Functions
// ============================================

export async function fetchVisitorLogs(
  _tenantId?: string,
  searchTerm?: string,
  limit = 50
): Promise<VisitorLog[]> {
  try {
    const { data } = await backendApi.get<VisitorLog[]>('/security/visitors', {
      params: { search: searchTerm, limit },
    });
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return emptyOn404(error, []);
  }
}

export async function fetchCurrentVisitors(_tenantId?: string): Promise<VisitorLog[]> {
  try {
    const { data } = await backendApi.get<VisitorLog[]>('/security/visitors/current');
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return emptyOn404(error, []);
  }
}

export interface CheckInVisitorInput {
  visitor_name: string;
  visitor_phone?: string;
  purpose: string;
  visiting?: string;
  vehicle_registration?: string;
}

/**
 * Visitor check-in / check-out writes are not yet implemented on the backend:
 * the on-prem security module only exposes read routes (GET /security/visitors,
 * /security/visitors/current). There is NO POST /security/visitors/check-in or
 * POST /security/visitors/:id/check-out handler in any security controller, so
 * these calls would 404. Surfaces consuming these should disable their controls
 * via VISITOR_WRITE_AVAILABLE until the backend write routes land, rather than
 * presenting an action that always fails. The functions are kept (and will work
 * once the routes exist) so re-enabling is a one-line flag flip.
 */
export const VISITOR_WRITE_AVAILABLE = false;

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
  try {
    const { data } = await backendApi.get<GatePass[]>('/security/gate-passes', {
      params: { status },
    });
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return emptyOn404(error, []);
  }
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
  try {
    const { data } = await backendApi.get<SecurityIncident[]>('/security/incidents', {
      params: { limit },
    });
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return emptyOn404(error, []);
  }
}

export async function createSecurityIncident(
  input: Omit<SecurityIncident, 'id' | 'created_at' | 'tenant_id'>
): Promise<SecurityIncident> {
  const { data } = await backendApi.post<SecurityIncident>('/security-ops/incidents', input);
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
