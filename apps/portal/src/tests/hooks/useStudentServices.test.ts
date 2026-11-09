import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/students', () => ({
  fetchStudentCertificates: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } }),
  fetchStudentAchievements: vi.fn().mockResolvedValue({ data: [], meta: { total: 0, limit: 100, hasMore: false, nextCursor: null } }),
  fetchCounselingSessions: vi.fn().mockResolvedValue([]),
  createCounselingSession: vi.fn().mockResolvedValue({ id: 'cs1' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

import {
  useStudentCertificates,
  useStudentAchievements,
  useCounselingSessions,
  useCreateCounselingSession,
} from '@/hooks/useStudentServices';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentCertificates', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentCertificates('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works without studentId', () => {
    const { result } = renderHook(() => useStudentCertificates(), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStudentAchievements', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentAchievements('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('works without studentId', () => {
    const { result } = renderHook(() => useStudentAchievements(), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCounselingSessions', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useCounselingSessions('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts counselorId filter', () => {
    const { result } = renderHook(() => useCounselingSessions('s1', 'c1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });

  it('works without parameters', () => {
    const { result } = renderHook(() => useCounselingSessions(), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useCreateCounselingSession', () => {
  it('returns mutation object with mutate and isPending', () => {
    const { result } = renderHook(() => useCreateCounselingSession(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });

  it('isPending starts as false', () => {
    const { result } = renderHook(() => useCreateCounselingSession(), { wrapper });
    expect(result.current.isPending).toBe(false);
  });
});
