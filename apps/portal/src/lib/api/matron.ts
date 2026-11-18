/**
 * Matron API Service (Dormitory Welfare)
 *
 * Handles boarding management, welfare records, and student welfare.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllBoardingRows } from './boarding-pagination-helper';

// ============================================================================
// TYPES
// ============================================================================

export interface MatronStats {
  dormitories: number;
  students: number;
  welfareIssues: number;
  incidents: number | null;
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
  priority: WelfarePriority | null;
  created_at: string;
  resolved_at?: string | null;
  students?: { first_name: string; last_name: string };
}

/**
 * Shape returned by GET /boarding/dormitories (BoardingRoomsService.findAllDormitories):
 * raw Prisma `dormitories` rows with `gender_restriction`, the `dormitory_rooms`
 * relation, and a `_count.bed_allocations` count of canonical `status: 'occupied'`
 * rows. There is NO `boarding_allocations` relation and NO `status: 'active'` —
 * reads MUST use these real column names or occupancy renders permanently 0.
 */
export interface BoardingHouse {
  id: string;
  name: string;
  capacity: number;
  gender_restriction?: string | null;
  house_parent_id?: string;
  dormitory_rooms?: Array<{ id: string; capacity: number }>;
  _count?: { bed_allocations: number };
}

export interface BoardingStudent {
  id: string;
  first_name: string;
  last_name: string;
  admission_number?: string;
  boarding_allocations?: Array<{ boarding_houses?: { name: string } }>;
}

/**
 * Raw row shape returned by GET /boarding/allocations
 * (BoardingAllocationsService.findBedAllocations): a `bed_allocations` row with
 * the student nested under `students` and the dormitory under
 * `dormitory_rooms.dormitories`. The portal must read these real nested column
 * names — the student's name/admission are NOT top-level on the allocation row.
 */
interface BedAllocationRow {
  id: string;
  student_id: string;
  students?: {
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  } | null;
  dormitory_rooms?: { dormitories?: { name?: string } | null } | null;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Raw shape returned by GET /boarding/stats (BoardingService.getBoardingStats).
 * The backend response interceptor never renames fields, so the portal must read
 * these exact keys. There is NO `totalAllocations` field — boarders are counted
 * via `occupiedBeds` (canonical `bed_allocations.status: 'occupied'`).
 */
interface BoardingStatsResponse {
  totalDormitories?: number;
  totalRooms?: number;
  totalCapacity?: number;
  occupiedBeds?: number;
  availableBeds?: number;
  occupancyRate?: number;
  pendingExeats?: number;
  studentsOnExeat?: number;
}

/**
 * Fetch matron dashboard statistics.
 *
 * `_tenantId` is accepted (and ignored) to match the hook call convention used
 * across the support api-clients (catering/maintenance/security) — tenant scope
 * is derived from the JWT on the backend. Without the leading param the hook's
 * tenant-first call would arg-shift the real arguments. See R25-09.
 */
export async function fetchMatronStats(_tenantId?: string): Promise<MatronStats> {
  const { data } =
    await backendApi.get<BoardingStatsResponse>('/boarding/stats');

  // Map boarding stats to matron stats format. The "Boarding Students" card
  // shows currently-housed boarders, which the backend exposes as `occupiedBeds`
  // (count of bed_allocations with the canonical status 'occupied') — there is
  // no `totalAllocations` field, so reading it rendered a permanent 0 (R25-05).
  return {
    dormitories: data.totalDormitories ?? 0,
    students: data.occupiedBeds ?? 0,
    welfareIssues: data.pendingExeats ?? 0,
    incidents: null,
  };
}

// ============================================================================
// DORMITORIES
// ============================================================================

/**
 * Fetch dormitories/boarding houses.
 *
 * `_tenantId` matches the hook's tenant-first call convention (tenant scope is
 * derived from the JWT on the backend). See R25-09.
 */
export async function fetchDormitories(
  _tenantId?: string
): Promise<BoardingHouse[]> {
  return fetchAllBoardingRows<BoardingHouse>('/boarding/dormitories');
}

// ============================================================================
// WELFARE RECORDS
// ============================================================================

// Raw exeat_requests row from GET /boarding/leave-requests: welfare `type` is stored in
// `destination` and `description` in `reason` (R25-06); no type/priority column.
interface ExeatRow {
  id: string; tenant_id?: string; student_id: string;
  reason?: string | null; destination?: string | null; status?: string;
  created_at?: string; resolved_at?: string | null;
  students?: { first_name: string; last_name: string };
}

/**
 * Fetch welfare records (stored as exeat_requests). Map each row to the
 * WelfareRecord shape the Dashboard renders (type<-destination, description<-
 * reason, mirroring the create path) and translate the exeat status — pending->
 * open so the Resolve button (gated on status==='open') shows; unmapped rows
 * left type/description/priority undefined and hid it. `_tenantId`: see R25-09.
 */
export async function fetchWelfareRecords(
  _tenantId?: string,
  limit = 20
): Promise<WelfareRecord[]> {
  const rows = await fetchAllBoardingRows<ExeatRow>('/boarding/leave-requests', {
    limit,
  });
  return rows.map((row): WelfareRecord => ({
    id: row.id,
    tenant_id: row.tenant_id ?? '',
    student_id: row.student_id,
    type: row.destination ?? '',
    description: row.reason ?? null,
    status: row.status === 'approved' ? 'in_progress'
      : row.status === 'returned' || row.status === 'rejected' ? 'resolved'
      : 'open',
    priority: null, // exeat_requests has no priority column
    created_at: row.created_at ?? new Date().toISOString(),
    resolved_at: row.resolved_at ?? null,
    students: row.students,
  }));
}

/**
 * Update welfare record status.
 *
 * Welfare records are modelled as exeat requests, and the boarding module
 * exposes no PATCH on `/boarding/leave-requests/:id` — only the explicit transition
 * routes `POST /boarding/leave-requests/:id/decision` and `POST /boarding/returns`. Resolving a welfare issue
 * maps to recording the student's return, so we POST to the real `return`
 * route. PATCHing the non-existent route always 404'd, silently no-op'ing the
 * "Resolve" button. See R25-07.
 */
export async function updateWelfareStatus(
  recordId: string,
  status: WelfareStatus
): Promise<WelfareRecord> {
  if (status === 'resolved') {
    const { data } = await backendApi.post<WelfareRecord>(
      '/boarding/returns',
      {
        leave_id: recordId,
        intent_id: crypto.randomUUID(),
        arrived_at: new Date().toISOString(),
      }
    );
    return data as unknown as WelfareRecord;
  }
  // 'open' / 'in_progress' have no distinct backend transition; reject closes
  // an outstanding request, which is the only other state a matron can drive.
  const { data } = await backendApi.post<WelfareRecord>(
    `/boarding/leave-requests/${recordId}/decision`,
    { decision: 'REJECT', reason: status }
  );
  return data as unknown as WelfareRecord;
}

export interface CreateWelfareInput {
  studentId: string;
  type: string;
  description: string;
  /*
   * Note: there is intentionally no `priority` here. Welfare records are stored
   * as `exeat_requests`, which has no priority column (and the read path never
   * returns one), so a collected priority would be silently discarded. The
   * Report Issue dialog drops the field rather than leave it dead. See the
   * form-field-mapping finding on the matron Dashboard.
   *
   * Note: there is intentionally no `requestedBy` here. The welfare record is
   * persisted as an exeat request, and the backend stamps `requested_by` from
   * the JWT (boarding-exeat-mess.controller) — it is never client-supplied.
   * With the global ValidationPipe's forbidNonWhitelisted, sending it would 400.
   */
}

/**
 * Create a welfare record.
 *
 * `_tenantId` matches the hook's tenant-first call convention (tenant scope is
 * derived from the JWT on the backend). Without it the hook's leading
 * `profile.tenant_id` arg bound to `input`, dropping the real payload. See R25-09.
 *
 * The body must satisfy CreateExeatRequestDto, which requires `student_id`
 * (UUID), `leave_start`/`leave_end` (ISO date) and a non-empty `reason`.
 * `requested_by` is server-stamped from the JWT (never client-supplied) — the
 * global ValidationPipe forbidNonWhitelisted 400s any extra key. The previous
 * body sent non-whitelisted `departure_date`/`expected_return_date` and omitted
 * the required fields, guaranteeing a 400. See R25-06.
 */
export async function createWelfareRecord(
  _tenantId: string,
  input: CreateWelfareInput
): Promise<WelfareRecord> {
  const now = new Date().toISOString();
  const { data } = await backendApi.post<WelfareRecord>('/boarding/leave-requests', {
    student_id: input.studentId,
    leave_start: now,
    leave_end: now,
    reason: input.description,
    destination: input.type,
  });
  return data as unknown as WelfareRecord;
}

// ============================================================================
// BOARDING STUDENTS
// ============================================================================

/**
 * Fetch boarding students.
 *
 * `_tenantId` matches the hook's tenant-first call convention (tenant scope is
 * derived from the JWT on the backend). Without it the hook's leading
 * `profile.tenant_id` arg landed in `searchTerm`, so the search always queried
 * the tenant UUID literal and returned 0 results. See R25-09.
 */
export async function fetchBoardingStudents(
  _tenantId?: string,
  searchTerm?: string,
  limit = 20
): Promise<BoardingStudent[]> {
  const rows = await fetchAllBoardingRows<BedAllocationRow>(
    '/boarding/allocations',
    { search: searchTerm, limit },
  );
  // The endpoint returns raw bed_allocations rows — the student name/admission
  // are nested under `students` and the dormitory under
  // `dormitory_rooms.dormitories`. Flatten to the BoardingStudent shape the
  // dashboard renders; reading them at the top level rendered silent blanks.
  return rows.map((row) => ({
    id: row.student_id ?? row.id,
    first_name: row.students?.first_name ?? '',
    last_name: row.students?.last_name ?? '',
    admission_number: row.students?.admission_number,
    boarding_allocations: row.dormitory_rooms?.dormitories?.name
      ? [{ boarding_houses: { name: row.dormitory_rooms.dormitories.name } }]
      : [],
  }));
}
