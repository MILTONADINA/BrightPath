import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as libraryApi from '@/lib/api/library';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchBooks,
  fetchBookById,
  addBook,
  updateBook,
  deleteBook,
  borrowBook,
  returnBook,
  fetchBorrowings,
  fetchOverdueBooks,
  getLibraryStats,
  fetchLibraryStatistics,
  fetchOverdueBooksList,
  fetchLibraryBooksList,
  fetchLibraryTransactions,
  fetchSharedResources,
  createSharedResource,
  renewBorrowing,
  SHARED_RESOURCES_AVAILABLE,
  BORROWING_RENEW_AVAILABLE,
} from '@/lib/api/library';

// Real axios shape: the API envelope is nested under the response's `.data`.
const wire = (body: Record<string, unknown>) => ({ data: { success: true, ...body } });

describe('api/library', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false }, data: [] }));
    mockPost.mockResolvedValue({ data: { id: 'bk1' } });
    mockPatch.mockResolvedValue({ data: { id: 'bk1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchBooks', () => {
    it('calls GET /library/books', async () => {
      await fetchBooks();
      expect(mockGet).toHaveBeenCalledWith('/library/books', {
        params: { page: 1, limit: 100, search: undefined, category: undefined, available: undefined },
      });
    });

    it('passes only the backend-supported search, category, and availability params', async () => {
      await fetchBooks({ search: 'math', category: 'textbook', available: true });
      expect(mockGet).toHaveBeenCalledWith('/library/books', {
        params: { page: 1, limit: 100, search: 'math', category: 'textbook', available: true },
      });
    });
  });

  describe('fetchBookById', () => {
    it('calls GET /library/books/:id', async () => {
      mockGet.mockResolvedValue({ data: { id: 'bk1', title: 'Chemistry' } });
      const result = await fetchBookById('bk1');
      expect(mockGet).toHaveBeenCalledWith('/library/books/bk1');
      expect(result.title).toBe('Chemistry');
    });
  });

  describe('legacy fines are read-only', () => {
    it('does not expose the removed pay and waive operations', () => {
      expect(libraryApi).not.toHaveProperty('payFine');
      expect(libraryApi).not.toHaveProperty('waiveFine');
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('continues to fetch fines through the supported list route', async () => {
      const fines = [{ id: 'fine-1', amount: '25.00', status: 'pending' }];
      mockGet.mockResolvedValue(wire({ data: fines, meta: { page: 1, limit: 100, hasMore: false } }));
      expect(await libraryApi.fetchFines({ studentId: 'student-1', status: 'pending' })).toEqual(fines);
      expect(mockGet).toHaveBeenCalledWith('/library/fines', {
        params: { page: 1, limit: 100, studentId: 'student-1', status: 'pending' },
      });
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('refuses a fine whose amount is a JSON number instead of the exact decimal string', async () => {
      mockGet.mockResolvedValue(wire({ data: [{ id: 'fine-1', amount: 25 }], meta: { page: 1, limit: 100, hasMore: false } }));
      await expect(libraryApi.fetchFines()).rejects.toThrow('Invalid library fine amount');
    });
  });

  describe('addBook', () => {
    it('calls POST /library/books', async () => {
      const input = {
        organization_id: 'org1',
        title: 'Biology',
        category: 'textbook' as const,
        language: 'en',
        total_copies: 5,
        available_copies: 5,
        condition: 'good' as const,
        is_active: true,
      };
      await addBook(input);
      expect(mockPost).toHaveBeenCalledWith('/library/books', input);
    });
  });

  describe('updateBook', () => {
    it('calls PATCH /library/books/:id', async () => {
      mockPatch.mockResolvedValue({ data: { id: 'bk1' } });
      await updateBook('bk1', { available_copies: 3 });
      expect(mockPatch).toHaveBeenCalledWith('/library/books/bk1', { available_copies: 3 });
    });
  });

  describe('deleteBook', () => {
    it('calls DELETE /library/books/:id', async () => {
      await deleteBook('bk1');
      expect(mockDelete).toHaveBeenCalledWith('/library/books/bk1');
    });
  });

  describe('borrowBook', () => {
    it('calls POST /library/borrow with mapped fields', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b1' } });
      await borrowBook({
        book_id: 'bk1',
        borrower_type: 'student',
        borrower_id: 's1',
        due_date: '2026-05-15',
      });
      expect(mockPost).toHaveBeenCalledWith('/library/borrow', {
        bookId: 'bk1',
        borrowerId: 's1',
        borrowerType: 'student',
        dueDate: '2026-05-15',
      });
    });

    it('uses student_id as fallback for borrower_id', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b1' } });
      await borrowBook({
        book_id: 'bk1',
        borrower_type: 'student',
        student_id: 's2',
        due_date: '2026-05-15',
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/library/borrow',
        expect.objectContaining({ borrowerId: 's2' })
      );
    });

    it('throws when no borrower id supplied', async () => {
      await expect(
        borrowBook({ book_id: 'bk1', borrower_type: 'student', due_date: '2026-05-15' })
      ).rejects.toThrow('Borrower ID required');
    });
  });

  describe('returnBook', () => {
    it('calls POST /library/return/:borrowingId', async () => {
      mockPost.mockResolvedValue({
        data: { id: 'b1', fineAmount: '0.00', fine_amount: null },
      });
      const result = await returnBook('b1');
      expect(mockPost).toHaveBeenCalledWith('/library/return/b1');
      expect(result.fineAmount).toBe('0.00');
    });

    it('rejects a numeric fine response instead of rounding it', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b1', fineAmount: 50 } });
      await expect(returnBook('b1')).rejects.toThrow(
        /Invalid library return fine amount/,
      );
    });
  });

  describe('fetchBorrowings', () => {
    it('calls GET /library/borrowings', async () => {
      await fetchBorrowings();
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { page: 1, limit: 100, borrowerId: undefined, status: undefined },
      });
    });

    it('passes status filter', async () => {
      await fetchBorrowings({ status: 'overdue' });
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { page: 1, limit: 100, borrowerId: undefined, status: 'overdue' },
      });
    });
  });

  describe('fetchOverdueBooks', () => {
    it('calls GET /library/borrowings with status=overdue', async () => {
      await fetchOverdueBooks();
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { page: 1, limit: 100, status: 'overdue' },
      });
    });
  });

  describe('getLibraryStats', () => {
    it('calls GET /library/stats', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false }, data: { totalBooks: 100 } }));
      await getLibraryStats();
      expect(mockGet).toHaveBeenCalledWith('/library/stats');
    });
  });

  describe('fetchLibraryStatistics', () => {
    // R21-05: backend route is GET /library/stats (no /library/statistics route).
    it('calls GET /library/stats (not /library/statistics)', async () => {
      mockGet.mockResolvedValue({ meta: { page: 1, limit: 100, hasMore: false },
        data: {
          totalBooks: 200,
          availableBooks: 150,
          issuedBooks: 50,
          totalTransactions: 500,
          activeIssues: 50,
          overdueBooks: 5,
          uniqueBorrowers: 80,
          circulationRate: '75%',
        },
      });
      const result = await fetchLibraryStatistics();
      expect(mockGet).toHaveBeenCalledWith('/library/stats');
      expect(mockGet).not.toHaveBeenCalledWith('/library/statistics');
      expect(result.totalBooks).toBe(200);
    });
  });

  describe('fetchOverdueBooksList', () => {
    // R21-06: no GET /library/overdue route; map GET /library/borrowings?status=overdue.
    it('calls GET /library/borrowings with status=overdue (not /library/overdue)', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false }, data: [] }));
      await fetchOverdueBooksList('2026-06-01');
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { page: 1, limit: 100, status: 'overdue' },
      });
      expect(mockGet).not.toHaveBeenCalledWith('/library/overdue');
    });

    it('maps borrowing rows to the overdue display shape with computed days_overdue', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false },
        data: [
          {
            id: 'br1',
            borrower_id: 'stu1',
            borrowed_date: '2026-05-01',
            due_date: '2026-05-29T00:00:00.000Z',
            borrower: {
              id: 'stu1',
              type: 'student',
              name: 'Ada Obi',
              identifier: 'ADM-1',
              email: null,
              phone: null,
            },
            library_books: { id: 'bk1', title: 'Algebra', isbn: '111' },
          },
        ],
      }));
      const rows = await fetchOverdueBooksList('2026-06-01');
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe('br1');
      expect(rows[0].library_books?.title).toBe('Algebra');
      expect(rows[0].student_name).toBe('Ada Obi');
      expect(rows[0].students?.admission_number).toBe('ADM-1');
      expect(rows[0].days_overdue).toBe(3);
    });

    it('R121-35 / INV-TIME-001: uses the supplied tenant day rather than Date.now()', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false },
        data: [
          {
            id: 'br-zone',
            borrower_id: 'stu1',
            borrowed_date: '2026-08-01',
            due_date: '2026-08-21T00:00:00.000Z',
            library_books: { id: 'bk1', title: 'Algebra', isbn: '111' },
          },
        ],
      }));
      const rows = await fetchOverdueBooksList('2026-08-22');
      expect(rows[0].days_overdue).toBe(1);
    });
  });

  describe('fetchLibraryTransactions', () => {
    // R21-04: no GET /library/transactions route; map GET /library/borrowings.
    it('calls GET /library/borrowings (not /library/transactions)', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false }, data: [] }));
      await fetchLibraryTransactions('2026-06-01');
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', { params: { page: 1, limit: 100 } });
      expect(mockGet).not.toHaveBeenCalledWith('/library/transactions');
    });

    it('maps borrowing rows to the transaction display shape', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false },
        data: [
          {
            id: 't1',
            borrower_id: 'stu9',
            borrower_type: 'student',
            borrower: {
              id: 'stu9',
              type: 'student',
              name: 'Kofi Mensah',
              identifier: 'ADM-9',
              email: 'kofi@example.test',
              phone: null,
            },
            borrowed_date: '2026-05-02',
            due_date: '2026-06-02',
            returned_date: '2026-05-20',
            library_books: { id: 'bk2', title: 'Physics', isbn: '222' },
          },
        ],
      }));
      const rows = await fetchLibraryTransactions('2026-06-01');
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe('t1');
      expect(rows[0].issue_date).toBe('2026-05-02');
      expect(rows[0].return_date).toBe('2026-05-20');
      expect(rows[0].status).toBe('returned');
      expect(rows[0].library_books?.title).toBe('Physics');
      expect(rows[0].borrower).toMatchObject({ name: 'Kofi Mensah', identifier: 'ADM-9' });
      expect(rows[0].student_name).toBe('Kofi Mensah');
    });

    it('does not derive overdue from the browser instant on the due day', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false },
        data: [
          {
            id: 'today-1',
            borrower_id: 'stu1',
            borrowed_date: '2026-08-01',
            due_date: '2026-08-21T00:00:00.000Z',
            returned_date: null,
          },
        ],
      }));

      const rows = await fetchLibraryTransactions('2026-08-21');

      // R121-37 — INV-TIME-001: a @db.Date is compared as a tenant day.
      expect(rows[0].status).toBe('issued');
    });
  });

  // R21-07 now LIVE: the backend library-resources controller ships
  // GET/POST /library/resources (library-resources.controller.ts,
  // @Controller('library/resources')), so the client is re-enabled.
  describe('shared resources (R21-07 — feature live)', () => {
    it('is enabled and fetchSharedResources GETs /library/resources', async () => {
      expect(SHARED_RESOURCES_AVAILABLE).toBe(true);
      await fetchSharedResources();
      expect(mockGet).toHaveBeenCalledWith('/library/resources', {
        params: { page: 1, limit: 100 },
      });
    });

    it('walks every numbered page so a large tenant is not truncated', async () => {
      const row = (id: string) => ({
        id,
        tenant_id: 't1',
        title: id,
        created_at: '2026-01-01',
        updated_at: '2026-01-02',
      });
      mockGet
        .mockResolvedValueOnce(wire({ meta: { page: 1, limit: 100, hasMore: true }, data: [row('r1')] }))
        .mockResolvedValueOnce(wire({ meta: { page: 2, limit: 100, hasMore: false }, data: [row('r2')] }));
      const resources = await fetchSharedResources();
      expect(resources.map((r) => r.id)).toEqual(['r1', 'r2']);
      expect(mockGet).toHaveBeenLastCalledWith('/library/resources', {
        params: { page: 2, limit: 100 },
      });
    });

    it('does not invent unsupported rating or version claims', async () => {
      mockGet.mockResolvedValue(wire({ meta: { page: 1, limit: 100, hasMore: false },
        data: [
          {
            id: 'r1',
            tenant_id: 't1',
            title: 'Guide',
            created_at: '2026-01-01',
            updated_at: '2026-01-02',
            content: {},
          },
        ],
      }));
      const [resource] = await fetchSharedResources();
      expect(resource).not.toHaveProperty('rating_avg');
      expect(resource).not.toHaveProperty('version');
    });

    it('createSharedResource POSTs to /library/resources', async () => {
      await createSharedResource({
        organization_id: 'o1',
        resource_type: 'doc',
        title: 'X',
        is_published: false,
      });
      expect(mockPost).toHaveBeenCalledWith(
        '/library/resources',
        expect.objectContaining({
          resource_type: 'doc',
          title: 'X',
          is_published: false,
          organization_id: 'o1',
        })
      );
    });
  });

  describe('renewBorrowing (R21-09 honest-degrade)', () => {
    it('is gated off and throws instead of PATCHing the non-existent renew route', async () => {
      expect(BORROWING_RENEW_AVAILABLE).toBe(false);
      await expect(renewBorrowing('br1')).rejects.toThrow(/not available/i);
      expect(mockPatch).not.toHaveBeenCalledWith(
        '/library/borrowings/br1/renew',
        expect.anything()
      );
    });
  });

  describe('fetchLibraryBooksList', () => {
    it('calls GET /library/books without params when no search', async () => {
      await fetchLibraryBooksList();
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: { search: undefined, page: 1, limit: 100 } });
    });

    it('passes search param when provided', async () => {
      await fetchLibraryBooksList('biology');
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: { page: 1, limit: 100, search: 'biology' } });
    });
  });
});
