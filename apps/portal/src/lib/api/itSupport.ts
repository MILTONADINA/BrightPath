/**
 * IT Support API Service
 *
 * Handles IT tickets and device management.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllRows } from './pagination';

// ============================================
// Types
// ============================================

export interface ITTicket {
  id: string;
  tenant_id: string;
  title: string;
  description?: string | null;
  category: string;
  priority: 'low' | 'normal' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'on_hold' | 'resolved' | 'closed';
  requested_by?: string | null;
  assigned_to?: string | null;
  resolved_at?: string | null;
  resolution_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ITDevice {
  id: string;
  tenant_id: string;
  name: string;
  type: string;
  asset_tag?: string | null;
  serial_number?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  status: 'active' | 'inactive' | 'maintenance' | 'retired';
  assigned_to?: string | null;
  location?: string | null;
  purchase_date?: string | null;
  warranty_expiry?: string | null;
  created_at: string;
}

export interface ITStats {
  openTickets: number;
  resolvedToday: number;
  activeDevices: number;
  criticalIssues: number;
}

// ============================================
// Stats Functions
// ============================================

export async function fetchITStats(_tenantId?: string): Promise<ITStats> {
  const { data } = await backendApi.get<ITStats>('/it-support/stats');
  return data;
}

// ============================================
// IT Ticket Functions
// ============================================

export async function fetchITTickets(
  _tenantId?: string,
  _limit: number = 30
): Promise<ITTicket[]> {
  return fetchAllRows<ITTicket>((after) => backendApi.get('/it-support/tickets', {
    params: { limit: 100, after },
  }), { resource: 'IT support tickets' });
}

export interface CreateITTicketInput {
  title: string;
  description?: string;
  category: string;
  priority: ITTicket['priority'];
  // No requested_by: the backend always attributes the ticket to the
  // authenticated JWT user (anti-spoof). Sending it would 400 against the
  // forbidNonWhitelisted ValidationPipe.
}

export async function createITTicket(
  _tenantId: string,
  input: CreateITTicketInput
): Promise<ITTicket> {
  const { data } = await backendApi.post<ITTicket>('/it-support/tickets', input);
  return data;
}

export async function updateITTicketStatus(
  ticketId: string,
  status: ITTicket['status']
): Promise<ITTicket> {
  const { data } = await backendApi.patch<ITTicket>(`/it-support/tickets/${ticketId}`, {
    status,
  });
  return data;
}

// ============================================
// IT Device Functions
// ============================================

export async function fetchITDevices(_tenantId?: string): Promise<ITDevice[]> {
  const { data } = await backendApi.get<ITDevice[]>('/it-support/devices');
  return data || [];
}
