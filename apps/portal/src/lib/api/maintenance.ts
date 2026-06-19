/**
 * Maintenance API Service
 *
 * Handles maintenance requests and facilities management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

/**
 * The maintenance/facilities backend (controller, service, tables) is not yet
 * implemented — there is no @Controller('maintenance') anywhere in backend/src.
 * Read-only GETs therefore degrade gracefully: a 404/unreachable endpoint returns
 * an empty result instead of letting the query throw, so the dashboard renders
 * its empty states (mirroring the sibling catering/stores/warden dashboards).
 * Writes are gated behind MAINTENANCE_WRITE_AVAILABLE so the UI can disable the
 * "Create Work Order"/facility controls honestly until the backend lands, rather
 * than presenting an action that always fails. Flip the flag once the routes ship.
 */
async function safeGet<T>(url: string, fallback: T, config?: object): Promise<T> {
  try {
    const { data } = config
      ? await backendApi.get<T>(url, config)
      : await backendApi.get<T>(url);
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

export const MAINTENANCE_WRITE_AVAILABLE = false;

// ============================================
// Types
// ============================================

export interface MaintenanceRequest {
  id: string;
  tenant_id: string;
  title: string;
  description?: string | null;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  location?: string | null;
  reported_by?: string | null;
  assigned_to?: string | null;
  started_at?: string | null;
  completed_at?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Facility {
  id: string;
  tenant_id: string;
  name: string;
  type?: string | null;
  building?: string | null;
  floor?: string | null;
  capacity?: number | null;
  status: 'active' | 'inactive' | 'maintenance';
  description?: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceStats {
  pending: number;
  inProgress: number;
  completedThisMonth: number;
  urgent: number;
}

// ============================================
// Maintenance Request Functions
// ============================================

const EMPTY_STATS: MaintenanceStats = {
  pending: 0,
  inProgress: 0,
  completedThisMonth: 0,
  urgent: 0,
};

export async function fetchMaintenanceStats(
  _tenantId?: string
): Promise<MaintenanceStats> {
  return safeGet<MaintenanceStats>('/maintenance/stats', EMPTY_STATS);
}

export async function fetchMaintenanceRequests(
  _tenantId?: string,
  limit = 30
): Promise<MaintenanceRequest[]> {
  return safeGet<MaintenanceRequest[]>('/maintenance/requests', [], {
    params: { limit },
  });
}

export async function fetchMaintenanceRequest(
  requestId: string
): Promise<MaintenanceRequest> {
  const { data } = await backendApi.get<MaintenanceRequest>(
    `/maintenance/requests/${requestId}`
  );
  return data;
}

export interface CreateMaintenanceRequestInput {
  title: string;
  description?: string;
  category: string;
  priority: MaintenanceRequest['priority'];
  location?: string;
}

export async function createMaintenanceRequest(
  _tenantId: string,
  input: CreateMaintenanceRequestInput
): Promise<MaintenanceRequest> {
  const { data } = await backendApi.post<MaintenanceRequest>(
    '/maintenance/requests',
    input
  );
  return data;
}

export async function updateMaintenanceRequestStatus(
  requestId: string,
  status: MaintenanceRequest['status']
): Promise<MaintenanceRequest> {
  const { data } = await backendApi.patch<MaintenanceRequest>(
    `/maintenance/requests/${requestId}`,
    { status }
  );
  return data;
}

export async function updateMaintenanceRequest(
  requestId: string,
  updates: Partial<MaintenanceRequest>
): Promise<MaintenanceRequest> {
  const { data } = await backendApi.patch<MaintenanceRequest>(
    `/maintenance/requests/${requestId}`,
    updates
  );
  return data;
}

// ============================================
// Facility Functions
// ============================================

export async function fetchFacilities(_tenantId?: string): Promise<Facility[]> {
  return safeGet<Facility[]>('/maintenance/facilities', []);
}

export async function fetchFacility(facilityId: string): Promise<Facility> {
  const { data } = await backendApi.get<Facility>(
    `/maintenance/facilities/${facilityId}`
  );
  return data;
}

export async function createFacility(
  _tenantId: string,
  input: Omit<Facility, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Facility> {
  const { data } = await backendApi.post<Facility>('/maintenance/facilities', input);
  return data;
}

export async function updateFacility(
  facilityId: string,
  updates: Partial<Facility>
): Promise<Facility> {
  const { data } = await backendApi.patch<Facility>(
    `/maintenance/facilities/${facilityId}`,
    updates
  );
  return data;
}
