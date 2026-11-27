/**
 * Maintenance API Service
 *
 * Handles maintenance requests and facilities management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllRows } from './pagination';

export const MAINTENANCE_WRITE_AVAILABLE = true;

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

export async function fetchMaintenanceStats(
  _tenantId?: string
): Promise<MaintenanceStats> {
  const { data } = await backendApi.get<MaintenanceStats>('/maintenance/stats');
  return data;
}

export async function fetchMaintenanceRequests(
  _tenantId?: string,
  _limit = 30
): Promise<MaintenanceRequest[]> {
  return fetchAllRows<MaintenanceRequest>((after) => backendApi.get('/maintenance/requests', {
    params: { limit: 100, after },
  }), { resource: 'Maintenance work orders' });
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
  const { data } = await backendApi.get<Facility[]>('/maintenance/facilities');
  return data;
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
