import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/exams', () => ({
  fetchTermsForExamReports: vi.fn().mockResolvedValue([]),
  fetchAssessmentsForManager: vi.fn().mockResolvedValue([]),
  createAssessment: vi.fn().mockResolvedValue({ id: 'ass1' }),
  updateAssessment: vi.fn().mockResolvedValue({ id: 'ass1' }),
  deleteAssessment: vi.fn().mockResolvedValue({}),
  bulkPublishAssessments: vi.fn().mockResolvedValue({ published: [] }),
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

import {
  useTermsForManager,
  useAssessmentsForManager,
  useCreateAssessment,
  useUpdateAssessment,
  useDeleteAssessment,
  useBulkPublishAssessments,
} from '@/hooks/useAssessmentsManager';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

const noop = () => {};

describe('useTermsForManager', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useTermsForManager(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useAssessmentsForManager', () => {
  it('returns query result without filters', () => {
    const { result } = renderHook(() => useAssessmentsForManager(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
  });

  it('accepts term and type filters', () => {
    const { result } = renderHook(
      () => useAssessmentsForManager('term1', 'exam'),
      { wrapper }
    );
    expect(result.current).toBeDefined();
  });
});

describe('useCreateAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateAssessment(noop, noop), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(
      () => useUpdateAssessment(noop, noop, noop),
      { wrapper }
    );
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteAssessment', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteAssessment(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useBulkPublishAssessments', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useBulkPublishAssessments(noop), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
