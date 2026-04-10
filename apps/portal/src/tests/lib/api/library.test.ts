import { describe, it, expect, beforeEach, vi } from 'vitest';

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
} from '@/lib/api/library';

describe('api/library', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'bk1' } });
    mockPatch.mockResolvedValue({ data: { id: 'bk1' } });
    mockDelete.mockResolvedValue({ data: undefined });
  });

  describe('fetchBooks', () => {
    it('calls GET /library/books', async () => {
      await fetchBooks();
      expect(mockGet).toHaveBeenCalledWith('/library/books', {
        params: { search: undefined, category: undefined, available: undefined },
      });
    });

    it('passes search and category params', async () => {
      await fetchBooks({ search: 'math', category: 'textbook' });
      expect(mockGet).toHaveBeenCalledWith('/library/books', {
        params: { search: 'math', category: 'textbook', available: undefined },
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
      await borrowBook({ book_id: 'bk1', borrower_type: 'student', borrower_id: 's1', due_date: '2026-05-15' });
      expect(mockPost).toHaveBeenCalledWith('/library/borrow', {
        bookId: 'bk1',
        borrowerId: 's1',
        borrowerType: 'student',
        dueDate: '2026-05-15',
      });
    });

    it('uses student_id as fallback for borrower_id', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b1' } });
      await borrowBook({ book_id: 'bk1', borrower_type: 'student', student_id: 's2', due_date: '2026-05-15' });
      expect(mockPost).toHaveBeenCalledWith('/library/borrow', expect.objectContaining({ borrowerId: 's2' }));
    });

    it('throws when no borrower id supplied', async () => {
      await expect(
        borrowBook({ book_id: 'bk1', borrower_type: 'student', due_date: '2026-05-15' })
      ).rejects.toThrow('Borrower ID required');
    });
  });

  describe('returnBook', () => {
    it('calls POST /library/return/:borrowingId', async () => {
      mockPost.mockResolvedValue({ data: { id: 'b1' } });
      await returnBook('b1');
      expect(mockPost).toHaveBeenCalledWith('/library/return/b1');
    });
  });

  describe('fetchBorrowings', () => {
    it('calls GET /library/borrowings', async () => {
      await fetchBorrowings();
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { borrowerId: undefined, status: undefined },
      });
    });

    it('passes status filter', async () => {
      await fetchBorrowings({ status: 'overdue' });
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', {
        params: { borrowerId: undefined, status: 'overdue' },
      });
    });
  });

  describe('fetchOverdueBooks', () => {
    it('calls GET /library/borrowings with status=overdue', async () => {
      await fetchOverdueBooks();
      expect(mockGet).toHaveBeenCalledWith('/library/borrowings', { params: { status: 'overdue' } });
    });
  });

  describe('getLibraryStats', () => {
    it('calls GET /library/stats', async () => {
      mockGet.mockResolvedValue({ data: { totalBooks: 100 } });
      await getLibraryStats();
      expect(mockGet).toHaveBeenCalledWith('/library/stats');
    });
  });

  describe('fetchLibraryStatistics', () => {
    it('calls GET /library/statistics', async () => {
      mockGet.mockResolvedValue({ data: { totalBooks: 200, availableBooks: 150, issuedBooks: 50, totalTransactions: 500, activeIssues: 50, overdueBooks: 5, uniqueBorrowers: 80, circulationRate: '75%' } });
      const result = await fetchLibraryStatistics();
      expect(mockGet).toHaveBeenCalledWith('/library/statistics');
      expect(result.totalBooks).toBe(200);
    });
  });

  describe('fetchOverdueBooksList', () => {
    it('calls GET /library/overdue', async () => {
      await fetchOverdueBooksList();
      expect(mockGet).toHaveBeenCalledWith('/library/overdue');
    });
  });

  describe('fetchLibraryBooksList', () => {
    it('calls GET /library/books without params when no search', async () => {
      await fetchLibraryBooksList();
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: undefined });
    });

    it('passes search param when provided', async () => {
      await fetchLibraryBooksList('biology');
      expect(mockGet).toHaveBeenCalledWith('/library/books', { params: { search: 'biology' } });
    });
  });
});
