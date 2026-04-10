/**
 * Tests for useStudents hooks (hooks/queries/useStudents.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/students', () => ({
  fetchStudents: vi.fn().mockResolvedValue({ students: [{ id: 's1', first_name: 'Alice' }], total: 1 }),
  getStudentStats: vi.fn().mockResolvedValue({ total: 100, active: 95 }),
}));

vi.mock('@/lib/api', () => ({
  api: {
    students: {
      get: vi.fn().mockResolvedValue({ data: { id: 's1', first_name: 'Alice' }, error: null }),
      create: vi.fn().mockResolvedValue({ data: { id: 's1', first_name: 'Alice' }, error: null }),
      update: vi.fn().mockResolvedValue({ data: { id: 's1', first_name: 'Alice Updated' }, error: null }),
      delete: vi.fn().mockResolvedValue({ error: null }),
    },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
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

import {
  useStudents,
  useStudent,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
  useSchoolStudentStats,
} from '@/hooks/queries/useStudents';

import * as studentsApi from '@/lib/api/students';
import * as apiModule from '@/lib/api';

describe('useStudents hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useStudents', () => {
    it('fetches students list', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ data: [{ id: 's1', first_name: 'Alice' }], meta: { total: 1 } });
      expect(studentsApi.fetchStudents).toHaveBeenCalledWith({});
    });

    it('fetches students with params', async () => {
      const { result } = renderHook(() => useStudents({ grade_level_id: 'gl1' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(studentsApi.fetchStudents).toHaveBeenCalledWith({ grade_level_id: 'gl1' });
    });
  });

  describe('useStudent', () => {
    it('fetches a single student by id', async () => {
      const { result } = renderHook(() => useStudent('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ id: 's1', first_name: 'Alice' });
      expect(apiModule.api.students.get).toHaveBeenCalledWith('s1');
    });

    it('is disabled when id is empty', () => {
      const { result } = renderHook(() => useStudent(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCreateStudent', () => {
    it('creates a student', async () => {
      const { result } = renderHook(() => useCreateStudent(), { wrapper });
      await act(async () => {
        result.current.mutate({ first_name: 'Alice' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(apiModule.api.students.create).toHaveBeenCalled();
    });
  });

  describe('useUpdateStudent', () => {
    it('updates a student', async () => {
      const { result } = renderHook(() => useUpdateStudent(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 's1', data: { first_name: 'Alice Updated' } as Parameters<typeof result.current.mutate>[0]['data'] });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(apiModule.api.students.update).toHaveBeenCalledWith('s1', { first_name: 'Alice Updated' });
    });
  });

  describe('useDeleteStudent', () => {
    it('deletes a student', async () => {
      const { result } = renderHook(() => useDeleteStudent(), { wrapper });
      await act(async () => {
        result.current.mutate('s1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(apiModule.api.students.delete).toHaveBeenCalledWith('s1');
    });
  });

  describe('useSchoolStudentStats', () => {
    it('returns zero stats when no organizationId', async () => {
      const { result } = renderHook(() => useSchoolStudentStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 0, active: 0 });
    });

    it('fetches student stats for an organization', async () => {
      const { result } = renderHook(() => useSchoolStudentStats('org1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(studentsApi.getStudentStats).toHaveBeenCalledWith('org1');
    });
  });
});
