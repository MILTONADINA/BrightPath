/**
 * Tvet API — Placements, Equipment, Instructor Workload
 */

import { backendApi } from '../backendApi';
import type { CompetencyUnit } from './types-and-units';
import type { Partner, Equipment } from './dashboard-and-extended';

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
