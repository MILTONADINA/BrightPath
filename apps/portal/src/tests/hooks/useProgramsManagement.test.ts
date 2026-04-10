import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('@/lib/api/admin', () => ({
  fetchProgramsWithDetails: vi.fn().mockResolvedValue([]),
  fetchProgramEnrollmentCounts: vi.fn().mockResolvedValue({}),
  saveProgramWithDetails: vi.fn().mockResolvedValue({ id: 'prog-1' }),
  deleteProgram: vi.fn().mockResolvedValue(undefined),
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

import {
  useProgramsWithDetails,
  useProgramEnrollmentCounts,
  useSaveProgram,
  useDeleteProgram,
} from '@/hooks/useProgramsManagement';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useProgramsWithDetails', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useProgramsWithDetails(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when tenant_id is available', () => {
    const { result } = renderHook(() => useProgramsWithDetails(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useProgramEnrollmentCounts', () => {
  it('returns a query result object', () => {
    const { result } = renderHook(() => useProgramEnrollmentCounts(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is enabled when tenant_id is available', () => {
    const { result } = renderHook(() => useProgramEnrollmentCounts(), { wrapper });
    expect(result.current.fetchStatus).not.toBe('idle');
  });
});

describe('useSaveProgram', () => {
  it('returns a mutation object (create mode)', () => {
    const { result } = renderHook(() => useSaveProgram(false), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });

  it('returns a mutation object (edit mode)', () => {
    const { result } = renderHook(() => useSaveProgram(true), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('defaults to create mode when no arg provided', () => {
    const { result } = renderHook(() => useSaveProgram(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
  });
});

describe('useDeleteProgram', () => {
  it('returns a mutation object', () => {
    const { result } = renderHook(() => useDeleteProgram(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('mutateAsync');
    expect(result.current).toHaveProperty('isPending');
  });
});
