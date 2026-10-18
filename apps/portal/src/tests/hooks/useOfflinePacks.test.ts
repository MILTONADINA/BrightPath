import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/offline', () => ({
  OFFLINE_PACK_DOWNLOAD_AVAILABLE: false,
  fetchOfflinePacks: vi.fn().mockResolvedValue([
    {
      id: 'pack1',
      title: 'Math Grade 7',
      tenant_id: 't1',
      status: 'active',
      download_count: 5,
      version: 1,
      created_at: '2026-01-01',
    },
  ]),
  createOfflinePack: vi.fn().mockResolvedValue({ id: 'pack2' }),
  recordPackDownload: vi.fn().mockResolvedValue({ id: 'dl1' }),
}));

vi.mock('@/lib/api/offlinePacks', () => ({
  fetchOfflinePacks: vi.fn().mockResolvedValue([]),
  fetchCoursesForPacks: vi
    .fn()
    .mockResolvedValue([{ id: 'c1', name: 'Mathematics' }]),
  fetchDepartmentsForPacks: vi
    .fn()
    .mockResolvedValue([{ id: 'd1', name: 'Sciences' }]),
  createOfflinePack: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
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
  useOfflinePacks,
  useOfflinePacksForPage,
  useCoursesForPacks,
  useDepartmentsForPacks,
  useCreatePackForPage,
} from '@/hooks/useOfflinePacks';
import { createOfflinePack as createPackForPage } from '@/lib/api/offlinePacks';
import { fetchOfflinePacks } from '@/lib/api/offline';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useOfflinePacks', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useOfflinePacks(), { wrapper });
    expect(result.current).toHaveProperty('packs');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('refetch');
    expect(result.current).toHaveProperty('createPack');
    expect(result.current).toHaveProperty('downloadPack');
    expect(result.current).toHaveProperty('isCreating');
    expect(result.current).toHaveProperty('isDownloading');
  });

  it('packs defaults to empty array', () => {
    const { result } = renderHook(() => useOfflinePacks(), { wrapper });
    expect(Array.isArray(result.current.packs)).toBe(true);
  });

  it('isCreating is false initially', () => {
    const { result } = renderHook(() => useOfflinePacks(), { wrapper });
    expect(result.current.isCreating).toBe(false);
  });

  it('isDownloading is false initially', () => {
    const { result } = renderHook(() => useOfflinePacks(), { wrapper });
    expect(result.current.isDownloading).toBe(false);
  });

  it('accepts optional classId param', () => {
    const { result } = renderHook(() => useOfflinePacks('class1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  // R25-SWEEP regression: fetchOfflinePacks(classId?) derives tenant from the JWT.
  // The previous call passed (tenant_id, classId), so the tenant UUID became the
  // classId filter (→ wrong/0 packs) and the real classId was dropped.
  it('calls fetchOfflinePacks with classId only (never tenant_id leading)', async () => {
    vi.mocked(fetchOfflinePacks).mockClear();
    renderHook(() => useOfflinePacks('class1'), { wrapper });
    await waitFor(() => expect(fetchOfflinePacks).toHaveBeenCalled());
    expect(fetchOfflinePacks).toHaveBeenCalledWith('class1');
    expect(fetchOfflinePacks).not.toHaveBeenCalledWith('t1', 'class1');
  });
});

describe('useOfflinePacksForPage', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useOfflinePacksForPage(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCoursesForPacks', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useCoursesForPacks(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useDepartmentsForPacks', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useDepartmentsForPacks(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreatePackForPage', () => {
  it('returns mutation result', () => {
    const { result } = renderHook(
      () => useCreatePackForPage(vi.fn(), vi.fn()),
      { wrapper },
    );
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('passes the PackFormData object as a single arg (not tenant_id)', async () => {
    vi.mocked(createPackForPage).mockClear();
    const closeDialog = vi.fn();
    const resetForm = vi.fn();
    const { result } = renderHook(
      () => useCreatePackForPage(closeDialog, resetForm),
      { wrapper },
    );

    const formData = {
      name: 'Math Grade 7',
      description: 'Offline maths pack',
      courseId: 'c1',
      departmentId: 'd1',
    };

    await act(async () => {
      result.current.mutate(formData);
    });

    await waitFor(() => expect(createPackForPage).toHaveBeenCalledTimes(1));
    // Regression guard: exactly one arg, and it is the form data — a previous
    // bug called createPackForPage(tenant_id, data), dropping the real payload.
    expect(vi.mocked(createPackForPage).mock.calls[0]).toHaveLength(1);
    expect(createPackForPage).toHaveBeenCalledWith(formData);
    await waitFor(() => expect(closeDialog).toHaveBeenCalled());
  });
});
