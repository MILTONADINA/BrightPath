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
import { calendarDayDistance, isPastDueDay } from '../../date/tenant-day';

// ============================================================================
// SHARED RESOURCES
// ============================================================================

/**
 * The library-resources backend controller now ships GET /library/resources
 * (list) and POST /library/resources (create), tenant-scoped from the JWT, so
 * listing/creating shared resources is wired end-to-end.
 */
export const SHARED_RESOURCES_AVAILABLE = true;

export interface SharedResource {
    id: string; tenant_id: string; school_id: string | null;
    organization_id?: string | null; resource_type: string;
    title: string; description: string | null;
    content?: Record<string, unknown> | null;
    file_url?: string | null; file_paths: string[]; tags: string[];
    file_size?: number | null; mime_type?: string | null;
    is_published: boolean; published_at: string | null; download_count: number;
    rating_avg: number; version: string;
    created_by?: string | null; created_at: string; updated_at: string;
}

export interface ResourcePermission {
    id: string; resource_id: string; tenant_id: string | null; school_id: string | null;
    access_level: 'view' | 'download' | 'edit' | 'admin'; granted_by: string | null;
    granted_at: string; expires_at: string | null;
}

/** Raw shared_resources row as returned by the backend (content holds extras). */
interface RawSharedResource {
  id: string; tenant_id: string; school_id?: string | null;
  organization_id?: string | null; resource_type?: string | null;
  title: string; description?: string | null;
  content?: Record<string, unknown> | null;
  is_published?: boolean; published_at?: string | null; download_count?: number;
  created_by?: string | null; created_at: string; updated_at: string;
}

/** Map a backend row to the client SharedResource shape (tags/file_paths live in content). */
function mapSharedResource(row: RawSharedResource): SharedResource {
  const content = (row.content ?? {}) as Record<string, unknown>;
  const tags = Array.isArray(content.tags) ? (content.tags as string[]) : [];
  const filePaths = Array.isArray(content.file_paths) ? (content.file_paths as string[]) : [];
  return {
    id: row.id, tenant_id: row.tenant_id, school_id: row.school_id ?? null,
    organization_id: row.organization_id ?? null, resource_type: row.resource_type ?? 'course_material',
    title: row.title, description: row.description ?? null, content,
    file_paths: filePaths, tags,
    is_published: row.is_published ?? false, published_at: row.published_at ?? null,
    download_count: row.download_count ?? 0,
    rating_avg: typeof content.rating_avg === 'number' ? content.rating_avg : 0,
    version: typeof content.version === 'string' ? content.version : '1.0',
    created_by: row.created_by ?? null, created_at: row.created_at, updated_at: row.updated_at,
  };
}

export async function fetchSharedResources(resourceType?: string): Promise<SharedResource[]> {
  const { data } = await backendApi.get<RawSharedResource[]>('/library/resources', {
    params: { ...(resourceType ? { resource_type: resourceType } : {}), limit: 100 },
  });
  return (data || []).map(mapSharedResource);
}

export async function createSharedResource(
  resourceData: { organization_id?: string; resource_type: string; title: string; description?: string | null; content?: Record<string, unknown> | string; file_paths?: string[]; tags?: string[]; is_published: boolean; },
  _tenantId?: string, _userId?: string
): Promise<SharedResource | null> {
  // tenant_id/created_by are resolved from the JWT server-side — never sent.
  const content = typeof resourceData.content === 'string'
    ? { body: resourceData.content }
    : resourceData.content;
  const { data } = await backendApi.post<RawSharedResource>('/library/resources', {
    resource_type: resourceData.resource_type,
    title: resourceData.title,
    description: resourceData.description ?? undefined,
    content,
    file_paths: resourceData.file_paths,
    tags: resourceData.tags,
    is_published: resourceData.is_published,
    organization_id: resourceData.organization_id || undefined,
  });
  return data ? mapSharedResource(data) : null;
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

function borrowingStatus(b: RawBorrowing, today: string): string {
    if (b.returned_date) return 'returned';
    // due_date is @db.Date: the caller supplies the tenant day so this mapper
    // cannot silently classify against the browser instant (INV-TIME-001).
    if (isPastDueDay(b.due_date, today)) return 'overdue';
    return 'issued';
}

function toBook(b: RawBorrowing): LibraryTransactionWithDetails['library_books'] {
    return b.library_books ? { id: b.library_books.id, title: b.library_books.title, isbn: b.library_books.isbn ?? '' } : null;
}

// No GET /library/transactions route exists; map the real borrowings feed instead.
export async function fetchLibraryTransactions(today: string): Promise<LibraryTransactionWithDetails[]> {
    const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings');
    return (data || []).map((b) => ({
        id: b.id,
        transaction_type: b.borrower_type ?? 'borrow',
        issue_date: b.borrowed_date,
        due_date: b.due_date,
        return_date: b.returned_date ?? null,
        status: borrowingStatus(b, today),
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
export async function fetchOverdueBooksList(today: string): Promise<OverdueBookEntry[]> {
    const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings', { params: { status: 'overdue' } });
    return (data || []).map((b) => {
        // R121-35 / INV-TIME-001: this mapper has no tenant context, so its
        // caller supplies the tenant day; browser milliseconds are forbidden.
        const daysOverdue = Math.max(0, calendarDayDistance(b.due_date, today));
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
