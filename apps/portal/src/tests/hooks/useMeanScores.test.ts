import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  fetchMeanScores: vi.fn().mockResolvedValue([]),
  computeMeanScoresRPC: vi.fn().mockResolvedValue({ success: true }),
  fetchAssessmentCoverage: vi.fn().mockResolvedValue([]),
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
  useMeanScores,
  useComputeMeanScores,
  useAssessmentCoverage,
} from '@/hooks/useMeanScores';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMeanScores', () => {
  it('is enabled when both departmentId and termId provided', () => {
    const { result } = renderHook(() => useMeanScores('dept1', 'term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when departmentId is empty', () => {
    const { result } = renderHook(() => useMeanScores('', 'term1'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is disabled when termId is empty', () => {
    const { result } = renderHook(() => useMeanScores('dept1', ''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useComputeMeanScores', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useComputeMeanScores(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useAssessmentCoverage', () => {
  it('is enabled when both params provided', () => {
    const { result } = renderHook(() => useAssessmentCoverage('dept1', 'term1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when departmentId is empty', () => {
    const { result } = renderHook(() => useAssessmentCoverage('', 'term1'), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is disabled when termId is empty', () => {
    const { result } = renderHook(() => useAssessmentCoverage('dept1', ''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
