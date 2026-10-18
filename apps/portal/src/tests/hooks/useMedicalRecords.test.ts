import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/health', () => ({
  fetchMedicalRecords: vi.fn().mockResolvedValue([]),
  fetchMedicalRecordByStudent: vi.fn().mockResolvedValue({ id: 'mr1', student_id: 'stu1' }),
  createMedicalRecord: vi.fn().mockResolvedValue({ id: 'mr1' }),
  updateMedicalRecord: vi.fn().mockResolvedValue({ id: 'mr1' }),
  deleteMedicalRecord: vi.fn().mockResolvedValue(undefined),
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
  useMedicalRecords,
  useMedicalRecordByStudent,
  useCreateMedicalRecord,
  useUpdateMedicalRecord,
  useDeleteMedicalRecord,
} from '@/hooks/useMedicalRecords';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useMedicalRecords', () => {
  it('returns query object with data and isLoading', () => {
    const { result } = renderHook(() => useMedicalRecords(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useMedicalRecordByStudent', () => {
  it('is enabled when studentId provided', () => {
    const { result } = renderHook(() => useMedicalRecordByStudent('stu1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when studentId is empty', () => {
    const { result } = renderHook(() => useMedicalRecordByStudent(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useCreateMedicalRecord', () => {
  it('returns mutation with mutate and isPending', () => {
    const { result } = renderHook(() => useCreateMedicalRecord(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateMedicalRecord', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateMedicalRecord(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteMedicalRecord', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteMedicalRecord(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
