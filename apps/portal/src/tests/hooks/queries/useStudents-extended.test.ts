/**
 * Extended tests for useStudents hooks (queries)
 *
 * Covers: useStudents, useStudent, useCreateStudent, useUpdateStudent,
 * useDeleteStudent, useSchoolStudentStats
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/students', () => ({
  fetchStudents: vi.fn().mockResolvedValue({ students: [{ id: 's1', name: 'John' }], total: 1 }),
  getStudentStats: vi.fn().mockResolvedValue({ total: 50, active: 45, enrolled: 48 }),
}));

vi.mock('@/lib/api', () => ({
  api: {
    students: {
      get: vi.fn().mockResolvedValue({ data: { id: 's1', name: 'John' }, error: null }),
      create: vi.fn().mockResolvedValue({ data: { id: 's2', name: 'Jane' }, error: null }),
      update: vi.fn().mockResolvedValue({ data: { id: 's1', name: 'Updated' }, error: null }),
      delete: vi.fn().mockResolvedValue({ error: null }),
    },
  },
}));

import { api } from '@/lib/api';
import * as studentsApi from '@/lib/api/students';
import {
  useStudents,
  useStudent,
  useCreateStudent,
  useUpdateStudent,
  useDeleteStudent,
  useSchoolStudentStats,
} from '@/hooks/queries/useStudents';

describe('useStudents Hooks', () => {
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
    it('should fetch students and transform response', async () => {
      const { result } = renderHook(() => useStudents(), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      // useStudents now returns the students array directly (was { data, meta }).
      expect(result.current.data).toEqual([{ id: 's1', name: 'John' }]);
    });

    it('should pass params to fetchStudents', async () => {
      const params = { search: 'John', page: 1, limit: 10 };
      const { result } = renderHook(() => useStudents(params), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.fetchStudents).toHaveBeenCalledWith(params);
    });
  });

  describe('useStudent', () => {
    it('should fetch student by id', async () => {
      const { result } = renderHook(() => useStudent('s1'), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(api.students.get).toHaveBeenCalledWith('s1');
      expect(result.current.data).toEqual({ id: 's1', name: 'John' });
    });

    it('should not fetch with empty id', () => {
      const { result } = renderHook(() => useStudent(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should throw on API error', async () => {
      vi.mocked(api.students.get).mockResolvedValueOnce({ data: null, error: new Error('Not found') });

      const { result } = renderHook(() => useStudent('missing'), { wrapper });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useCreateStudent', () => {
    it('should create student', async () => {
      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({
          first_name: 'Jane',
          last_name: 'Doe',
          date_of_birth: '2010-01-01',
          gender: 'female',
        } as any);
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ id: 's2', name: 'Jane' });
    });

    it('should throw on API error', async () => {
      vi.mocked(api.students.create).mockResolvedValueOnce({ data: null, error: new Error('Failed') });

      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ first_name: 'Bad' } as any);
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('should throw when data is null without error', async () => {
      vi.mocked(api.students.create).mockResolvedValueOnce({ data: null, error: null });

      const { result } = renderHook(() => useCreateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ first_name: 'Null' } as any);
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toBe('Failed to create student');
    });
  });

  describe('useUpdateStudent', () => {
    it('should update student', async () => {
      const { result } = renderHook(() => useUpdateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 's1', data: { first_name: 'Updated' } as any });
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(api.students.update).toHaveBeenCalledWith('s1', { first_name: 'Updated' });
    });

    it('should throw on API error', async () => {
      vi.mocked(api.students.update).mockResolvedValueOnce({ data: null, error: new Error('Update failed') });

      const { result } = renderHook(() => useUpdateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 's1', data: { first_name: 'Bad' } as any });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('should throw when data is null without error', async () => {
      vi.mocked(api.students.update).mockResolvedValueOnce({ data: null, error: null });

      const { result } = renderHook(() => useUpdateStudent(), { wrapper });

      await act(async () => {
        result.current.mutate({ id: 's1', data: { first_name: 'Null' } as any });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useDeleteStudent', () => {
    it('should delete student', async () => {
      const { result } = renderHook(() => useDeleteStudent(), { wrapper });

      await act(async () => {
        result.current.mutate('s1');
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(api.students.delete).toHaveBeenCalledWith('s1');
    });

    it('should throw on API error', async () => {
      vi.mocked(api.students.delete).mockResolvedValueOnce({ error: new Error('Delete denied') });

      const { result } = renderHook(() => useDeleteStudent(), { wrapper });

      await act(async () => {
        result.current.mutate('s1');
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
    });
  });

  describe('useSchoolStudentStats', () => {
    it('should fetch stats with organizationId', async () => {
      const { result } = renderHook(() => useSchoolStudentStats('org1'), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(studentsApi.getStudentStats).toHaveBeenCalledWith('org1');
      expect(result.current.data?.active).toBeDefined();
    });

    it('should return zeros without organizationId', async () => {
      const { result } = renderHook(() => useSchoolStudentStats(undefined), { wrapper });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual({ total: 0, active: 0 });
    });
  });
});
