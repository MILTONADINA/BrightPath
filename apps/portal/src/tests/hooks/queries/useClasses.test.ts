import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/classes', () => ({
  fetchClasses: vi.fn().mockResolvedValue([]),
  fetchClassById: vi.fn().mockResolvedValue({}),
  fetchGradeLevels: vi.fn().mockResolvedValue([]),
  createClass: vi.fn().mockResolvedValue({}),
  updateClass: vi.fn().mockResolvedValue({}),
  deleteClass: vi.fn().mockResolvedValue(undefined),
  getClassStudentCount: vi.fn().mockResolvedValue(0),
  createGradeLevel: vi.fn().mockResolvedValue({}),
  updateGradeLevel: vi.fn().mockResolvedValue({}),
  deleteGradeLevel: vi.fn().mockResolvedValue(undefined),
  fetchClassSections: vi.fn().mockResolvedValue([]),
  fetchCoursesWithRelations: vi.fn().mockResolvedValue([]),
  deleteCourse: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useClasses,
  useClass,
  useGradeLevels,
  useClassStudentCount,
  useCreateClass,
  useUpdateClass,
  useDeleteClass,
} from '@/hooks/queries/useClasses';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useClasses hooks', () => {
  it('useClasses returns result', () => {
    const { result } = renderHook(() => useClasses(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useClass returns result', () => {
    const { result } = renderHook(() => useClass('c1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useGradeLevels returns result', () => {
    const { result } = renderHook(() => useGradeLevels(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useClassStudentCount returns result', () => {
    const { result } = renderHook(() => useClassStudentCount('c1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useCreateClass returns mutation', () => {
    const { result } = renderHook(() => useCreateClass(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateClass returns mutation', () => {
    const { result } = renderHook(() => useUpdateClass(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteClass returns mutation', () => {
    const { result } = renderHook(() => useDeleteClass(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
