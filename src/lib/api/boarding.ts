/**
 * Boarding API Service
 *
 * Handles dormitory, room allocation, exeat management, and mess bills.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export type DormitoryType = 'male' | 'female' | 'mixed';

export interface Dormitory {
  id: string;
  tenant_id: string;
  name: string;
  dormitory_type: DormitoryType;
  capacity: number;
  warden_id?: string;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  warden?: { id: string; first_name: string; last_name: string };
  dormitory_rooms?: Room[];
}

export interface Room {
  id: string;
  tenant_id?: string;
  dormitory_id: string;
  room_number: string;
  capacity: number;
  floor?: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BedAllocation {
  id: string;
  tenant_id: string;
  room_id: string;
  student_id: string;
  bed_number: string;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export type ExeatStatus = 'pending' | 'approved' | 'rejected' | 'returned';

export interface ExeatRequest {
  id: string;
  tenant_id: string;
  student_id: string;
  departure_date: string;
  expected_return_date: string;
  actual_return_date?: string;
  reason: string;
  destination: string;
  guardian_contact: string;
  status: ExeatStatus;
  approved_by?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export interface MessBill {
  id: string;
  tenant_id: string;
  hostel_allocation_id: string;
  amount: number;
  billing_period_start: string;
  billing_period_end: string;
  status: string;
  due_date?: string;
  paid_date?: string;
  created_at: string;
  updated_at: string;
}

export interface BoardingStats {
  totalDormitories: number;
  totalAllocations: number;
  pendingExeats: number;
  totalRooms?: number;
  occupiedBeds?: number;
}

// ============================================================================
// DORMITORIES
// ============================================================================

type CreateDormitoryInput = Omit<
  Dormitory,
  'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'warden' | 'dormitory_rooms'
>;

/**
 * Fetch all dormitories.
 */
export async function fetchDormitories(
  type?: DormitoryType,
  isActive?: boolean
): Promise<Dormitory[]> {
  const { data } = await backendApi.get<Dormitory[]>('/boarding/dormitories', {
    params: { type, isActive },
  });
  return data;
}

/**
 * Fetch a single dormitory by ID.
 */
export async function fetchDormitoryById(id: string): Promise<Dormitory> {
  const { data } = await backendApi.get<Dormitory>(
    `/boarding/dormitories/${id}`
  );
  return data;
}

/**
 * Create a new dormitory.
 */
export async function createDormitory(
  input: CreateDormitoryInput
): Promise<Dormitory> {
  const { data } = await backendApi.post<Dormitory>(
    '/boarding/dormitories',
    input
  );
  return data;
}

/**
 * Update a dormitory.
 */
export async function updateDormitory(
  id: string,
  input: Partial<CreateDormitoryInput>
): Promise<Dormitory> {
  const { data } = await backendApi.patch<Dormitory>(
    `/boarding/dormitories/${id}`,
    input
  );
  return data;
}

/**
 * Delete a dormitory.
 */
export async function deleteDormitory(id: string): Promise<void> {
  await backendApi.delete(`/boarding/dormitories/${id}`);
}

// ============================================================================
// ROOMS
// ============================================================================

type CreateRoomInput = Omit<Room, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;

/**
 * Fetch rooms, optionally filtered by dormitory.
 */
export async function fetchRooms(dormitoryId?: string): Promise<Room[]> {
  const { data } = await backendApi.get<Room[]>('/boarding/rooms', {
    params: dormitoryId ? { dormitoryId } : undefined,
  });
  return data;
}

/**
 * Create a new room.
 */
export async function createRoom(input: CreateRoomInput): Promise<Room> {
  const { data } = await backendApi.post<Room>('/boarding/rooms', input);
  return data;
}

/**
 * Update a room.
 */
export async function updateRoom(
  id: string,
  input: Partial<CreateRoomInput>
): Promise<Room> {
  const { data } = await backendApi.patch<Room>(`/boarding/rooms/${id}`, input);
  return data;
}

/**
 * Delete a room.
 */
export async function deleteRoom(id: string): Promise<void> {
  await backendApi.delete(`/boarding/rooms/${id}`);
}

// ============================================================================
// BED ALLOCATIONS
// ============================================================================

interface AllocateBedInput {
  studentId: string;
  roomId: string;
  bedNumber: string;
  startDate: string;
}

/**
 * Fetch bed allocations with optional filters.
 */
export async function fetchBedAllocations(
  roomId?: string,
  studentId?: string,
  status?: string
): Promise<BedAllocation[]> {
  const { data } = await backendApi.get<BedAllocation[]>(
    '/boarding/allocations',
    {
      params: { roomId, studentId, status },
    }
  );
  return data;
}

/**
 * Allocate a bed to a student.
 */
export async function allocateBed(
  input: AllocateBedInput
): Promise<BedAllocation> {
  const { data } = await backendApi.post<BedAllocation>(
    '/boarding/allocations',
    input
  );
  return data;
}

/**
 * End a bed allocation.
 */
export async function endBedAllocation(id: string): Promise<BedAllocation> {
  const { data } = await backendApi.post<BedAllocation>(
    `/boarding/allocations/${id}/end`,
    { endDate: new Date().toISOString() }
  );
  return data;
}

// ============================================================================
// EXEAT REQUESTS
// ============================================================================

type CreateExeatInput = Omit<
  ExeatRequest,
  'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'students'
>;

/**
 * Fetch exeat requests with optional filters.
 */
export async function fetchExeatRequests(
  status?: ExeatStatus,
  studentId?: string
): Promise<ExeatRequest[]> {
  const { data } = await backendApi.get<ExeatRequest[]>('/boarding/exeats', {
    params: { status, studentId },
  });
  return data;
}

/**
 * Create an exeat request.
 */
export async function createExeatRequest(
  input: CreateExeatInput
): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(
    '/boarding/exeats',
    input
  );
  return data;
}

/**
 * Approve an exeat request.
 */
export async function approveExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(
    `/boarding/exeats/${id}/approve`
  );
  return data;
}

/**
 * Reject an exeat request.
 */
export async function rejectExeat(
  id: string,
  reason?: string
): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(
    `/boarding/exeats/${id}/reject`,
    { reason: reason || '' }
  );
  return data;
}

/**
 * Record return from exeat.
 */
export async function returnFromExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(
    `/boarding/exeats/${id}/return`
  );
  return data;
}

// ============================================================================
// MESS BILLS
// ============================================================================

type CreateMessBillInput = Omit<
  MessBill,
  'id' | 'tenant_id' | 'created_at' | 'updated_at'
>;

/**
 * Fetch mess bills with optional filters.
 */
export async function fetchMessBills(
  hostelAllocationId?: string,
  status?: string
): Promise<MessBill[]> {
  const { data } = await backendApi.get<MessBill[]>('/boarding/mess-bills', {
    params: { hostelAllocationId, status },
  });
  return data;
}

/**
 * Create a mess bill.
 */
export async function createMessBill(
  input: CreateMessBillInput
): Promise<MessBill> {
  const { data } = await backendApi.post<MessBill>(
    '/boarding/mess-bills',
    input
  );
  return data;
}

/**
 * Update a mess bill.
 */
export async function updateMessBill(
  id: string,
  input: Partial<CreateMessBillInput>
): Promise<MessBill> {
  const { data } = await backendApi.patch<MessBill>(
    `/boarding/mess-bills/${id}`,
    input
  );
  return data;
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Get boarding statistics.
 */
export async function getBoardingStats(): Promise<BoardingStats> {
  const { data } = await backendApi.get<BoardingStats>('/boarding/stats');
  return data;
}
