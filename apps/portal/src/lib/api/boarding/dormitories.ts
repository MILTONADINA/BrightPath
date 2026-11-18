/**
 * Boarding API - Types, Dormitories, Rooms & Bed Allocations
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

// ============================================================================
// TYPES
// ============================================================================

export type DormitoryType = 'male' | 'female' | 'mixed';

export interface Dormitory {
  id: string; tenant_id: string; name: string; dormitory_type: DormitoryType;
  capacity: number; warden_id?: string; description?: string; is_active: boolean;
  created_at: string; updated_at: string;
  warden?: { id: string; first_name: string; last_name: string };
  dormitory_rooms?: Room[];
}

export interface Room {
  id: string; tenant_id?: string; dormitory_id: string; room_number: string;
  capacity: number; floor?: number; is_active: boolean; created_at: string; updated_at: string;
}

export interface BedAllocation {
  id: string; tenant_id: string; room_id: string; student_id: string; bed_number: string;
  start_date: string; end_date?: string; is_active: boolean; created_at: string; updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

export type ExeatStatus = 'pending' | 'approved' | 'rejected' | 'returned';

export interface ExeatRequest {
  id: string; tenant_id: string; student_id: string; departure_date: string;
  expected_return_date: string; actual_return_date?: string; reason: string; destination: string;
  guardian_contact: string; status: ExeatStatus; approved_by?: string; notes?: string;
  created_at: string; updated_at: string;
  students?: { id: string; first_name: string; last_name: string };
}

/**
 * The WIRE shape of `/boarding/mess-bills` — the real `mess_bills` columns.
 *
 * This declared `{ amount, status, paid_date }`: three names the table does not
 * have, so `createMessBill` posted a body CreateMessBillDto rejects outright
 * (whitelist + forbidNonWhitelisted). The money columns are
 * `@db.Decimal(10,2)` — INV-MONEY-002 makes them exact decimal STRINGS in both
 * directions (`@IsExactMoney` refuses a JSON number on the way in).
 */
export interface MessBill {
  id: string; tenant_id: string; hostel_allocation_id: string;
  /** @db.Date — a calendar day, not an instant. */
  billing_period_start: string; billing_period_end: string;
  meal_plan_type?: string | null;
  /** @db.Decimal(10,2) — an exact decimal string. */
  total_amount: string;
  /** @db.Decimal(10,2), DEFAULT 0 — an exact decimal string. */
  amount_paid: string;
  payment_status: string; meals_consumed?: number | null;
  due_date?: string | null; notes?: string | null;
  created_at: string; updated_at: string;
}

export interface BoardingStats {
  totalDormitories: number; totalAllocations: number; pendingExeats: number;
  totalRooms?: number; occupiedBeds?: number;
}

// ============================================================================
// DORMITORIES
// ============================================================================

type CreateDormitoryInput = Omit<Dormitory, 'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'warden' | 'dormitory_rooms'>;

export async function fetchDormitories(type?: DormitoryType, isActive?: boolean): Promise<Dormitory[]> {
  return fetchAllRows((after) => backendApi.get<Dormitory[]>('/boarding/dormitories', {
    params: after ? { type, isActive, after } : { type, isActive },
  }));
}

export async function fetchDormitoryById(id: string): Promise<Dormitory> {
  const { data } = await backendApi.get<Dormitory>(`/boarding/dormitories/${id}`); return data;
}

export async function createDormitory(input: CreateDormitoryInput): Promise<Dormitory> {
  const { data } = await backendApi.post<Dormitory>('/boarding/dormitories', input); return data;
}

export async function updateDormitory(id: string, input: Partial<CreateDormitoryInput>): Promise<Dormitory> {
  const { data } = await backendApi.patch<Dormitory>(`/boarding/dormitories/${id}`, input); return data;
}

export async function deleteDormitory(id: string): Promise<void> { await backendApi.delete(`/boarding/dormitories/${id}`); }

// ============================================================================
// ROOMS
// ============================================================================

type CreateRoomInput = Omit<Room, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;

export async function fetchRooms(dormitoryId?: string): Promise<Room[]> {
  return fetchAllRows((after) => backendApi.get<Room[]>('/boarding/rooms', {
    params: dormitoryId || after ? { dormitoryId, ...(after ? { after } : {}) } : undefined,
  }));
}

export async function createRoom(input: CreateRoomInput): Promise<Room> {
  const { data } = await backendApi.post<Room>('/boarding/rooms', input); return data;
}

export async function updateRoom(id: string, input: Partial<CreateRoomInput>): Promise<Room> {
  const { data } = await backendApi.patch<Room>(`/boarding/rooms/${id}`, input); return data;
}

export async function deleteRoom(id: string): Promise<void> { await backendApi.delete(`/boarding/rooms/${id}`); }

// ============================================================================
// BED ALLOCATIONS
// ============================================================================

export interface AllocateBedInput { studentId: string; roomId: string; bedNumber: string; startDate: string; reason: string; intentId: string; }

export async function fetchBedAllocations(roomId?: string, studentId?: string, status?: string): Promise<BedAllocation[]> {
  return fetchAllRows((after) => backendApi.get<BedAllocation[]>('/boarding/allocations', {
    params: after ? { roomId, studentId, status, after } : { roomId, studentId, status },
  }));
}

export async function allocateBed(input: AllocateBedInput): Promise<BedAllocation> {
  // BP-BOARDING-PLACE-001: placements replace the legacy /boarding/allocations POST.
  const { data } = await backendApi.post<BedAllocation>('/boarding/placements', {
    learner_id: input.studentId,
    room_id: input.roomId,
    bed_number: input.bedNumber,
    start_date: input.startDate,
    reason: input.reason,
    intent_id: input.intentId,
  }); return data;
}

export async function endBedAllocation(id: string): Promise<BedAllocation> {
  const { data } = await backendApi.post<BedAllocation>(`/boarding/allocations/${id}/end`, { endDate: new Date().toISOString() }); return data;
}
