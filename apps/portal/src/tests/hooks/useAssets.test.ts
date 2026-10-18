import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: { id: 'a1', asset_name: 'Projector', status: 'available', condition: 'good', tenant_id: 't1', created_at: '', updated_at: '' } }),
    patch: vi.fn().mockResolvedValue({ data: { id: 'a1' } }),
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

import {
  useAssetCategories,
  useCreateAssetCategory,
  useAssets,
  useAsset,
  useCreateAsset,
  useUpdateAsset,
  useDeleteAsset,
  useAssignAsset,
  useUnassignAsset,
  useTransferAssets,
  useAssetStats,
} from '@/hooks/useAssets';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAssetCategories', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAssetCategories(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateAssetCategory', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAssetCategory(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAssets', () => {
  it('returns query result without filters', () => {
    const { result } = renderHook(() => useAssets(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts filter options', () => {
    const { result } = renderHook(
      () => useAssets({ status: 'available', search: 'projector', page: 1, limit: 20 }),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useAsset', () => {
  it('returns query result for a given id', () => {
    const { result } = renderHook(() => useAsset('a1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('is disabled when id is empty', () => {
    const { result } = renderHook(() => useAsset(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateAsset', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAsset(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useUpdateAsset', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateAsset(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useDeleteAsset', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteAsset(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useAssignAsset', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useAssignAsset(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useUnassignAsset', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUnassignAsset(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useTransferAssets', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useTransferAssets(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useAssetStats', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useAssetStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});
