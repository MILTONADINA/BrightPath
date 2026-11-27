/**
 * Enrollments API - Detailed CRUD, Batch Operations & School Lookup
 */

import { backendApi } from '../backendApi';
import type { Enrollment, EnrollmentFormData } from './core';

// ============================================
// Detailed Enrollment CRUD for Hook Refactoring
// ============================================

export async function checkExistingEnrollment(studentId: string, classSectionId: string, academicYearId: string, status = 'active'): Promise<Enrollment | null> {
  const { data } = await backendApi.get<Enrollment | null>('/enrollments/check', { params: { studentId, classSectionId, academicYearId, status } }); return data;
}

export async function getClassCapacity(classSectionId: string, _tenantId?: string): Promise<number> {
  // No /classes/:id/capacity route exists; read capacity off the class resource
  // (classes.service.findOne returns the full row including capacity).
  const { data } = await backendApi.get<{ capacity?: number }>(`/classes/${classSectionId}`); return data?.capacity ?? 0;
}

export async function getActiveEnrollmentCount(classSectionId: string, _tenantId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(`/enrollments/class/${classSectionId}/count`); return data.count;
}

export async function createEnrollmentWithTenant(enrollmentData: EnrollmentFormData, _tenantId?: string): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>('/enrollments', enrollmentData); return data;
}

export async function getEnrollmentById(id: string, _tenantId?: string): Promise<Enrollment | null> {
  const { data } = await backendApi.get<Enrollment | null>(`/enrollments/${id}`); return data;
}

export async function updateEnrollmentById(id: string, _tenantId: string, updates: Partial<Enrollment>): Promise<Enrollment> {
  const { data } = await backendApi.patch<Enrollment>(`/enrollments/${id}`, updates); return data;
}

export async function completeEnrollment(id: string, _tenantId?: string): Promise<void> { await backendApi.post(`/enrollments/${id}/complete`); }

// Atomic server-side transfer via the real route POST /enrollments/:id/transfer
// (enrollments-mutations.controller). The old /enrollments/transfer-new route
// never existed (404). No separate completeEnrollment pre-step — the service
// handles the old→new move atomically.
export async function createTransferEnrollment(enrollmentId: string, newClassSectionId: string, newGradeLevelId?: string, _tenantId?: string): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>(`/enrollments/${enrollmentId}/transfer`, { newClassSectionId, newGradeLevelId }); return data;
}

export async function deleteEnrollmentById(id: string, _tenantId?: string): Promise<void> { await backendApi.delete(`/enrollments/${id}`); }

export async function bulkEnrollStudents(studentIds: string[], classSectionId: string, gradeLevelId: string, academicYearId: string, _tenantId?: string): Promise<{ enrolled: Enrollment[]; failed: string[] }> {
  const { data } = await backendApi.post<{ enrolled: Enrollment[]; failed: string[] }>('/enrollments/bulk-students', { studentIds, classSectionId, gradeLevelId, academicYearId }); return data;
}

// ============================================
// Batch Operations API
// ============================================

export interface BatchPromoteResult { enrollmentId: string; success: boolean; newEnrollmentId?: string; error?: string; }

export async function batchPromoteStudents(params: { enrollmentIds: string[]; toClassSectionId: string; toGradeLevelId: string; academicYearId: string }): Promise<BatchPromoteResult[]> {
  const { data } = await backendApi.post<BatchPromoteResult[]>('/enrollments/batch-promote', params); return data;
}

export interface BatchWithdrawResult { enrollmentId: string; success: boolean; error?: string; }

export async function batchWithdrawStudents(enrollmentIds: string[], reason: string): Promise<BatchWithdrawResult[]> {
  const { data } = await backendApi.post<BatchWithdrawResult[]>('/enrollments/batch-withdraw', { enrollmentIds, reason }); return data;
}

// ============================================
// School/Tenant Lookup
// ============================================

export async function fetchSchoolIdByTenant(_tenantId?: string): Promise<string | null> {
  try { const { data } = await backendApi.get<{ school_id: string | null }>('/organization/school'); return data?.school_id || null; } catch { return null; }
}

// ============================================================================
// BATCH OPERATIONS
// ============================================================================

export type BatchOperationType = 'enrollment' | 'promotion' | 'transfer' | 'withdrawal';
export type BatchOperationStatus = 'pending' | 'processing' | 'completed' | 'failed';

/** A batch_operations row as GET /enrollments/batch-operations returns it. */
export interface BatchOperation {
  id: string; tenant_id: string; operation_type: string; entity_type: string;
  status: string | null; total_records: number | null; processed_records: number | null;
  failed_records: number | null; error_details: unknown; started_by: string | null;
  started_at: string | null; completed_at: string | null; created_at: string | null; updated_at: string | null;
}

export async function fetchBatchOperations(type?: BatchOperationType, status?: BatchOperationStatus): Promise<BatchOperation[]> {
  const { data } = await backendApi.get<BatchOperation[]>('/enrollments/batch-operations', { params: { type, status } }); return data;
}

export async function cancelBatchOperation(operationId: string): Promise<void> { await backendApi.post(`/enrollments/batch-operations/${operationId}/cancel`); }
