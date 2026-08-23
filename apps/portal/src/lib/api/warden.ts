/**
 * Warden API Service (Hostel Management)
 *
 * Handles boarding_houses, boarding_house_allocations, hostel_attendance for
 * hostel wardens (the warden subsystem — distinct from the dormitory
 * dormitory_rooms / bed_allocations subsystem).
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllBoardingRows } from './boarding-pagination-helper';

/**
 * INV-TRUTH-001 — an error MUST NOT be rendered as data.
 *
 * These reads used to be wrapped in a `safeGet` that answered ANY transport or
 * server failure with a zeroed/empty result. A 500 from
 * `/boarding/warden/stats` therefore rendered "0 hostels / 0 capacity /
 * 0% occupancy / 0 pending requests" on the warden dashboard of a boarding
 * house with 300 boarders and pending allocations waiting for approval — a
 * fabricated fact that is indistinguishable from a genuinely empty hostel, and
 * one a warden acts on.
 *
 * All four reads now propagate. WardenDashboard.tsx already reads every one of
 * the four query `error`s and renders an ErrorState, so a failure is now
 * visible AS a failure. An honest empty result (`[]`, or a stats row of real
 * zeroes) still flows through untouched — only failures changed.
 *
 * `readList` exists solely so a 200 whose body is null/undefined is not typed
 * as an array; that is not a failure, it is the endpoint's honest "no rows".
 */
async function readList<T>(url: string, config?: object): Promise<T[]> {
  // Only pass config when present — `get(url, undefined)` is a 2-arg call that
  // breaks exact toHaveBeenCalledWith(url) assertions and is needless.
  const { data } = config
    ? await backendApi.get<T[]>(url, config)
    : await backendApi.get<T[]>(url);
  return data ?? [];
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
  // INV-TRUTH-001: no zeroed fallback. A failure here is a failure, not a
  // hostel with no boarders in it.
  const { data } = await backendApi.get<WardenStats>('/boarding/warden/stats');
  return data;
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
  // INV-TRUTH-001: a failed read is NOT "no hostels configured".
  return readList<BoardingHouse>('/boarding/houses');
}

// ============================================================================
// ALLOCATIONS
// ============================================================================

/**
 * Fetch pending allocations.
 *
 * `_tenantId` matches the hook's tenant-first call convention. See R25-08.
 *
 * R85-xx: the warden allocation lifecycle lives in the boarding_houses /
 * boarding_house_allocations subsystem (house-level), NOT the dormitory
 * dormitory_rooms / bed_allocations subsystem. The previous `/boarding/allocations`
 * route is served by BoardingAllocationsService against bed_allocations, so the
 * warden's pending tab queried the wrong table. These now hit the warden-owned
 * `/boarding/warden/allocations` endpoints (BoardingWardenAllocationsService).
 */
export async function fetchPendingAllocations(
  _tenantId?: string
): Promise<BoardingAllocation[]> {
  // INV-TRUTH-001 (R121-12): the swallow here is gone along with the other
  // three. The argument for keeping it was consistency with its siblings —
  // that argument dissolved when the siblings stopped swallowing too.
  return fetchAllBoardingRows<BoardingAllocation>(
    '/boarding/warden/allocations',
    { status: 'pending' },
  );
}

/**
 * Approve or reject allocation.
 *
 * Transitions a pending boarding_house_allocations row (pending -> active |
 * rejected) via the warden subsystem. See fetchPendingAllocations.
 */
export async function approveAllocation(
  allocationId: string,
  approved: boolean
): Promise<BoardingAllocation> {
  const { data } = await backendApi.patch<BoardingAllocation>(
    `/boarding/warden/allocations/${allocationId}`,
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
 * POST /boarding/warden/allocations is validated by `CreateBoardingAllocationDto`
 * (`studentId`/`boardingHouseId` @IsUUID, `roomNumber` optional string,
 * `academicYearId` optional uuid) and inserts a pending boarding_house_allocations
 * row. The warden's hostel selection IS a boarding_houses id, so it maps to
 * `boardingHouseId` (the previous code mis-mapped it into the dormitory_rooms-backed
 * `roomId`, producing a 404 'Room not found' on every attempt). The typed room
 * label is `roomNumber`; the allocation is created in 'pending' status for the
 * warden to approve.
 */
export async function createAllocation(
  _tenantId: string,
  input: CreateAllocationInput
): Promise<BoardingAllocation> {
  const { data } = await backendApi.post<BoardingAllocation>(
    '/boarding/warden/allocations',
    {
      studentId: input.studentId,
      boardingHouseId: input.hostelId,
      roomNumber: input.roomNumber,
      ...(input.academicYearId
        ? { academicYearId: input.academicYearId }
        : {}),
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
  // INV-TRUTH-001: a failed read is NOT "no attendance marked today".
  return readList<AttendanceRecord>('/boarding/attendance', {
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
