import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { data: [] } }),
    post: vi.fn().mockResolvedValue({ data: { data: { id: 'book1' } } }),
    patch: vi.fn().mockResolvedValue({ data: { data: { id: 'book1' } } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import {
  useLibraryBooks,
  useLibraryBook,
  useCreateBook,
  useUpdateBook,
  useDeleteBook,
  useLibraryBorrowings,
  useBorrowBook,
  useReturnBook,
  useLibraryStats,
} from '@/hooks/useLibrary';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useLibraryBooks', () => {
  it('returns query object with isLoading and data', () => {
    const { result } = renderHook(() => useLibraryBooks(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('data');
  });

  it('accepts filters', () => {
    const { result } = renderHook(
      () => useLibraryBooks({ category: 'science', available: true, search: 'biology' }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useLibraryBook', () => {
  it('is enabled when id provided', () => {
    const { result } = renderHook(() => useLibraryBook('book1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when id is empty', () => {
    const { result } = renderHook(() => useLibraryBook(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateBook', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useCreateBook(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateBook', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateBook(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteBook', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteBook(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLibraryBorrowings', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLibraryBorrowings(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts filters', () => {
    const { result } = renderHook(
      () => useLibraryBorrowings({ borrowerId: 'b1', bookId: 'bk1', status: 'borrowed' }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useBorrowBook', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useBorrowBook(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useReturnBook', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useReturnBook(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useLibraryStats', () => {
  it('returns query object', () => {
    const { result } = renderHook(() => useLibraryStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
