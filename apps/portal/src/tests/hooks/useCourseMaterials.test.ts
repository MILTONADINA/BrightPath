import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/lms', () => ({
  fetchCourseMaterialsWithDetails: vi.fn().mockResolvedValue([]),
  uploadCourseMaterialFile: vi.fn().mockResolvedValue('path/to/file'),
  createCourseMaterialRecord: vi.fn().mockResolvedValue({ id: 'mat-1' }),
  removeCourseMaterialFile: vi.fn().mockResolvedValue(undefined),
  updateCourseMaterialPublishStatus: vi.fn().mockResolvedValue({ id: 'mat-1', is_published: true }),
  deleteCourseMaterialWithStorage: vi.fn().mockResolvedValue(undefined),
  downloadCourseMaterial: vi.fn().mockResolvedValue('https://example.com/file'),
}));

vi.mock('@/lib/input-sanitization', () => ({
  validateFile: vi.fn().mockReturnValue({ valid: true }),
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
  useCourseMaterials,
  useUploadCourseMaterial,
  usePublishCourseMaterial,
  useDeleteCourseMaterial,
  useDownloadCourseMaterial,
} from '@/hooks/useCourseMaterials';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useCourseMaterials', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useCourseMaterials(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useCourseMaterials(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });
});

describe('useUploadCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useUploadCourseMaterial(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('usePublishCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => usePublishCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => usePublishCourseMaterial(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});

describe('useDeleteCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useDeleteCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});

describe('useDownloadCourseMaterial', () => {
  it('returns mutation with mutate function', () => {
    const { result } = renderHook(() => useDownloadCourseMaterial(), { wrapper });
    expect(typeof result.current.mutate).toBe('function');
  });
});
