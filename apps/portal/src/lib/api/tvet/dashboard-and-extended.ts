/**
 * Tvet API — Dashboard And Extended
 */

import { backendApi } from '../backendApi';

// ============================================================================
// INSTRUCTOR ENDPOINTS
// ============================================================================

/**
 * Fetch instructor's assigned competency units.
 */
export async function fetchInstructorUnits(): Promise<CompetencyUnit[]> {
  const { data } = await backendApi.get<CompetencyUnit[]>(
    '/tvet/instructor/units'
  );
  return data;
}

/**
 * Get pending assessments count for current instructor.
 */
export async function fetchPendingAssessmentsCount(): Promise<number> {
  const { data } = await backendApi.get<number>(
    '/tvet/instructor/pending-assessments'
  );
  return data;
}

/**
 * Get trainee count for current instructor.
 */
export async function fetchInstructorTraineeCount(): Promise<number> {
  const { data } = await backendApi.get<number>(
    '/tvet/instructor/trainee-count'
  );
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
  const { data } = await backendApi.get<Trade[]>('/tvet/trades');
  return data;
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
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(`/tvet/trades/${id}`);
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
  const { data } = await backendApi.get<Partner[]>('/tvet/partners');
  return data;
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
  const { data } = await backendApi.delete<{ success: boolean; message: string }>(`/tvet/partners/${id}`);
  return data;
}

// ============================================================================
// EXTENDED FUNCTIONS FOR useTvet HOOK
// ============================================================================

export interface Placement {
  id: string;
  student_id: string;
  partner_id: string;
  attachment_id?: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled';
  start_date: string;
  end_date: string;
  created_at: string;
  partner?: Partner;
  student?: { id: string; first_name: string; last_name: string };
}

export async function fetchPlacements(status?: string): Promise<Placement[]> {
  const { data } = await backendApi.get<Placement[]>('/tvet/placements', {
    params: status ? { status } : undefined,
  });
  return data;
}

export interface CompetencyUnitWithAssignments extends CompetencyUnit {
  instructor_count?: number;
  trainee_count?: number;
  assessment_count?: number;
}

export async function fetchCompetencyUnitsWithAssignments(): Promise<CompetencyUnitWithAssignments[]> {
  const { data } = await backendApi.get<CompetencyUnitWithAssignments[]>(
    '/tvet/competency-units?include=assignments'
  );
  return data;
}

// ============================================================================
// EQUIPMENT
// ============================================================================

export interface Equipment {
  id: string;
  name: string;
  code: string;
  description?: string;
  status: 'available' | 'in_use' | 'maintenance' | 'needs_repair' | 'retired';
  trade_id?: string;
  workshop_id?: string;
  quantity: number;
  available_quantity: number;
  created_at: string;
  updated_at: string;
}

export async function fetchEquipment(workshopId?: string): Promise<Equipment[]> {
  const { data } = await backendApi.get<Equipment[]>('/tvet/equipment', {
    params: workshopId ? { workshopId } : undefined,
  });
  return data;
}

// ============================================================================
// INSTRUCTOR WORKLOAD & ASSIGNMENTS
// ============================================================================

export interface InstructorWorkload {
  instructor_id: string;
  instructor_name: string;
  units_assigned: number;
  trainees_assigned: number;
  pending_assessments: number;
  completed_assessments: number;
}

export async function fetchInstructorWorkload(_tenantId?: string): Promise<InstructorWorkload[]> {
  const { data } = await backendApi.get<InstructorWorkload[]>('/tvet/instructors/workload');
  return data;
}

export async function assignInstructorToUnit(
  _tenantId: string,
  unitId: string,
  instructorId: string
): Promise<void> {
  await backendApi.post('/tvet/competency-units/assign', { unitId, instructorId });
}

// ============================================================================
// EQUIPMENT MANAGEMENT
// ============================================================================

export async function updateEquipmentStatus(
  equipmentId: string,
  status: Equipment['status']
): Promise<Equipment> {
  const { data } = await backendApi.patch<Equipment>(
    `/tvet/equipment/${equipmentId}`,
    { status }
  );
  return data;
}

export async function logEquipmentMaintenance(
  equipmentId: string,
  notes: string
): Promise<void> {
  await backendApi.post(`/tvet/equipment/${equipmentId}/maintenance`, { notes });
}


