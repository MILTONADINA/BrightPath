/**
 * Matron API Service (Dormitory Welfare)
 *
 * Handles boarding management, welfare records, and student welfare.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface MatronStats {
  dormitories: number;
  students: number;
  welfareIssues: number;
  incidents: number;
}

export type WelfareStatus = 'open' | 'in_progress' | 'resolved';
export type WelfarePriority = 'low' | 'medium' | 'high';

export interface WelfareRecord {
  id: string;
  tenant_id: string;
  student_id: string;
  type: string;
  description?: string | null;
  status: WelfareStatus;
  priority: WelfarePriority;
  created_at: string;
  resolved_at?: string | null;
  students?: { first_name: string; last_name: string };
}

export interface BoardingHouse {
  id: string;
  name: string;
  capacity: number;
  gender?: string;
  house_parent_id?: string;
  boarding_allocations?: Array<{ id: string; status: string }>;
}

export interface BoardingStudent {
  id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
  boarding_allocations?: Array<{ boarding_houses?: { name: string } }>;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch matron dashboard statistics.
 */
export async function fetchMatronStats(): Promise<MatronStats> {
  const { data } = await backendApi.get<MatronStats>('/boarding/stats');

  // Map boarding stats to matron stats format
  return {
    dormitories: data.totalDormitories ?? 0,
    students: data.totalAllocations ?? 0,
    welfareIssues: data.pendingExeats ?? 0,
    incidents: 0,
  };
}

// ============================================================================
// DORMITORIES
// ============================================================================

/**
 * Fetch dormitories/boarding houses.
 */
export async function fetchDormitories(): Promise<BoardingHouse[]> {
  const { data } = await backendApi.get<BoardingHouse[]>(
    '/boarding/dormitories'
  );
  return data;
}

// ============================================================================
// WELFARE RECORDS
// ============================================================================

/**
 * Fetch welfare records.
 */
export async function fetchWelfareRecords(
  limit = 20
): Promise<WelfareRecord[]> {
  // Using exeat requests as proxy for welfare records
  const { data } = await backendApi.get<WelfareRecord[]>('/boarding/exeats', {
    params: { limit },
  });
  return data;
}

/**
 * Update welfare record status.
 */
export async function updateWelfareStatus(
  recordId: string,
  status: WelfareStatus
): Promise<WelfareRecord> {
  const { data } = await backendApi.patch<WelfareRecord>(
    `/boarding/exeats/${recordId}`,
    {
      status: status === 'resolved' ? 'returned' : status,
      resolved_at: status === 'resolved' ? new Date().toISOString() : null,
    }
  );
  return data as unknown as WelfareRecord;
}

export interface CreateWelfareInput {
  studentId: string;
  type: string;
  description: string;
  priority: string;
}

/**
 * Create a welfare record.
 */
export async function createWelfareRecord(
  input: CreateWelfareInput
): Promise<WelfareRecord> {
  // Map to exeat request structure
  const { data } = await backendApi.post<WelfareRecord>('/boarding/exeats', {
    student_id: input.studentId,
    reason: input.description,
    departure_date: new Date().toISOString(),
    expected_return_date: new Date().toISOString(),
    destination: input.type,
    guardian_contact: '',
  });
  return data as unknown as WelfareRecord;
}

// ============================================================================
// BOARDING STUDENTS
// ============================================================================

/**
 * Fetch boarding students.
 */
export async function fetchBoardingStudents(
  searchTerm?: string,
  limit = 20
): Promise<BoardingStudent[]> {
  const { data } = await backendApi.get<BoardingStudent[]>(
    '/boarding/allocations',
    {
      params: { search: searchTerm, limit },
    }
  );
  return data;
}
