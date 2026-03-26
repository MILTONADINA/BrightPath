/**
 * Warden API Service (Hostel Management)
 *
 * Handles boarding_houses, boarding_allocations, attendance for hostel wardens.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface BoardingHouse {
  id: string;
  tenant_id: string;
  name: string;
  capacity: number;
  gender?: string;
  floor_count?: number;
  house_parent_id?: string | null;
  boarding_allocations?: BoardingAllocation[];
}

export interface BoardingAllocation {
  id: string;
  tenant_id: string;
  student_id: string;
  boarding_house_id: string;
  room_number?: string | null;
  bed_number?: string | null;
  status: 'pending' | 'active' | 'rejected' | 'ended';
  academic_year_id?: string | null;
  created_at: string;
  approved_at?: string | null;
  students?: { first_name: string; last_name: string; admission_number?: string };
  boarding_houses?: { name: string };
}

export interface AttendanceRecord {
  id: string;
  tenant_id: string;
  student_id: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  marked_at: string;
  students?: { first_name: string; last_name: string };
}

export interface WardenStats {
  hostels: number;
  capacity: number;
  occupancy: number;
  pendingRequests: number;
}

export interface CreateAllocationInput {
  studentId: string;
  hostelId: string;
  roomNumber: string;
  academicYearId?: string;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch warden stats.
 */
export async function fetchWardenStats(): Promise<WardenStats> {
  const { data } = await backendApi.get<WardenStats>('/boarding/warden/stats');
  return data;
}

// ============================================================================
// BOARDING HOUSES
// ============================================================================

/**
 * Fetch boarding houses.
 */
export async function fetchBoardingHouses(): Promise<BoardingHouse[]> {
  const { data } = await backendApi.get<BoardingHouse[]>('/boarding/houses');
  return data;
}

// ============================================================================
// ALLOCATIONS
// ============================================================================

/**
 * Fetch pending allocations.
 */
export async function fetchPendingAllocations(): Promise<BoardingAllocation[]> {
  const { data } = await backendApi.get<BoardingAllocation[]>(
    '/boarding/allocations',
    { params: { status: 'pending' } }
  );
  return data;
}

/**
 * Approve or reject allocation.
 */
export async function approveAllocation(
  allocationId: string,
  approved: boolean
): Promise<BoardingAllocation> {
  const { data } = await backendApi.patch<BoardingAllocation>(
    `/boarding/allocations/${allocationId}`,
    { status: approved ? 'active' : 'rejected' }
  );
  return data;
}

/**
 * Create allocation.
 */
export async function createAllocation(
  input: CreateAllocationInput
): Promise<BoardingAllocation> {
  const { data } = await backendApi.post<BoardingAllocation>(
    '/boarding/allocations',
    {
      student_id: input.studentId,
      boarding_house_id: input.hostelId,
      room_number: input.roomNumber,
      academic_year_id: input.academicYearId,
    }
  );
  return data;
}

// ============================================================================
// ATTENDANCE
// ============================================================================

/**
 * Fetch hostel attendance.
 */
export async function fetchHostelAttendance(
  limit = 20
): Promise<AttendanceRecord[]> {
  const { data } = await backendApi.get<AttendanceRecord[]>(
    '/boarding/attendance',
    { params: { limit } }
  );
  return data;
}

/**
 * Mark hostel attendance.
 */
export async function markHostelAttendance(
  studentId: string,
  date: string,
  status: 'present' | 'absent' | 'late' | 'excused'
): Promise<AttendanceRecord> {
  const { data } = await backendApi.post<AttendanceRecord>(
    '/boarding/attendance',
    { student_id: studentId, date, status }
  );
  return data;
}
