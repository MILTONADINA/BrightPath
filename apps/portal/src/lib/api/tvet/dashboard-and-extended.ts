/**
 * Tvet API — Dashboard And Extended (Instructor, Trades, Partners)
 */

import { backendApi } from '../backendApi';
import type { CompetencyUnit } from './types-and-units';
import { fetchAllRows, type PageResponse } from '../pagination';

// ============================================================================
// INSTRUCTOR ENDPOINTS
// ============================================================================

/**
 * Fetch instructor's assigned competency units.
 */
export async function fetchInstructorUnits(): Promise<CompetencyUnit[]> {
  const { data } = await backendApi.get<CompetencyUnit[]>('/tvet/instructor/units');
  return data;
}

/**
 * Get pending assessments count for current instructor.
 */
export async function fetchPendingAssessmentsCount(): Promise<number> {
  const { data } = await backendApi.get<number>('/tvet/instructor/pending-assessments');
  return data;
}

/**
 * Get trainee count for current instructor.
 */
export async function fetchInstructorTraineeCount(): Promise<number> {
  const { data } = await backendApi.get<number>('/tvet/instructor/trainee-count');
  return data;
}

/**
 * Get pending logbook entries count.
 */
export async function fetchPendingLogbooksCount(): Promise<number> {
  const { data } = await backendApi.get<number>('/tvet/logbooks/pending-count');
  return data;
}

// ============================================================================
// TRADE DEPARTMENTS
// ============================================================================

export interface Trade {
  id: string;
  name: string;
  code: string;
  trade_category?: string | null;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateTradePayload {
  name: string;
  code: string;
  trade_category?: string;
  description?: string;
}

export interface UpdateTradePayload {
  name?: string;
  code?: string;
  trade_category?: string;
  description?: string;
  is_active?: boolean;
}

/**
 * Fetch all trades for the current tenant.
 */
export async function fetchTrades(): Promise<Trade[]> {
  return fetchAllRows<Trade>(
    (after) =>
      backendApi.get<Trade[]>('/tvet/trades', {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
    { maxRows: 10_000, resource: 'TVET trades' }
  );
}

/**
 * Fetch a single trade by ID.
 */
export async function getTradeById(id: string): Promise<Trade> {
  const { data } = await backendApi.get<Trade>(`/tvet/trades/${id}`);
  return data;
}

/**
 * Create a new trade department.
 */
export async function createTrade(payload: CreateTradePayload): Promise<Trade> {
  const { data } = await backendApi.post<Trade>('/tvet/trades', payload);
  return data;
}

/**
 * Update an existing trade department.
 */
export async function updateTrade(id: string, payload: UpdateTradePayload): Promise<Trade> {
  const { data } = await backendApi.patch<Trade>(`/tvet/trades/${id}`, payload);
  return data;
}

/**
 * Delete a trade department.
 */
export async function deleteTrade(id: string): Promise<{ success: boolean; message: string }> {
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(
    `/tvet/trades/${id}`
  );
  return data;
}

// ============================================================================
// INDUSTRY PARTNERS
// ============================================================================

export interface Partner {
  id: string;
  company_name: string;
  industry_sector?: string | null;
  contact_person?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  city?: string | null;
  country?: string | null;
  is_active: boolean;
  max_attachment_slots?: number | null;
  current_attachments?: number | null;
  partnership_type?: string | null;
  website?: string | null;
  rating?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreatePartnerPayload {
  company_name: string;
  industry_sector?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  city?: string;
  max_attachment_slots?: number;
}

export interface UpdatePartnerPayload {
  company_name?: string;
  industry_sector?: string;
  contact_person?: string;
  contact_email?: string;
  contact_phone?: string;
  city?: string;
  max_attachment_slots?: number;
  is_active?: boolean;
}

/**
 * Fetch all industry partners for the current tenant.
 */
export async function fetchPartners(): Promise<Partner[]> {
  return fetchAllRows<Partner>(
    async (after): Promise<PageResponse<Partner[]>> => {
      const response = await backendApi.get<{
        data: Partner[];
        meta: { hasMore: boolean; nextCursor?: string | null };
      }>('/tvet/partners', {
        params: { limit: 100, ...(after ? { after } : {}) },
      });
      const body = response.data;
      if (
        !body ||
        !Array.isArray(body.data) ||
        !body.meta ||
        typeof body.meta.hasMore !== 'boolean'
      ) {
        throw new Error('Industry partners endpoint returned an invalid cursor envelope');
      }
      return response;
    },
    { maxRows: 10_000, resource: 'Industry partners' }
  );
}

/**
 * Fetch a single partner by ID.
 */
export async function getPartnerById(id: string): Promise<Partner> {
  const { data } = await backendApi.get<Partner>(`/tvet/partners/${id}`);
  return data;
}

/**
 * Create a new industry partner.
 */
export async function createPartner(payload: CreatePartnerPayload): Promise<Partner> {
  const { data } = await backendApi.post<Partner>('/tvet/partners', payload);
  return data;
}

/**
 * Update an existing industry partner.
 */
export async function updatePartner(id: string, payload: UpdatePartnerPayload): Promise<Partner> {
  const { data } = await backendApi.patch<Partner>(`/tvet/partners/${id}`, payload);
  return data;
}

/**
 * Delete an industry partner.
 */
export async function deletePartner(id: string): Promise<{ success: boolean; message: string }> {
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(
    `/tvet/partners/${id}`
  );
  return data;
}

// ============================================================================
// EQUIPMENT (type only — functions in equipment-and-workload.ts)
// ============================================================================

// Mirrors the real tvet_equipment row returned by GET /tvet/equipment
// (findMany, no select): id, tenant_id, workshop_id, name, asset_code, status,
// created_at, updated_at. Columns like code/quantity/brand/category/condition/
// location do NOT exist on the table — do not add them back without a migration.
export interface Equipment {
  id: string;
  tenant_id: string;
  name: string;
  asset_code: string;
  status: 'available' | 'in_use' | 'maintenance' | 'needs_repair' | 'retired';
  workshop_id?: string | null;
  created_at: string;
  updated_at: string;
}
