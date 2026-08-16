/**
 * Boarding API - Exeat Requests, Mess Bills & Stats
 */

import { backendApi } from '../backendApi';
import type { ExeatRequest, ExeatStatus, MessBill, BoardingStats } from './dormitories';
import { fetchAllRows } from '../pagination';

// ============================================================================
// EXEAT REQUESTS
// ============================================================================

type CreateExeatInput = Omit<ExeatRequest, 'id' | 'tenant_id' | 'status' | 'created_at' | 'updated_at' | 'students'>;

export async function fetchExeatRequests(status?: ExeatStatus, studentId?: string): Promise<ExeatRequest[]> {
  return fetchAllRows((after) => backendApi.get<ExeatRequest[]>('/boarding/exeats', {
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
  const { data } = await backendApi.post<ExeatRequest>('/boarding/exeats', body); return data;
}

export async function approveExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(`/boarding/exeats/${id}/approve`); return data;
}

export async function rejectExeat(id: string, reason?: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(`/boarding/exeats/${id}/reject`, { reason: reason || '' }); return data;
}

export async function returnFromExeat(id: string): Promise<ExeatRequest> {
  const { data } = await backendApi.post<ExeatRequest>(`/boarding/exeats/${id}/return`); return data;
}

// ============================================================================
// MESS BILLS
// ============================================================================

type CreateMessBillInput = Omit<MessBill, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>;

export async function fetchMessBills(hostelAllocationId?: string, status?: string): Promise<MessBill[]> {
  return fetchAllRows((after) => backendApi.get<MessBill[]>('/boarding/mess-bills', {
    params: after ? { hostelAllocationId, status, after } : { hostelAllocationId, status },
  }));
}

export async function createMessBill(input: CreateMessBillInput): Promise<MessBill> {
  const { data } = await backendApi.post<MessBill>('/boarding/mess-bills', input); return data;
}

export async function updateMessBill(id: string, input: Partial<CreateMessBillInput>): Promise<MessBill> {
  const { data } = await backendApi.patch<MessBill>(`/boarding/mess-bills/${id}`, input); return data;
}

// ============================================================================
// STATS
// ============================================================================

export async function getBoardingStats(): Promise<BoardingStats> {
  const { data } = await backendApi.get<BoardingStats>('/boarding/stats'); return data;
}
