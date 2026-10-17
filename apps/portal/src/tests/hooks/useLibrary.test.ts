import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock the REAL post-interceptor shape — backendApi already unwraps the
// {success,data} envelope, so a GET/POST/PATCH resolves to the bare payload
// (`{ data: <entity> }`), not the pre-interceptor `{ data: { data: <entity> } }`.
// The old double-wrapped mock masked the mutation/detail hooks' `data.data`
// double-unwrap (e.g. useReturnBook reading `data.data?.fineAmount` →
// undefined → onSuccess crash on `data.fineAmount > 0`).
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 100, hasMore: false } }),
    post: vi.fn().mockResolvedValue({ data: { id: 'book1' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'book1' } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

import { backendApi } from '@/lib/backend-api';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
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

  // Proves the onSuccess path does NOT crash on the real (post-interceptor)
  // shape. The backend POST /library/return/:id resolves to `{ data: <row> }`,
  // so the hook returns the bare row and onSuccess reads `data.fineAmount`
  // directly. Under the old `data.data` double-unwrap the mutation returned
  // undefined and `data.fineAmount > 0` threw a TypeError.
  it('succeeds (no onSuccess crash) when backend returns a fine amount', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'borrow1', fineAmount: '250.00' },
    });
    const { result } = renderHook(() => useReturnBook(), { wrapper });
    await result.current.mutateAsync('borrow1');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
    expect(result.current.data).toEqual({ id: 'borrow1', fineAmount: '250.00' });
  });

  it('succeeds when backend returns no fine (fineAmount falsy)', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'borrow2', fineAmount: '0.00' },
    });
    const { result } = renderHook(() => useReturnBook(), { wrapper });
    await result.current.mutateAsync('borrow2');
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.isError).toBe(false);
  });

  it('fails closed when the backend returns a numeric fine', async () => {
    (backendApi.post as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: { id: 'borrow3', fineAmount: 50 },
    });
    const { result } = renderHook(() => useReturnBook(), { wrapper });
    await expect(result.current.mutateAsync('borrow3')).rejects.toThrow(
      /Invalid library return fine amount/,
    );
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
