/**
 * Library API - Shared Resources, Transactions, Statistics & Management
 */

import { backendApi } from '../backendApi';

// ============================================================================
// SHARED RESOURCES
// ============================================================================

export interface SharedResource {
    id: string; tenant_id: string; school_id: string; resource_type: string;
    title: string; description: string | null; file_url: string | null;
    file_size: number | null; mime_type: string | null; is_published: boolean;
    published_at: string | null; download_count: number; created_at: string; updated_at: string;
}

export interface ResourcePermission {
    id: string; resource_id: string; tenant_id: string | null; school_id: string | null;
    access_level: 'view' | 'download' | 'edit' | 'admin'; granted_by: string | null;
    granted_at: string; expires_at: string | null;
}

export async function fetchSharedResources(resourceType?: string): Promise<SharedResource[]> {
  const { data } = await backendApi.get<SharedResource[]>('/library/resources', { params: { resourceType } }); return data;
}

export async function createSharedResource(
  resourceData: { organization_id: string; resource_type: string; title: string; description?: string | null; content?: Record<string, unknown> | string; file_paths?: string[]; tags?: string[]; is_published: boolean; },
  _tenantId?: string, _userId?: string
): Promise<SharedResource | null> {
  const { data } = await backendApi.post<SharedResource>('/library/resources', resourceData); return data;
}

export async function publishSharedResource(resourceId: string): Promise<void> { await backendApi.post(`/library/resources/${resourceId}/publish`); }

export async function grantResourcePermission(
  permissionData: { resource_id: string; tenant_id?: string | null; school_id?: string | null; access_level: 'view' | 'download' | 'edit' | 'admin'; expires_at?: string | null; },
  _userId?: string
): Promise<void> { await backendApi.post('/library/resources/permissions', permissionData); }

export async function logResourceUsage(resourceId: string, _tenantId?: string, _userId?: string, action?: string, metadata?: Record<string, unknown>): Promise<void> {
  await backendApi.post(`/library/resources/${resourceId}/usage`, { action, metadata });
}

// ============================================================================
// LIBRARY TRANSACTIONS (direct DB replacement helpers)
// ============================================================================

export interface LibraryTransactionWithDetails {
    id: string; transaction_type: string; issue_date: string; due_date: string | null;
    return_date: string | null; status: string; student_name: string;
    library_books: { id: string; title: string; isbn: string } | null;
    students: { id: string; admission_number: string; profile_id: string } | null;
}

export async function fetchLibraryTransactions(): Promise<LibraryTransactionWithDetails[]> {
    const { data } = await backendApi.get<LibraryTransactionWithDetails[]>('/library/transactions'); return data;
}

// ============================================================================
// LIBRARY STATISTICS (direct DB replacement helpers)
// ============================================================================

export interface LibraryStats {
    totalBooks: number; availableBooks: number; issuedBooks: number;
    totalTransactions: number; activeIssues: number; overdueBooks: number;
    uniqueBorrowers: number; circulationRate: string;
}

export async function fetchLibraryStatistics(): Promise<LibraryStats> {
    const { data } = await backendApi.get<LibraryStats>('/library/statistics'); return data;
}

// ============================================================================
// OVERDUE BOOKS (direct DB replacement helpers)
// ============================================================================

export interface OverdueBookEntry {
    id: string; due_date: string; issue_date: string;
    library_books: { id: string; title: string; isbn: string } | null;
    students: { id: string; admission_number: string; profile_id: string } | null;
    student_name: string; student_email?: string; student_phone?: string; days_overdue: number;
}

export async function fetchOverdueBooksList(): Promise<OverdueBookEntry[]> {
    const { data } = await backendApi.get<OverdueBookEntry[]>('/library/overdue'); return data;
}

// ============================================================================
// LIBRARY MANAGEMENT (direct DB replacement helpers)
// ============================================================================

export interface LibraryBookListItem {
    id: string; title: string; author: string | null; isbn: string | null;
    publisher?: string | null; category: string | null; total_copies: number;
    available_copies: number; created_at: string; updated_at: string;
}

export async function fetchLibraryBooksList(search?: string): Promise<LibraryBookListItem[]> {
    const { data } = await backendApi.get<LibraryBookListItem[]>('/library/books', { params: search ? { search } : undefined }); return data;
}

export async function addLibraryBook(book: { title: string; author: string; isbn: string; category: string; copies_total: number }): Promise<LibraryBookListItem> {
    const { data } = await backendApi.post<LibraryBookListItem>('/library/books', book); return data;
}
