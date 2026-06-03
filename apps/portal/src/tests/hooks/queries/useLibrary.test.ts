/**
 * Tests for useLibrary hooks (hooks/queries/useLibrary.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/library', () => ({
  fetchBooks: vi.fn().mockResolvedValue([{ id: 'b1', title: 'Book One' }]),
  fetchBookById: vi.fn().mockResolvedValue({ id: 'b1', title: 'Book One' }),
  fetchCategories: vi.fn().mockResolvedValue([{ id: 'cat1', name: 'Fiction' }]),
  fetchBorrowings: vi.fn().mockResolvedValue([{ id: 'bor1' }]),
  fetchOverdueBooks: vi.fn().mockResolvedValue([{ id: 'b2', title: 'Overdue Book' }]),
  getLibraryStats: vi.fn().mockResolvedValue({ total: 100, available: 80 }),
  addBook: vi.fn().mockResolvedValue({ id: 'b1', title: 'Book One' }),
  updateBook: vi.fn().mockResolvedValue({ id: 'b1', title: 'Updated Book' }),
  borrowBook: vi.fn().mockResolvedValue({ id: 'bor1' }),
  returnBook: vi.fn().mockResolvedValue({ id: 'bor1', status: 'returned' }),
  renewBorrowing: vi.fn().mockResolvedValue({ id: 'bor1', renewed: true }),
  searchBooks: vi.fn().mockResolvedValue([{ id: 'b1', title: 'Book One' }]),
  getBorrowingHistory: vi.fn().mockResolvedValue([{ id: 'bor1' }]),
  getOverdueBooks: vi.fn().mockResolvedValue([{ id: 'b2' }]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useLibraryBooks,
  useLibraryBook,
  useLibraryCategories,
  useLibraryBorrowings,
  useOverdueBooks,
  useLibraryStats,
  useAddBook,
  useUpdateBook,
  useBorrowBook,
  useReturnBook,
  useRenewBook,
} from '@/hooks/queries/useLibrary';

import * as libraryApi from '@/lib/api/library';

describe('useLibrary hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useLibraryBooks', () => {
    it('fetches all library books', async () => {
      const { result } = renderHook(() => useLibraryBooks(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'b1', title: 'Book One' }]);
      expect(libraryApi.fetchBooks).toHaveBeenCalledWith(undefined);
    });

    it('fetches books with filters', async () => {
      const { result } = renderHook(() => useLibraryBooks({ category: 'Fiction' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(libraryApi.fetchBooks).toHaveBeenCalledWith({ category: 'Fiction' });
    });
  });

  describe('useLibraryBook', () => {
    it('fetches a book by id', async () => {
      const { result } = renderHook(() => useLibraryBook('b1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ id: 'b1', title: 'Book One' });
    });

    it('is disabled when id is empty', () => {
      const { result } = renderHook(() => useLibraryBook(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useLibraryCategories', () => {
    it('fetches book categories', async () => {
      const { result } = renderHook(() => useLibraryCategories(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'cat1', name: 'Fiction' }]);
    });
  });

  describe('useLibraryBorrowings', () => {
    it('fetches borrowings', async () => {
      const { result } = renderHook(() => useLibraryBorrowings(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(libraryApi.fetchBorrowings).toHaveBeenCalledWith(undefined);
    });
  });

  describe('useOverdueBooks', () => {
    it('fetches overdue books', async () => {
      const { result } = renderHook(() => useOverdueBooks(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(libraryApi.fetchOverdueBooks).toHaveBeenCalled();
    });
  });

  describe('useLibraryStats', () => {
    it('fetches library statistics', async () => {
      const { result } = renderHook(() => useLibraryStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 100, available: 80 });
    });
  });

  describe('useAddBook', () => {
    it('adds a book', async () => {
      const { result } = renderHook(() => useAddBook(), { wrapper });
      await act(async () => {
        result.current.mutate({ title: 'Book One' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.addBook).toHaveBeenCalled();
    });
  });

  describe('useUpdateBook', () => {
    it('updates a book', async () => {
      const { result } = renderHook(() => useUpdateBook(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'b1', data: { title: 'Updated Book' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.updateBook).toHaveBeenCalledWith('b1', { title: 'Updated Book' });
    });
  });

  describe('useBorrowBook', () => {
    it('borrows a book', async () => {
      const { result } = renderHook(() => useBorrowBook(), { wrapper });
      await act(async () => {
        result.current.mutate({ book_id: 'b1', student_id: 's1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.borrowBook).toHaveBeenCalled();
    });
  });

  describe('useReturnBook', () => {
    it('returns a book', async () => {
      const { result } = renderHook(() => useReturnBook(), { wrapper });
      await act(async () => {
        result.current.mutate('bor1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.returnBook).toHaveBeenCalledWith('bor1');
    });
  });

  describe('useRenewBook', () => {
    it('renews a borrowing', async () => {
      const { result } = renderHook(() => useRenewBook(), { wrapper });
      await act(async () => {
        result.current.mutate('bor1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.renewBorrowing).toHaveBeenCalledWith('bor1');
    });
  });
});
