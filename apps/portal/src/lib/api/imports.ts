/**
 * Imports API
 *
 * Centralized import-related database operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { getPortalAuthUser } from '@/lib/bff/web-session/principal-identity';
import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ImportDetails {
  file_name: string;
  entity_type: string;
  status: string | null;
  created_at: string | null;
  completed_at: string | null;
  total_records: number | null;
  processed_records: number | null;
  failed_records: number | null;
  file_size: number | null;
  error_details?: Record<string, unknown> | null;
}

export type BulkImportEntityType = 'students' | 'staff';

export interface BulkImportValidationResult {
  valid: boolean;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: Array<{ row: number; field: string; message: string; value?: unknown }>;
  duplicates: Array<{ row: number; type: string; key: string }>;
  warnings: Array<{ row: number; field?: string; message: string; value?: unknown }>;
  errorsTotal: number;
  warningsTotal: number;
  errorsTruncated: boolean;
  warningsTruncated: boolean;
}

export interface BulkImportJob {
  id: string;
  entityType: BulkImportEntityType;
  fileName: string | null;
  status: 'pending' | 'processing' | 'cancel_requested' | 'cancelled' |
    'completed' | 'completed_with_errors' | 'failed' | 'reconciliation_required';
  totalRows: number;
  processedRows: number;
  createdRows: number;
  failedRows: number;
  errors: Array<{ row: number; message: string }>;
  errorsTotal: number;
  errorsTruncated: boolean;
  canCancel: boolean;
  canRetry: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface BulkImportRequest {
  entityType: BulkImportEntityType;
  rows: Record<string, unknown>[];
  organizationId: string;
  mapping?: Record<string, string>;
}

export interface BulkImportErrorsPage {
  data: Array<{ row: number; message: string }>;
  meta: { total: number; page: number; limit: number; hasMore: boolean };
}

// ============================================================================
// USER & PROFILE
// ============================================================================

/**
 * Get current user for import operations (FR-005: BFF principal in BFF mode,
 * supabase.auth only on the dev/test transitional path).
 */
export async function getCurrentUserForImport() {
  const { user, error } = await getPortalAuthUser();
  if (error) throw error;
  return user;
}

/**
 * Get tenant ID for current user.
 *
 * Derives tenant_id from the authenticated caller's profile. The token already
 * scopes the request to the current user, so the `_userId` argument is accepted
 * for call-site compatibility but intentionally unused — there is no
 * `/users/:id/tenant` route, and reading the caller's own profile is the
 * canonical, IDOR-safe way to resolve tenant context.
 */
export async function getTenantIdForUser(_userId: string): Promise<string | null> {
  const { data } = await backendApi.get<{ tenant_id: string | null }>('/users/me/profile');
  return data?.tenant_id ?? null;
}

// ============================================================================
// DURABLE BULK IMPORTS
// ============================================================================

export async function getBulkImportOrganizations(): Promise<{
  organizations: Array<{ id: string; name: string }>;
  hasMore: boolean;
}> {
  const { data } = await backendApi.get('/import/bulk/organizations');
  return data;
}

export async function validateBulkImport(
  request: BulkImportRequest,
): Promise<BulkImportValidationResult> {
  const { data } = await backendApi.post('/import/bulk/validate', request);
  return data;
}

export async function createBulkImportJob(
  request: BulkImportRequest & {
    idempotencyKey: string;
    fileName?: string;
  },
): Promise<BulkImportJob> {
  const { data } = await backendApi.post('/import/bulk/jobs', request);
  return data;
}

export async function getBulkImportJob(jobId: string): Promise<BulkImportJob> {
  const { data } = await backendApi.get(`/import/bulk/jobs/${jobId}`);
  return data;
}

export async function getBulkImportJobErrors(
  jobId: string,
  page = 1,
  limit = 100,
): Promise<BulkImportErrorsPage> {
  const { data } = await backendApi.get(
    `/import/bulk/jobs/${jobId}/errors?page=${page}&limit=${limit}`,
  );
  return data;
}

export async function cancelBulkImportJob(jobId: string): Promise<BulkImportJob> {
  const { data } = await backendApi.post(`/import/bulk/jobs/${jobId}/cancel`);
  return data;
}

export async function retryBulkImportJob(jobId: string): Promise<BulkImportJob> {
  const { data } = await backendApi.post(`/import/bulk/jobs/${jobId}/retry`);
  return data;
}

/**
 * Fetch import details by ID
 */
export async function fetchImportDetails(importId: string): Promise<ImportDetails | null> {
  const job = await getBulkImportJob(importId);
  return {
    file_name: job.fileName ?? 'Bulk import',
    entity_type: job.entityType,
    status: job.status,
    created_at: job.createdAt,
    completed_at: job.completedAt,
    total_records: job.totalRows,
    processed_records: job.processedRows,
    failed_records: job.failedRows,
    file_size: null,
    error_details: { errors: job.errors, errorsTotal: job.errorsTotal },
  };
}

/**
 * Validate bulk user import data
 */
export async function validateBulkUserImport(_params: {
  emails: string[];
  usernames: string[];
  schoolId: string;
}): Promise<{
  existingPrincipalCount: number;
  pendingPrincipalCount: number;
  existingProfileEmails: string[];
  existingUsernames: string[];
  existingInvitationEmails: string[];
}> {
  throw new Error('Legacy user validation requires the durable bulk-import contract.');
}
