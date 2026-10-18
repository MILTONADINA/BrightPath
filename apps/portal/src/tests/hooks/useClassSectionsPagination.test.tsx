import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 'tenant-1' } }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn() }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useClassSections } from '@/hooks/useAcademicData';

function classRow(index: number) {
  return {
    id: `class-${index}`,
    name: index === 101 ? 'PAGE TWO TAGGED CLASS' : `Class ${index}`,
    is_active: true,
  };
}

describe('bulk class picker pagination', () => {
  let queryClient: QueryClient;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    mockGet.mockReset();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  it('loads 101 active classes and includes tagged content beyond page one', async () => {
    mockGet.mockImplementation((_url: string, config?: { params?: { page?: number } }) => {
      const page = config?.params?.page ?? 1;
      return Promise.resolve(page === 1
        ? {
            data: Array.from({ length: 100 }, (_, index) => classRow(index + 1)),
            meta: { total: 101, page: 1, limit: 100, hasMore: true },
          }
        : {
            data: [classRow(101)],
            meta: { total: 101, page: 2, limit: 100, hasMore: false },
          });
    });

    const { result } = renderHook(() => useClassSections(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toHaveLength(101);
    expect(result.current.data?.[100]).toMatchObject({
      id: 'class-101',
      name: 'PAGE TWO TAGGED CLASS',
    });
    expect(mockGet).toHaveBeenNthCalledWith(1, '/classes', {
      params: { page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/classes', {
      params: { page: 2, limit: 100 },
    });
  });

  it('preserves a complete single-page class list', async () => {
    mockGet.mockResolvedValue({
      data: [classRow(1), classRow(2)],
      meta: { total: 2, page: 1, limit: 100, hasMore: false },
    });

    const { result } = renderHook(() => useClassSections(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.map((row) => row.id)).toEqual(['class-1', 'class-2']);
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('preserves a verified empty class list', async () => {
    mockGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 100, hasMore: false },
    });

    const { result } = renderHook(() => useClassSections(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('rejects a server that ignores page two instead of looping on page one', async () => {
    mockGet.mockResolvedValue({
      data: [classRow(1)],
      meta: { total: 3, page: 1, limit: 1, hasMore: true },
    });

    const { result } = renderHook(() => useClassSections(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.error).toEqual(expect.objectContaining({
      message: 'Paginated response returned page 1 while page 2 was requested',
    }));
    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
