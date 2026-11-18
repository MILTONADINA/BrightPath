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
export * from './shared-resources';

// ============================================================================
// LIBRARY TRANSACTIONS (mapped from GET /library/borrowings)
// ============================================================================

export interface LibraryTransactionWithDetails {
  id: string;
  transaction_type: string;
  issue_date: string;
  due_date: string | null;
  return_date: string | null;
  status: string;
  student_name: string;
  library_books: { id: string; title: string; isbn: string } | null;
  students: { id: string; admission_number: string; profile_id?: string } | null;
  borrower: LibraryBorrowerIdentity | null;
}

export interface LibraryBorrowerIdentity {
  id: string;
  type: 'student' | 'staff';
  name: string;
  identifier: string;
  email: string | null;
  phone: string | null;
}

/** Raw borrowing row returned by GET /library/borrowings (include: library_books). */
interface RawBorrowing {
  id: string;
  borrower_id: string;
  borrower_type?: string;
  borrowed_date: string;
  due_date: string | null;
  returned_date?: string | null;
  status?: string;
  borrower?: LibraryBorrowerIdentity | null;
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
  return b.library_books
    ? { id: b.library_books.id, title: b.library_books.title, isbn: b.library_books.isbn ?? '' }
    : null;
}

// No GET /library/transactions route exists; map the real borrowings feed instead.
export async function fetchLibraryTransactions(
  today: string
): Promise<LibraryTransactionWithDetails[]> {
  const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings');
  return (data || []).map((b) => ({
    id: b.id,
    transaction_type: b.borrower_type ?? 'borrow',
    issue_date: b.borrowed_date,
    due_date: b.due_date,
    return_date: b.returned_date ?? null,
    status: borrowingStatus(b, today),
    student_name: b.borrower?.name || 'Identity unavailable',
    borrower: b.borrower ?? null,
    library_books: toBook(b),
    students:
      b.borrower?.type === 'student'
        ? { id: b.borrower.id, admission_number: b.borrower.identifier }
        : null,
  }));
}

// ============================================================================
// LIBRARY STATISTICS (direct DB replacement helpers)
// ============================================================================

export interface LibraryStats {
  totalTitles: number;
  totalBooks: number;
  availableBooks: number;
  issuedBooks: number;
  totalBorrowed: number;
  overdueBorrowings: number;
  pendingFinesCount: number;
  pendingFinesAmount: string;
  totalTransactions: number;
  activeIssues: number;
  overdueBooks: number;
  uniqueBorrowers: number;
  circulationRate: string;
}

// Backend route is GET /library/stats (no /library/statistics route exists).
export async function fetchLibraryStatistics(): Promise<LibraryStats> {
  const { data } = await backendApi.get<LibraryStats>('/library/stats');
  return data;
}

// ============================================================================
// OVERDUE BOOKS (direct DB replacement helpers)
// ============================================================================

export interface OverdueBookEntry {
  id: string;
  due_date: string;
  issue_date: string;
  library_books: { id: string; title: string; isbn: string } | null;
  students: { id: string; admission_number: string; profile_id?: string } | null;
  student_name: string;
  student_email?: string;
  student_phone?: string;
  days_overdue: number;
  borrower: LibraryBorrowerIdentity | null;
}

// No GET /library/overdue route exists; 'overdue' is a status filter on
// GET /library/borrowings. Map those rows into the overdue display shape.
export async function fetchOverdueBooksList(today: string): Promise<OverdueBookEntry[]> {
  const { data } = await backendApi.get<RawBorrowing[]>('/library/borrowings', {
    params: { status: 'overdue' },
  });
  return (data || []).map((b) => {
    // R121-35 / INV-TIME-001: this mapper has no tenant context, so its
    // caller supplies the tenant day; browser milliseconds are forbidden.
    const daysOverdue = Math.max(0, calendarDayDistance(b.due_date, today));
    return {
      id: b.id,
      due_date: b.due_date ?? '',
      issue_date: b.borrowed_date,
      library_books: toBook(b),
      student_name: b.borrower?.name || 'Identity unavailable',
      borrower: b.borrower ?? null,
      students:
        b.borrower?.type === 'student'
          ? { id: b.borrower.id, admission_number: b.borrower.identifier }
          : null,
      student_email: b.borrower?.email ?? undefined,
      student_phone: b.borrower?.phone ?? undefined,
      days_overdue: daysOverdue,
    };
  });
}

// ============================================================================
// LIBRARY MANAGEMENT (direct DB replacement helpers)
// ============================================================================

export interface LibraryBookListItem {
  id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  publisher?: string | null;
  category: string | null;
  /** FR-008: derived from registered copies, never a stored counter. */
  copies_total: number;
  copies_available: number;
  created_at: string;
  updated_at: string;
}

export async function fetchLibraryBooksList(search?: string): Promise<LibraryBookListItem[]> {
  const { data } = await backendApi.get<LibraryBookListItem[]>('/library/books', {
    params: search ? { search } : undefined,
  });
  return data;
}

export async function addLibraryBook(book: {
  title: string;
  author: string;
  isbn: string;
  category: string;
}): Promise<LibraryBookListItem> {
  // FR-008: CreateBookDto no longer accepts copy counters; copies are
  // registered separately and availability is derived.
  const { data } = await backendApi.post<LibraryBookListItem>('/library/books', book);
  return data;
}
