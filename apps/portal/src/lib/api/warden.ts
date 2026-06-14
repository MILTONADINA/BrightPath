/**
 * Warden API Service (Hostel Management)
 *
 * Handles boarding_houses, boarding_allocations, attendance for hostel wardens.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

/**
 * Read-only GETs degrade gracefully: if the warden endpoints are unreachable
 * (e.g. the owner has not yet applied the boarding-warden migration, or the
 * tenant has no boarding data yet) we return an empty result instead of letting
 * the query throw. WardenDashboard renders a full-page ErrorState on ANY read
 * error (R5-05), so a transient/absent endpoint must not blank the whole page —
 * the empty states handle "no data". Writes still surface their errors.
 */
async function safeGet<T>(url: string, fallback: T, config?: object): Promise<T> {
  try {
    // Only pass config when present — `get(url, undefined)` is a 2-arg call that
    // breaks exact toHaveBeenCalledWith(url) assertions and is needless.
    const { data } = config
      ? await backendApi.get<T>(url, config)
      : await backendApi.get<T>(url);
    return data ?? fallback;
  } catch {
    return fallback;
  }
}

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
 *
 * `_tenantId` matches the hook's tenant-first call convention (tenant scope is
 * derived from the JWT on the backend). Without the leading param the hook's
 * `profile.tenant_id` arg would arg-shift the real arguments. See R25-08.
 */
export async function fetchWardenStats(
  _tenantId?: string
): Promise<WardenStats> {
  return safeGet<WardenStats>('/boarding/warden/stats', {
    hostels: 0,
    capacity: 0,
    occupancy: 0,
    pendingRequests: 0,
  });
}

// ============================================================================
// BOARDING HOUSES
// ============================================================================

/**
 * Fetch boarding houses.
 *
 * `_tenantId` matches the hook's tenant-first call convention. See R25-08.
 */
export async function fetchBoardingHouses(
  _tenantId?: string
): Promise<BoardingHouse[]> {
  return safeGet<BoardingHouse[]>('/boarding/houses', []);
}

// ============================================================================
// ALLOCATIONS
// ============================================================================

/**
 * Fetch pending allocations.
 *
 * `_tenantId` matches the hook's tenant-first call convention. See R25-08.
 */
export async function fetchPendingAllocations(
  _tenantId?: string
): Promise<BoardingAllocation[]> {
  return safeGet<BoardingAllocation[]>('/boarding/allocations', [], {
    params: { status: 'pending' },
  });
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
 *
 * `_tenantId` matches the hook's tenant-first call convention (tenant scope is
 * derived from the JWT on the backend). Without the leading param the hook's
 * `profile.tenant_id` arg bound to `input`, discarding the real payload (R25-08).
 *
 * POST /boarding/allocations is validated by the camelCase `AllocateBedDto`
 * (`studentId`/`roomId` @IsUUID, `bedNumber` @IsNotEmpty, `startDate`
 * @IsDateString). The previous snake_case body (`student_id`/`boarding_house_id`/
 * `room_number`/`academic_year_id`) matched none of those keys, so the global
 * whitelisting ValidationPipe rejected every request with a 400. We send the
 * exact DTO fields: the warden's hostel selection is the room id, the typed room
 * label is the bed number, and the allocation starts today.
 */
export async function createAllocation(
  _tenantId: string,
  input: CreateAllocationInput
): Promise<BoardingAllocation> {
  const { data } = await backendApi.post<BoardingAllocation>(
    '/boarding/allocations',
    {
      studentId: input.studentId,
      roomId: input.hostelId,
      bedNumber: input.roomNumber,
      startDate: new Date().toISOString().slice(0, 10),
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
  _tenantId?: string,
  limit = 20
): Promise<AttendanceRecord[]> {
  return safeGet<AttendanceRecord[]>('/boarding/attendance', [], {
    params: { limit },
  });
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
