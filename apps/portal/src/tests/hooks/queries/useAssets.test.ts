import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/assets', () => ({
  fetchAssetCategories: vi.fn().mockResolvedValue([]),
  createAssetCategory: vi.fn().mockResolvedValue({}),
  fetchAssets: vi.fn().mockResolvedValue([]),
  fetchAssetById: vi.fn().mockResolvedValue({}),
  createAsset: vi.fn().mockResolvedValue({}),
  updateAsset: vi.fn().mockResolvedValue({}),
  deleteAsset: vi.fn().mockResolvedValue(undefined),
  assignAsset: vi.fn().mockResolvedValue({}),
  unassignAsset: vi.fn().mockResolvedValue({}),
  getAssetStats: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useAssetCategories,
  useAssets,
  useAsset,
  useAssetStats,
  useCreateAssetCategory,
  useCreateAsset,
  useUpdateAsset,
  useDeleteAsset,
  useAssignAsset,
  useUnassignAsset,
} from '@/hooks/queries/useAssets';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAssets hooks', () => {
  it('useAssetCategories returns result', () => {
    const { result } = renderHook(() => useAssetCategories(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAssets returns result', () => {
    const { result } = renderHook(() => useAssets(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAsset returns result', () => {
    const { result } = renderHook(() => useAsset('a1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAssetStats returns result', () => {
    const { result } = renderHook(() => useAssetStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAssetCategory returns mutation', () => {
    const { result } = renderHook(() => useCreateAssetCategory(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateAsset returns mutation', () => {
    const { result } = renderHook(() => useCreateAsset(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAsset returns mutation', () => {
    const { result } = renderHook(() => useUpdateAsset(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteAsset returns mutation', () => {
    const { result } = renderHook(() => useDeleteAsset(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useAssignAsset returns mutation', () => {
    const { result } = renderHook(() => useAssignAsset(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUnassignAsset returns mutation', () => {
    const { result } = renderHook(() => useUnassignAsset(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
