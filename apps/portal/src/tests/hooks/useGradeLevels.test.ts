import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: [
        {
          id: 'gl1',
          name: 'Grade 1',
          code: 'G1',
          level: 1,
          education_level: 'primary',
          tenant_id: 't1',
          created_at: '2024-01-01',
          updated_at: '2024-01-01',
        },
      ],
    }),
    post: vi.fn().mockResolvedValue({
      data: { id: 'gl2', name: 'Grade 2', code: 'G2', level: 2, education_level: 'primary', tenant_id: 't1' },
    }),
    patch: vi.fn().mockResolvedValue({
      data: { id: 'gl1', name: 'Grade 1 Updated' },
    }),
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

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useGradeLevels } from '@/hooks/useGradeLevels';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useGradeLevels', () => {
  it('returns expected shape', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('gradeLevels');
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('error');
    expect(result.current).toHaveProperty('createGradeLevel');
    expect(result.current).toHaveProperty('updateGradeLevel');
    expect(result.current).toHaveProperty('deleteGradeLevel');
  });

  it('gradeLevels is an array', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(Array.isArray(result.current.gradeLevels)).toBe(true);
  });

  it('isLoading is a boolean', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.isLoading).toBe('boolean');
  });

  it('createGradeLevel is a function', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.createGradeLevel).toBe('function');
  });

  it('updateGradeLevel is a function', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.updateGradeLevel).toBe('function');
  });

  it('deleteGradeLevel is a function', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.deleteGradeLevel).toBe('function');
  });

  it('isCreating is a boolean', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.isCreating).toBe('boolean');
  });

  it('isUpdating is a boolean', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.isUpdating).toBe('boolean');
  });

  it('isDeleting is a boolean', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.isDeleting).toBe('boolean');
  });

  it('useGradeLevel inner hook is accessible', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(typeof result.current.useGradeLevel).toBe('function');
  });
});

// Feature 30 AS-YG2: the server alone decides a create. The role-matrix
// preflight knows no named grant and would refuse the holder before the request.
describe('useGradeLevels create under a named grant', () => {
  it('sends the request without asking the role matrix', async () => {
    const { requirePermission } = await import('@/lib/authorization/checkPermissions');
    const { backendApi } = await import('@/lib/backend-api');
    vi.mocked(requirePermission).mockRejectedValue(new Error('Permission denied'));
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    const data = { name: 'Grade 2', code: 'G2', level: 2, education_level: 'primary' };
    result.current.createGradeLevel(data);
    await waitFor(() => expect(backendApi.post).toHaveBeenCalledWith('/academic/grade-levels', data));
    expect(requirePermission).not.toHaveBeenCalled();
  });
});
