/**
 * Tests for useLibraryTransport hooks (hooks/queries/useLibraryTransport.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/library', () => ({
  addBook: vi.fn().mockResolvedValue({ id: 'b1', title: 'Book One' }),
  searchBooks: vi.fn().mockResolvedValue([{ id: 'b1', title: 'Book One' }]),
  borrowBook: vi.fn().mockResolvedValue({ id: 'bor1' }),
  returnBook: vi.fn().mockResolvedValue({ id: 'bor1', status: 'returned' }),
  getBorrowingHistory: vi.fn().mockResolvedValue([{ id: 'bor1' }]),
  getOverdueBooks: vi.fn().mockResolvedValue([{ id: 'b2', title: 'Overdue' }]),
}));

vi.mock('@/lib/api/transport_timetable', () => ({
  fetchTransportRoutes: vi.fn().mockResolvedValue([{ id: 'r1', name: 'Route A' }]),
  addRouteStops: vi.fn().mockResolvedValue([{ id: 'stop1' }]),
  assignStudentToRoute: vi.fn().mockResolvedValue({ id: 'assign1' }),
  fetchRouteAssignments: vi.fn().mockResolvedValue([{ id: 'assign1' }]),
  fetchClassTimetable: vi.fn().mockResolvedValue([{ id: 'tt1' }]),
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
  useSearchBooks,
  useBorrowingHistory,
  useOverdueBooks,
  useTransportRoutes,
  useRouteAssignments,
  useClassTimetable,
  useAddBook,
  useBorrowBook,
  useReturnBook,
  useAddRouteStops,
  useAssignToRoute,
} from '@/hooks/queries/useLibraryTransport';

import * as libraryApi from '@/lib/api/library';
import * as transportApi from '@/lib/api/transport_timetable';

describe('useLibraryTransport hooks', () => {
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

  describe('useSearchBooks', () => {
    it('searches books', async () => {
      const { result } = renderHook(() => useSearchBooks({ search: 'fiction', available: true }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'b1', title: 'Book One' }]);
      expect(libraryApi.searchBooks).toHaveBeenCalledWith({ search: 'fiction', available: true });
    });
  });

  describe('useBorrowingHistory', () => {
    it('fetches borrowing history', async () => {
      const { result } = renderHook(() => useBorrowingHistory({ borrowerId: 's1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(libraryApi.getBorrowingHistory).toHaveBeenCalled();
    });

    it('rejects the unfilterable "lost" status instead of forwarding it', async () => {
      vi.mocked(libraryApi.getBorrowingHistory).mockClear();
      const { result } = renderHook(
        () => useBorrowingHistory({ borrowerId: 's1', status: 'lost' }),
        { wrapper },
      );
      await waitFor(() => expect(result.current.isError).toBe(true));
      expect((result.current.error as Error).message).toBe('Unsupported borrowing status: lost');
      expect(libraryApi.getBorrowingHistory).not.toHaveBeenCalled();
    });
  });

  describe('useOverdueBooks', () => {
    it('fetches overdue books', async () => {
      const { result } = renderHook(() => useOverdueBooks(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(libraryApi.getOverdueBooks).toHaveBeenCalled();
    });
  });

  describe('useTransportRoutes', () => {
    it('fetches transport routes', async () => {
      const { result } = renderHook(() => useTransportRoutes('org1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'r1', name: 'Route A' }]);
      expect(transportApi.fetchTransportRoutes).toHaveBeenCalledWith('org1');
    });
  });

  describe('useRouteAssignments', () => {
    it('fetches route assignments', async () => {
      const { result } = renderHook(() => useRouteAssignments('r1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(transportApi.fetchRouteAssignments).toHaveBeenCalledWith('r1');
    });

    it('is disabled when routeId is empty', () => {
      const { result } = renderHook(() => useRouteAssignments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useClassTimetable', () => {
    it('fetches class timetable', async () => {
      const { result } = renderHook(() => useClassTimetable('c1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(transportApi.fetchClassTimetable).toHaveBeenCalledWith('c1');
    });

    it('is disabled when classId is empty', () => {
      const { result } = renderHook(() => useClassTimetable(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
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

  describe('useBorrowBook', () => {
    it('borrows a book', async () => {
      const { result } = renderHook(() => useBorrowBook(), { wrapper });
      await act(async () => {
        result.current.mutate({
          bookId: 'b1',
          borrowerType: 'student',
          borrowerId: 's1',
          dueDate: '2026-06-01',
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.borrowBook).toHaveBeenCalled();
    });
  });

  describe('useReturnBook', () => {
    it('returns a book', async () => {
      const { result } = renderHook(() => useReturnBook(), { wrapper });
      await act(async () => {
        result.current.mutate({ borrowingId: 'bor1', condition: 'good' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(libraryApi.returnBook).toHaveBeenCalled();
    });
  });

  describe('useAddRouteStops', () => {
    it('adds stops to a route', async () => {
      const { result } = renderHook(() => useAddRouteStops(), { wrapper });
      await act(async () => {
        result.current.mutate({
          routeId: 'r1',
          stops: [{ name: 'Stop A', pickup_time: '07:30' }],
        });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.addRouteStops).toHaveBeenCalled();
    });
  });

  describe('useAssignToRoute', () => {
    it('assigns a student to a route', async () => {
      const { result } = renderHook(() => useAssignToRoute(), { wrapper });
      await act(async () => {
        result.current.mutate({ student_id: 's1', route_id: 'r1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(transportApi.assignStudentToRoute).toHaveBeenCalled();
    });
  });
});
