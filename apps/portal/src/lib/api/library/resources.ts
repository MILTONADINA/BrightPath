/**
 * Library API - Shared Resources, Transactions, Statistics & Management
 *
 * Route map note (backend library controllers):
 *   library.controller            → POST/GET/GET:id/PATCH:id/DELETE /library/books, GET /library/stats
 *   library-circulation.controller→ POST /library/borrow, POST /library/return/:id,
 *                                    GET /library/borrowings (?status=overdue), reservations
 *   library-fines.controller      → GET /library/fines, POST /library/fines/:id/{pay,waive}
 *   library-resources.controller  → ONLY POST :id/publish, POST :id/usage, POST permissions
 *                                    (NO bare @Get list, NO bare @Post create)
 * The list/create shared-resource endpoints are NOT implemented, so those helpers
 * degrade honestly instead of firing guaranteed-404 requests.
 */

import { backendApi } from '../backendApi';

// ============================================================================
// SHARED RESOURCES
// ============================================================================

/**
 * The library-resources backend controller exposes no list (GET) or bare
 * create (POST) route, so listing/creating shared resources is not wired yet.
 * Listing degrades to an empty result (honest empty-state on the dashboard);
 * creating throws an explicit "not available" error surfaced by the mutation's
 * onError toast. Re-enable by restoring the real calls once the backend ships
 * GET/POST /library/resources.
 */
export const SHARED_RESOURCES_AVAILABLE = false;
const SHARED_RESOURCES_UNAVAILABLE = 'Shared resources are not available yet.';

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

export async function fetchSharedResources(_resourceType?: string): Promise<SharedResource[]> {
  // No GET /library/resources route exists — return an honest empty list.
  return [];
}

export async function createSharedResource(
  _resourceData: { organization_id: string; resource_type: string; title: string; description?: string | null; content?: Record<string, unknown> | string; file_paths?: string[]; tags?: string[]; is_published: boolean; },
  _tenantId?: string, _userId?: string
): Promise<SharedResource | null> {
  // No bare POST /library/resources route exists — fail honestly.
  throw new Error(SHARED_RESOURCES_UNAVAILABLE);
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
// LIBRARY TRANSACTIONS (mapped from GET /library/borrowings)
// ============================================================================

export interface LibraryTransactionWithDetails {
    id: string; transaction_type: string; issue_date: string; due_date: string | null;
    return_date: string | null; status: string; student_name: string;
    library_books: { id: string; title: string; isbn: string } | null;
    students: { id: string; admission_number: string; profile_id: string } | null;
}

/** Raw borrowing row returned by GET /library/borrowings (include: library_books). */
interface RawBorrowing {
    id: string; borrower_id: string; borrower_type?: string;
    borrowed_date: string; due_date: string | null; returned_date?: string | null;
    status?: string;
    library_books?: { id: string; title: string; isbn?: string | null } | null;
}

function borrowingStatus(b: RawBorrowing): string {
    if (b.returned_date) return 'returned';
    if (b.due_date && new Date(b.due_date) < new Date()) return 'overdue';
    return 'issued';
}

function toBook(b: RawBorrowing): LibraryTransactionWithDetails['library_books'] {
    return b.library_books ? { id: b.library_books.id, title: b.library_books.title, isbn: b.library_books.isbn ?? '' } : null;
}

// No GET /library/transactions route exists; map the real borrowings feed instead.
export async function fetchLibraryTransactions(): Promise<LibraryTransactionWithDetails[]> {
    const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings');
    return (data || []).map((b) => ({
        id: b.id,
        transaction_type: b.borrower_type ?? 'borrow',
        issue_date: b.borrowed_date,
        due_date: b.due_date,
        return_date: b.returned_date ?? null,
        status: borrowingStatus(b),
        student_name: b.borrower_id,
        library_books: toBook(b),
        students: null,
    }));
}

// ============================================================================
// LIBRARY STATISTICS (direct DB replacement helpers)
// ============================================================================

export interface LibraryStats {
    totalBooks: number; availableBooks: number; issuedBooks: number;
    totalTransactions: number; activeIssues: number; overdueBooks: number;
    uniqueBorrowers: number; circulationRate: string;
}

// Backend route is GET /library/stats (no /library/statistics route exists).
export async function fetchLibraryStatistics(): Promise<LibraryStats> {
    const { data } = await backendApi.get<LibraryStats>('/library/stats'); return data;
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

// No GET /library/overdue route exists; 'overdue' is a status filter on
// GET /library/borrowings. Map those rows into the overdue display shape.
export async function fetchOverdueBooksList(): Promise<OverdueBookEntry[]> {
    const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings', { params: { status: 'overdue' } });
    const now = Date.now();
    return (data || []).map((b) => {
        const due = b.due_date ? new Date(b.due_date).getTime() : now;
        const daysOverdue = Math.max(0, Math.floor((now - due) / 86_400_000));
        return {
            id: b.id,
            due_date: b.due_date ?? '',
            issue_date: b.borrowed_date,
            library_books: toBook(b),
            students: null,
            student_name: b.borrower_id,
            days_overdue: daysOverdue,
        };
    });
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

export async function addLibraryBook(book: { title: string; author: string; isbn: string; category: string; total_copies: number }): Promise<LibraryBookListItem> {
    // CreateBookDto whitelists `total_copies` (not `copies_total`); the field name
    // must match exactly or forbidNonWhitelisted 400s the request.
    const { data } = await backendApi.post<LibraryBookListItem>('/library/books', book); return data;
}
