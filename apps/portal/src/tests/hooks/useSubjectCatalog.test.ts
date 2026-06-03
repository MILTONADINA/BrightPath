import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/subjects', () => ({
  fetchSubjects: vi.fn().mockResolvedValue([]),
  createSubject: vi.fn().mockResolvedValue({ id: 'sub1' }),
  updateSubject: vi.fn().mockResolvedValue({ id: 'sub1' }),
  deleteSubject: vi.fn().mockResolvedValue(undefined),
  fetchOptionGroups: vi.fn().mockResolvedValue([]),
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
  useSubjects,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
  useOptionGroups,
  useCreateOptionGroup,
  useUpdateOptionGroup,
  useDeleteOptionGroup,
} from '@/hooks/useSubjectCatalog';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSubjects', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useSubjects(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateSubject', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useCreateSubject(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateSubject', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useUpdateSubject(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteSubject', () => {
  it('returns mutation object', () => {
    const { result } = renderHook(() => useDeleteSubject(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useOptionGroups', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useOptionGroups(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useCreateOptionGroup', () => {
  it('returns mutation object (no-op)', () => {
    const { result } = renderHook(() => useCreateOptionGroup(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useUpdateOptionGroup', () => {
  it('returns mutation object (no-op)', () => {
    const { result } = renderHook(() => useUpdateOptionGroup(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});

describe('useDeleteOptionGroup', () => {
  it('returns mutation object (no-op)', () => {
    const { result } = renderHook(() => useDeleteOptionGroup(), { wrapper });
    expect(result.current).toHaveProperty('mutate');
    expect(result.current).toHaveProperty('isPending');
  });
});
