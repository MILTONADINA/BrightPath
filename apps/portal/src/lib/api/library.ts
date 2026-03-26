/**
 * Library Management API Service
 * 
 * Handles library inventory and borrowing operations via NestJS backend
 */

import { backendApi } from './backendApi';

export interface LibraryBook {
    id: string;
    tenant_id: string;
    organization_id: string;
    title: string;
    author?: string | null;
    isbn?: string | null;
    publisher?: string | null;
    publication_year?: number | null;
    edition?: string | null;
    category: 'textbook' | 'fiction' | 'non_fiction' | 'reference' | 'periodical' | 'multimedia';
    subject?: string | null;
    language: string;
    total_copies: number;
    available_copies: number;
    shelf_location?: string | null;
    condition: 'excellent' | 'good' | 'fair' | 'poor' | 'damaged';
    purchase_date?: string | null;
    purchase_price?: number | null;
    is_active: boolean;
    cover_image_url?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at: string;
}

export interface LibraryBorrowing {
    id: string;
    tenant_id: string;
    book_id: string;
    borrower_type: 'student' | 'staff';
    borrower_id: string;
    borrowed_date: string;
    due_date: string;
    returned_date?: string | null;
    status: 'borrowed' | 'returned' | 'overdue' | 'lost';
    condition_at_return?: string | null;
    fine_amount: number;
    fine_paid: boolean;
    notes?: string | null;
    issued_by: string;
    returned_to?: string | null;
    created_at: string;
    updated_at: string;
}

/**
 * Add book to inventory
 */
export async function addBook(
    input: Omit<LibraryBook, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<LibraryBook> {
    const { data } = await backendApi.post('/library/books', input);
    return data;
}

/**
 * Update book details
 */
export async function updateBook(id: string, updates: Partial<LibraryBook>): Promise<LibraryBook> {
    const { data } = await backendApi.patch(`/library/books/${id}`, updates);
    return data;
}

/**
 * Search books (fetchBooks)
 */
export async function fetchBooks(params?: {
    search?: string;
    category?: string;
    organizationId?: string;
    available?: boolean;
}): Promise<LibraryBook[]> {
    const { data } = await backendApi.get('/library/books', {
        params: {
            search: params?.search,
            category: params?.category,
            available: params?.available,
        }
    });
    return data;
}

// Alias for searchBooks to maintain compatibility if needed
export const searchBooks = fetchBooks;

/**
 * Fetch book by ID
 */
export async function fetchBookById(id: string): Promise<LibraryBook> {
    const { data } = await backendApi.get(`/library/books/${id}`);
    return data;
}

/**
 * Fetch categories
 */
export async function fetchCategories() {
    // Return preset categories - could be enhanced with backend endpoint
    return [
        { id: 'textbook', name: 'Textbook' },
        { id: 'fiction', name: 'Fiction' },
        { id: 'non_fiction', name: 'Non-Fiction' },
        { id: 'reference', name: 'Reference' },
        { id: 'periodical', name: 'Periodical' },
        { id: 'multimedia', name: 'Multimedia' },
    ];
}

/**
 * Delete a book
 */
export async function deleteBook(id: string): Promise<void> {
    await backendApi.delete(`/library/books/${id}`);
}

/**
 * Borrow book
 */
export async function borrowBook(
    input: {
        book_id: string;
        borrower_type: 'student' | 'staff';
        student_id?: string;
        borrower_id?: string;
        due_date: string;
        issued_by?: string;
    }
): Promise<LibraryBorrowing> {
    const borrowerId = input.borrower_id || input.student_id;
    if (!borrowerId) throw new Error("Borrower ID required");

    const { data } = await backendApi.post('/library/borrow', {
        bookId: input.book_id,
        borrowerId: borrowerId,
        borrowerType: input.borrower_type,
        dueDate: input.due_date,
    });
    return data;
}

/**
 * Return book
 */
export async function returnBook(
    borrowingId: string, 
    _condition?: string, 
    _returnedTo?: string
): Promise<LibraryBorrowing> {
    const { data } = await backendApi.post(`/library/return/${borrowingId}`);
    return data;
}

/**
 * Renew borrowing (extend due date)
 */
export async function renewBorrowing(
  borrowingId: string,
  days = 14
): Promise<LibraryBorrowing> {
  const { data } = await backendApi.patch<LibraryBorrowing>(
    `/library/borrowings/${borrowingId}/renew`,
    { days }
  );
  return data;
}

/**
 * Get borrowing history (fetchBorrowings)
 */
export async function fetchBorrowings(params?: {
    studentId?: string;
    borrowerId?: string;
    borrowerType?: 'student' | 'staff';
    status?: LibraryBorrowing['status'];
}): Promise<LibraryBorrowing[]> {
    const borrowerId = params?.borrowerId || params?.studentId;
    const { data } = await backendApi.get('/library/borrowings', {
        params: {
            borrowerId,
            status: params?.status,
        }
    });
    return data;
}

// Alias for getBorrowingHistory
export const getBorrowingHistory = fetchBorrowings;

/**
 * Get overdue books (fetchOverdueBooks)
 */
export async function fetchOverdueBooks(): Promise<LibraryBorrowing[]> {
    const { data } = await backendApi.get('/library/borrowings', {
        params: { status: 'overdue' }
    });
    return data;
}

export const getOverdueBooks = fetchOverdueBooks;

/**
 * Get Library Stats
 */
export async function getLibraryStats() {
    const { data } = await backendApi.get('/library/stats');
    return data;
}

// ============================================================================
// RESERVATIONS
// ============================================================================

export async function createReservation(bookId: string, studentId: string) {
    const { data } = await backendApi.post('/library/reservations', {
        bookId,
        studentId
    });
    return data;
}

export async function cancelReservation(reservationId: string): Promise<void> {
    await backendApi.delete(`/library/reservations/${reservationId}`);
}

export async function fetchReservations(studentId?: string) {
    const { data } = await backendApi.get('/library/reservations', {
        params: { studentId }
    });
    return data;
}

// ============================================================================
// FINES
// ============================================================================

export async function fetchFines(params?: {
    studentId?: string;
    status?: 'pending' | 'paid' | 'waived';
}) {
    const { data } = await backendApi.get('/library/fines', {
        params
    });
    return data;
}

export async function payFine(fineId: string) {
    const { data } = await backendApi.post(`/library/fines/${fineId}/pay`);
    return data;
}

export async function waiveFine(fineId: string, reason: string) {
    const { data } = await backendApi.post(`/library/fines/${fineId}/waive`, { reason });
    return data;
}

// ============================================================================
// SHARED RESOURCES
// ============================================================================

export interface SharedResource {
    id: string;
    tenant_id: string;
    school_id: string;
    resource_type: string;
    title: string;
    description: string | null;
    file_url: string | null;
    file_size: number | null;
    mime_type: string | null;
    is_published: boolean;
    published_at: string | null;
    download_count: number;
    created_at: string;
    updated_at: string;
}

export interface ResourcePermission {
    id: string;
    resource_id: string;
    tenant_id: string | null;
    school_id: string | null;
    access_level: 'view' | 'download' | 'edit' | 'admin';
    granted_by: string | null;
    granted_at: string;
    expires_at: string | null;
}

export async function fetchSharedResources(resourceType?: string): Promise<SharedResource[]> {
  const { data } = await backendApi.get<SharedResource[]>('/library/resources', {
    params: { resourceType },
  });
  return data;
}

export async function createSharedResource(
  resourceData: {
    organization_id: string;
    resource_type: string;
    title: string;
    description?: string | null;
    content?: Record<string, unknown> | string;
    file_paths?: string[];
    tags?: string[];
    is_published: boolean;
  },
  _tenantId?: string,
  _userId?: string
): Promise<SharedResource | null> {
  const { data } = await backendApi.post<SharedResource>('/library/resources', resourceData);
  return data;
}

export async function publishSharedResource(resourceId: string): Promise<void> {
  await backendApi.post(`/library/resources/${resourceId}/publish`);
}

export async function grantResourcePermission(
  permissionData: {
    resource_id: string;
    tenant_id?: string | null;
    school_id?: string | null;
    access_level: 'view' | 'download' | 'edit' | 'admin';
    expires_at?: string | null;
  },
  _userId?: string
): Promise<void> {
  await backendApi.post('/library/resources/permissions', permissionData);
}

export async function logResourceUsage(
  resourceId: string,
  _tenantId?: string,
  _userId?: string,
  action?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  await backendApi.post(`/library/resources/${resourceId}/usage`, { action, metadata });
}

// ============================================================================
// LIBRARY TRANSACTIONS (direct DB replacement helpers)
// ============================================================================

export interface LibraryTransactionWithDetails {
    id: string;
    transaction_type: string;
    issue_date: string;
    due_date: string | null;
    return_date: string | null;
    status: string;
    student_name: string;
    library_books: {
        id: string;
        title: string;
        isbn: string;
    } | null;
    students: {
        id: string;
        admission_number: string;
        profile_id: string;
    } | null;
}

export async function fetchLibraryTransactions(): Promise<LibraryTransactionWithDetails[]> {
    const { data } = await backendApi.get<LibraryTransactionWithDetails[]>('/library/transactions');
    return data;
}

// ============================================================================
// LIBRARY STATISTICS (direct DB replacement helpers)
// ============================================================================

export interface LibraryStats {
    totalBooks: number;
    availableBooks: number;
    issuedBooks: number;
    totalTransactions: number;
    activeIssues: number;
    overdueBooks: number;
    uniqueBorrowers: number;
    circulationRate: string;
}

export async function fetchLibraryStatistics(): Promise<LibraryStats> {
    const { data } = await backendApi.get<LibraryStats>('/library/statistics');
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
    students: { id: string; admission_number: string; profile_id: string } | null;
    student_name: string;
    student_email?: string;
    student_phone?: string;
    days_overdue: number;
}

export async function fetchOverdueBooksList(): Promise<OverdueBookEntry[]> {
    const { data } = await backendApi.get<OverdueBookEntry[]>('/library/overdue');
    return data;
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
    total_copies: number;
    available_copies: number;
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
    copies_total: number;
}): Promise<LibraryBookListItem> {
    const { data } = await backendApi.post<LibraryBookListItem>('/library/books', book);
    return data;
}
