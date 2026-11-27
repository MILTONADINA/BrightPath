/**
 * Tvet API — Placements, Equipment, Instructor Workload
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import type { CompetencyUnit } from './types-and-units';
import type { Equipment } from './dashboard-and-extended';

// ============================================================================
// EXTENDED FUNCTIONS FOR useTvet HOOK
// ============================================================================

export interface Placement {
  id: string;
  status: 'pending' | 'active' | 'completed' | 'cancelled' | string;
  start_date: string;
  end_date: string;
  created_at: string;
  // Relation shapes mirror the backend Prisma include consumed by the
  // liaison dashboard placements table.
  students?: { id: string; first_name: string; last_name: string } | null;
  industry_partners?: { id: string; company_name: string } | null;
}

export async function fetchPlacements(status?: string): Promise<Placement[]> {
  return fetchAllRows<Placement>(
    (after) =>
      backendApi.get<Placement[]>('/tvet/placements', {
        params: {
          ...(status ? { status } : {}),
          limit: 100,
          ...(after ? { after } : {}),
        },
      }),
    { maxRows: 10_000, resource: 'TVET placements' }
  );
}

export interface CompetencyUnitWithAssignments extends CompetencyUnit {
  instructor_count?: number;
  trainee_count?: number;
  assessment_count?: number;
}

export async function fetchCompetencyUnitsWithAssignments(): Promise<CompetencyUnitWithAssignments[]> {
  // The backend rejects unknown query params (forbidNonWhitelisted) and the
  // service ignores `include` anyway, so send no param — the list would
  // otherwise 400 and render empty. Assignment counts stay optional/undefined.
  return fetchAllRows<CompetencyUnitWithAssignments>(
    (after) =>
      backendApi.get<CompetencyUnitWithAssignments[]>('/tvet/competency-units', {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
    { maxRows: 10_000, resource: 'TVET competency units' }
  );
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

// The HOD dashboard iterates Object.entries() over this map and reads
// .units / .hours per instructor, so the contract is a record keyed by
// instructor id — matching the backend GET /tvet/instructors/workload shape.
export interface InstructorWorkloadEntry {
  units: number;
  hours: number;
}

export type InstructorWorkload = Record<string, InstructorWorkloadEntry>;

export async function fetchInstructorWorkload(
  _tenantId?: string
): Promise<InstructorWorkload> {
  const { data } = await backendApi.get<InstructorWorkload>(
    '/tvet/instructors/workload'
  );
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
