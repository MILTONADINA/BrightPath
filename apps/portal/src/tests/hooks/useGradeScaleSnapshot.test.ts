import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  createGradeScaleSnapshot: vi.fn().mockResolvedValue({ success: true }),
  fetchGradeScaleSnapshot: vi.fn().mockResolvedValue([
    { grade: 'A', min_score: 80, max_score: 100, gpa_points: 4.0, description: 'Excellent' },
    { grade: 'B', min_score: 65, max_score: 79, gpa_points: 3.0, description: 'Good' },
  ]),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useGradeScaleSnapshot } from '@/hooks/useGradeScaleSnapshot';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGradeScaleSnapshot', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('createSnapshot');
    expect(result.current).toHaveProperty('fetchSnapshot');
  });

  it('createSnapshot is a mutation object', () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    expect(result.current.createSnapshot).toHaveProperty('mutate');
    expect(result.current.createSnapshot).toHaveProperty('mutateAsync');
    expect(result.current.createSnapshot).toHaveProperty('isPending');
  });

  it('fetchSnapshot is a function', () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    expect(typeof result.current.fetchSnapshot).toBe('function');
  });

  it('fetchSnapshot returns a Promise', async () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    const ret = result.current.fetchSnapshot('term1');
    expect(ret).toBeInstanceOf(Promise);
  });

  it('fetchSnapshot resolves to an array', async () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    const data = await result.current.fetchSnapshot('term1');
    expect(Array.isArray(data)).toBe(true);
  });

  it('createSnapshot isPending starts false', () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    expect(result.current.createSnapshot.isPending).toBe(false);
  });

  it('createSnapshot isSuccess starts false', () => {
    const { result } = renderHook(() => useGradeScaleSnapshot(), { wrapper });
    expect(result.current.createSnapshot.isSuccess).toBe(false);
  });
});
