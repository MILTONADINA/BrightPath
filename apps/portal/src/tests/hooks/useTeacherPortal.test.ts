import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/teacher-portal', () => ({
  teacherPortalService: {
    getStaffId: vi.fn().mockResolvedValue('staff1'),
    getTeacherClasses: vi.fn().mockResolvedValue([]),
    getClassRoster: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

import {
  useTeacherStaffId,
  useTeacherClasses,
  useClassRoster,
} from '@/hooks/useTeacherPortal';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useTeacherStaffId', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useTeacherStaffId(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useTeacherClasses', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useTeacherClasses(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useClassRoster', () => {
  it('returns query result when classId provided', () => {
    const { result } = renderHook(() => useClassRoster('class1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when classId is undefined', () => {
    const { result } = renderHook(() => useClassRoster(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
