/**
 * Boarding API - Exeat Requests, Mess Bills & Stats
 */

import { backendApi } from '../backendApi';
import type { ExeatRequest, ExeatStatus, MessBill, BoardingStats } from './dormitories';
import { fetchAllRows } from '../pagination';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// EXEAT REQUESTS
// ============================================================================

type CreateExeatInput = Omit<ExeatRequest, 'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'students'>;

export async function fetchExeatRequests(status?: ExeatStatus, studentId?: string): Promise<ExeatRequest[]> {
  return fetchAllRows((after) => backendApi.get<ExeatRequest[]>('/boarding/leave-requests', {
    params: after ? { status, studentId, after } : { status, studentId },
  }));
}

export async function createExeatRequest(input: CreateExeatInput): Promise<ExeatRequest> {
  // Inverse-map to the backend CreateExeatRequestDto: departure_date/
  // expected_return_date → leave_start/leave_end, sending only DTO-allowed keys
  // so the global ValidationPipe (whitelist + forbidNonWhitelisted) accepts it.
  const body = {
    student_id: input.student_id,
    leave_start: input.departure_date,
    leave_end: input.expected_return_date,
    reason: input.reason,
    ...(input.destination ? { destination: input.destination } : {}),
    ...(input.guardian_contact ? { guardian_contact: input.guardian_contact } : {}),
  };
  const { data } = await backendApi.post<ExeatRequest>('/boarding/leave-requests', body); return data;
}

/** Custody facts a leave approver reviews (GET .../custody-snapshot). */
export interface CustodySnapshot {
  custody_snapshot_ref: string;
  guardian_count: number;
  guardian_links: {
    relationship: string;
    can_pickup: boolean;
    custody_rights_recorded: boolean;
  }[];
}

export async function fetchCustodySnapshot(id: string): Promise<CustodySnapshot> {
  const { data } = await backendApi.get<CustodySnapshot>(`/boarding/leave-requests/${id}/custody-snapshot`);
  return data;
}

/** Stable refusal code from a backend error body ({ code } or { error: { code } }). */
export function exeatRefusalCode(error: unknown): string | null {
  const body = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const top = (body as { code?: unknown }).code;
  if (typeof top === 'string') return top;
  const nested = (body as { error?: { code?: unknown } }).error?.code;
  return typeof nested === 'string' ? nested : null;
}

export async function approveExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(`/boarding/leave-requests/${id}/decision`, { decision: 'APPROVE' }); return data;
}

export async function rejectExeat(id: string, reason?: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(`/boarding/leave-requests/${id}/decision`, { decision: 'REJECT', reason: reason || '' }); return data;
}

/**
 * Records the observed return (POST /boarding/returns). The backend requires an
 * intent_id and the observed arrival time, so both are supplied here.
 */
export async function returnFromExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>('/boarding/returns', {
    leave_id: id,
    intent_id: crypto.randomUUID(),
    arrived_at: new Date().toISOString(),
  }); return data;
}

// ============================================================================
// MESS BILLS
// ============================================================================

/**
 * CreateMessBillDto, exactly (whitelist + forbidNonWhitelisted): no
 * `payment_status`, no relations. Deriving this from the row shape used to leak
 * server-owned columns into the body.
 *
 * INV-MONEY-002: `total_amount` / `amount_paid` are `@IsExactMoney` — the wire
 * type is an exact decimal STRING and a JSON number is rejected with a 400.
 */
export interface CreateMessBillInput {
  hostel_allocation_id: string;
  billing_period_start: string;
  billing_period_end: string;
  meal_plan_type?: string;
  total_amount: string;
  amount_paid?: string;
  meals_consumed?: number;
  due_date?: string;
  notes?: string;
}

/** Normalise the two money fields once, for both writers. */
function messBillMoneyBody<T extends { total_amount?: unknown; amount_paid?: unknown }>(
  input: T,
): T {
  return {
    ...input,
    ...(input.total_amount === undefined
      ? {}
      : { total_amount: toExactMoneyString(input.total_amount, 'total_amount') }),
    ...(input.amount_paid === undefined
      ? {}
      : { amount_paid: toExactMoneyString(input.amount_paid, 'amount_paid') }),
  };
}

export async function fetchMessBills(hostelAllocationId?: string, status?: string): Promise<MessBill[]> {
  return fetchAllRows((after) => backendApi.get<MessBill[]>('/boarding/mess-bills', {
    params: after ? { hostelAllocationId, status, after } : { hostelAllocationId, status },
  }));
}

export async function createMessBill(input: CreateMessBillInput): Promise<MessBill> {
  const { data } = await backendApi.post<MessBill>('/boarding/mess-bills', messBillMoneyBody(input)); return data;
}

export async function updateMessBill(id: string, input: Partial<CreateMessBillInput>): Promise<MessBill> {
  const { data } = await backendApi.patch<MessBill>(`/boarding/mess-bills/${id}`, messBillMoneyBody(input)); return data;
}

// ============================================================================
// STATS
// ============================================================================

export async function getBoardingStats(): Promise<BoardingStats> {
  const { data } = await backendApi.get<BoardingStats>('/boarding/stats'); return data;
}
