import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn().mockResolvedValue({ data: [] });

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: vi.fn().mockResolvedValue({ data: { id: 'cls-1', name: 'Grade 1A', created_at: '', updated_at: '' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'cls-1', name: 'Grade 1A Updated', created_at: '', updated_at: '' } }),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useClasses } from '@/hooks/useClasses';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useClasses', () => {
  beforeEach(() => {
    mockGet.mockReset().mockResolvedValue({ data: [] });
  });

  it('returns all expected properties', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('classes');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('useClass');
    expect(result.current).toHaveProperty('createClass');
    expect(result.current).toHaveProperty('updateClass');
    expect(result.current).toHaveProperty('deleteClass');
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isUpdating');
    expect(result.current).toHaveProperty('isDeleting');
  });

  it('classes defaults to empty array', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(Array.isArray(result.current.classes)).toBe(true);
  });

  it('unwraps the paginated { data, meta } envelope into the classes array', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: [
          { id: 'cls-1', name: 'Grade 1A', created_at: '', updated_at: '' },
          { id: 'cls-2', name: 'Grade 1B', created_at: '', updated_at: '' },
        ],
        meta: { total: 2, page: 1, limit: 25, hasMore: false },
      },
    });
    const { result } = renderHook(() => useClasses(), { wrapper });
    await waitFor(() => expect(result.current.classes).toHaveLength(2));
    expect(result.current.classes[0].name).toBe('Grade 1A');
    expect(result.current.classes[1].id).toBe('cls-2');
  });

  it('exhausts every page for shared class selectors', async () => {
    mockGet.mockImplementation(
      async (_url: string, config?: { params?: { page?: number } }) => {
        const page = config?.params?.page ?? 1;
        return page === 1
          ? {
              data: [{ id: 'cls-1', name: 'Grade 1A', created_at: '', updated_at: '' }],
              meta: { total: 2, page: 1, limit: 1, hasMore: true },
            }
          : {
              data: [{ id: 'cls-2', name: 'Grade 1B', created_at: '', updated_at: '' }],
              meta: { total: 2, page: 2, limit: 1, hasMore: false },
            };
      }
    );

    const { result } = renderHook(() => useClasses(), { wrapper });

    await waitFor(() => expect(result.current.classes).toHaveLength(2));
    expect(result.current.classes.map((item) => item.id)).toEqual(['cls-1', 'cls-2']);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/classes', {
      params: { page: 1, limit: 100 },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/classes', {
      params: { page: 2, limit: 100 },
    });
  });

  it('reports an error instead of silently truncating an oversized class selector', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        data: Array.from({ length: 10_001 }, (_, index) => ({
          id: `class-${index}`,
          name: `Class ${index}`,
          created_at: '',
          updated_at: '',
        })),
        meta: { total: 10_001, page: 1, limit: 100, hasMore: false },
      },
    });

    const { result } = renderHook(() => useClasses(), { wrapper });

    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.error).toEqual(
      expect.objectContaining({
        name: 'RowMaterializationLimitError',
        resource: 'Class selector',
        limit: 10_000,
      }),
    );
    expect(result.current.classes).toEqual([]);
  });

  it('createClass is a function', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(typeof result.current.createClass).toBe('function');
  });

  it('updateClass is a function', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(typeof result.current.updateClass).toBe('function');
  });

  it('deleteClass is a function', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(typeof result.current.deleteClass).toBe('function');
  });

  it('isLoading is boolean', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('isCreating starts as false', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(result.current.isCreating).toBe(false);
  });

  it('isUpdating starts as false', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(result.current.isUpdating).toBe(false);
  });

  it('isDeleting starts as false', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(result.current.isDeleting).toBe(false);
  });

  it('useClass is a function (inner hook factory)', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(typeof result.current.useClass).toBe('function');
  });
});
