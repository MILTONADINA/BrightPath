import { fetchLibraryRows } from './pagination';
/**
 * Library API - Books, Borrowing & Fines
 */

import { backendApi } from '../backendApi';
import type { LibraryStats } from './resources';
import { decodeLibraryFineRows, decodeLibraryReturnMoney } from './return-money';

export interface LibraryBook {
    id: string; tenant_id: string; organization_id: string; title: string;
    author?: string | null; isbn?: string | null; publisher?: string | null;
    publication_year?: number | null; edition?: string | null;
    category: 'textbook' | 'fiction' | 'non_fiction' | 'reference' | 'periodical' | 'multimedia';
    subject?: string | null; language: string; total_copies: number; available_copies: number;
    shelf_location?: string | null; condition: 'excellent' | 'good' | 'fair' | 'poor' | 'damaged';
    purchase_date?: string | null;
    // `library_books.purchase_price` is `@db.Decimal(10,2)`: Prisma serialises
    // it OUT as a string, and Create/UpdateBookDto guard it with @IsExactMoney,
    // which rejects a JSON number IN (INV-MONEY-002). String on both legs.
    purchase_price?: string | null; is_active: boolean;
    cover_image_url?: string | null; notes?: string | null; created_at: string; updated_at: string;
}

// Matches the real backend row from GET /library/borrowings: the columns on
// the library_borrowings table plus the `include: { library_books: true }`
// relation. There is NO borrowed_at / issued_at / returned_at column and NO
// borrower/student include — render code must use these fields only.
export interface LibraryBorrowing {
    id: string; tenant_id: string; book_id: string; borrower_type: 'student' | 'staff';
    borrower_id: string; borrowed_date: string; due_date: string; returned_date?: string | null;
    status: 'borrowed' | 'returned' | 'overdue' | 'lost'; condition_at_return?: string | null;
    fine_amount: string | null; fine_paid: boolean; notes?: string | null; issued_by: string;
    returned_to?: string | null; created_at: string; updated_at: string;
    library_books?: { id?: string; title?: string | null } | null;
}

// The borrowing `status` FILTER accepts the backend LibraryBorrowingStatus enum
// (borrowed | returned | overdue). A row can read 'lost', but filtering by it is a 400.
export const LIBRARY_BORROWING_FILTER_STATUSES = ['borrowed', 'returned', 'overdue'] as const;
export type LibraryBorrowingFilterStatus = (typeof LIBRARY_BORROWING_FILTER_STATUSES)[number];

// Matches LibraryFineResponseDto from GET /library/fines. `amount` is the exact
// decimal string the backend sends (EXACT_MONEY_PATTERN), NOT the Supabase row's
// `number`, so it is never summed or compared as a float.
export interface LibraryFineRecord {
    id: string; tenant_id: string; borrowing_id: string; student_id: string;
    fine_type: string; amount: string; days_overdue: number | null;
    status: string | null; paid_date: string | null; waived_by: string | null;
    waived_reason: string | null; notes: string | null; created_at: string; updated_at: string;
    library_borrowings?: { id?: string; book_id?: string; library_books?: { id?: string; title?: string | null } | null } | null;
}

export interface LibraryReturnResult extends LibraryBorrowing {
    fineAmount: string;
}

/**
 * Wire body of POST /library/books (CreateBookDto). organization_id is optional
 * and validated server-side; tenant and actor come from the session, never the body.
 */
export interface CreateBookInput {
    organization_id?: string; title: string; author?: string; isbn?: string; publisher?: string;
    publication_year?: number; edition?: string; category: string; subject?: string; language?: string;
    total_copies?: number; available_copies?: number; shelf_location?: string; condition?: string;
    purchase_date?: string; purchase_price?: string; is_active?: boolean;
    cover_image_url?: string; notes?: string;
}

/** Wire body of PATCH /library/books/:id (UpdateBookDto): the same fields, all optional, no organization_id. */
export type UpdateBookInput = Partial<Omit<CreateBookInput, 'organization_id'>>;

export async function addBook(input: CreateBookInput): Promise<LibraryBook> {
    const { data } = await backendApi.post('/library/books', input); return data;
}

export async function updateBook(id: string, updates: UpdateBookInput): Promise<LibraryBook> {
    const { data } = await backendApi.patch(`/library/books/${id}`, updates); return data;
}

export async function fetchBooks(params?: { search?: string; category?: string; available?: boolean }): Promise<LibraryBook[]> {
    return fetchLibraryRows<LibraryBook>('/library/books', { search: params?.search, category: params?.category, available: params?.available });
}

export const searchBooks = fetchBooks;

export async function fetchBookById(id: string): Promise<LibraryBook> {
    const { data } = await backendApi.get(`/library/books/${id}`); return data;
}

export async function fetchCategories() {
    return [
        { id: 'textbook', name: 'Textbook' }, { id: 'fiction', name: 'Fiction' },
        { id: 'non_fiction', name: 'Non-Fiction' }, { id: 'reference', name: 'Reference' },
        { id: 'periodical', name: 'Periodical' }, { id: 'multimedia', name: 'Multimedia' },
    ];
}

export async function deleteBook(id: string): Promise<void> { await backendApi.delete(`/library/books/${id}`); }

export async function borrowBook(input: { book_id: string; borrower_type: 'student' | 'staff'; student_id?: string; borrower_id?: string; due_date: string; issued_by?: string; }): Promise<LibraryBorrowing> {
    const borrowerId = input.borrower_id || input.student_id;
    if (!borrowerId) throw new Error("Borrower ID required");
    const { data } = await backendApi.post('/library/borrow', { bookId: input.book_id, borrowerId, borrowerType: input.borrower_type, dueDate: input.due_date }); return data;
}

export async function returnBook(borrowingId: string, _condition?: string, _returnedTo?: string): Promise<LibraryReturnResult> {
    const { data } = await backendApi.post<unknown>(`/library/return/${borrowingId}`);
    return decodeLibraryReturnMoney<LibraryReturnResult>(data);
}

// No PATCH /library/borrowings/:id/renew route exists on any library
// controller. Fail honestly instead of firing a guaranteed-404 PATCH that the
// success handler would mislabel as "Borrowing renewed". Re-enable by restoring
// the real call once the backend ships a renew route.
export const BORROWING_RENEW_AVAILABLE = false;

export async function renewBorrowing(_borrowingId: string, _days = 14): Promise<LibraryBorrowing> {
  throw new Error('Book renewal is not available yet.');
}

export async function fetchBorrowings(params?: { studentId?: string; borrowerId?: string; borrowerType?: 'student' | 'staff'; status?: LibraryBorrowingFilterStatus }): Promise<LibraryBorrowing[]> {
    const borrowerId = params?.borrowerId || params?.studentId;
    // A JavaScript caller can still pass 'lost' (or any text): refuse it here instead of sending a request the backend answers with a 400.
    if (params?.status !== undefined && !LIBRARY_BORROWING_FILTER_STATUSES.includes(params.status)) {
        throw new Error('Unsupported borrowing status filter.');
    }
    return fetchLibraryRows<LibraryBorrowing>('/library/borrowings', { borrowerId, borrowerType: params?.borrowerType, status: params?.status });
}

export const getBorrowingHistory = fetchBorrowings;

export async function fetchOverdueBooks(): Promise<LibraryBorrowing[]> {
    return fetchLibraryRows<LibraryBorrowing>('/library/borrowings', { status: 'overdue' });
}

export const getOverdueBooks = fetchOverdueBooks;

export async function getLibraryStats(): Promise<LibraryStats> {
    const { data } = await backendApi.get<LibraryStats>('/library/stats'); return data;
}

// ============================================================================
// FINES
// ============================================================================

export async function fetchFines(params?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' }): Promise<LibraryFineRecord[]> {
    return decodeLibraryFineRows(await fetchLibraryRows<LibraryFineRecord>('/library/fines', { studentId: params?.studentId, status: params?.status }));
}
