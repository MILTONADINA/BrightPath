/**
 * Tests for useSubjectCatalog hooks (hooks/queries/useSubjectCatalog.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/subjects', () => ({
  fetchActiveSubjects: vi.fn().mockResolvedValue([{ id: 'sub1', name: 'Mathematics' }]),
  fetchSubjectCategories: vi.fn().mockResolvedValue([{ id: 'cat1', name: 'Science' }]),
  createSubjectSimple: vi.fn().mockResolvedValue({ id: 'sub1', name: 'Mathematics' }),
  updateSubjectSimple: vi.fn().mockResolvedValue({ id: 'sub1', name: 'Mathematics Updated' }),
  softDeleteSubject: vi.fn().mockResolvedValue({ id: 'sub1', deleted_at: new Date().toISOString() }),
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
  useSubjects,
  useSubjectCategories,
  useCreateSubject,
  useUpdateSubject,
  useDeleteSubject,
} from '@/hooks/queries/useSubjectCatalog';

import * as subjectsApi from '@/lib/api/subjects';

describe('useSubjectCatalog hooks', () => {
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

  describe('useSubjects', () => {
    it('fetches active subjects for the tenant', async () => {
      const { result } = renderHook(() => useSubjects(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'sub1', name: 'Mathematics' }]);
      expect(subjectsApi.fetchActiveSubjects).toHaveBeenCalledWith('t1');
    });
  });

  describe('useSubjectCategories', () => {
    it('fetches subject categories for the tenant', async () => {
      const { result } = renderHook(() => useSubjectCategories(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'cat1', name: 'Science' }]);
      expect(subjectsApi.fetchSubjectCategories).toHaveBeenCalledWith('t1');
    });
  });

  describe('useCreateSubject', () => {
    it('creates a subject', async () => {
      const { result } = renderHook(() => useCreateSubject(), { wrapper });
      await act(async () => {
        result.current.mutate({ name: 'Mathematics', code: 'MATH101' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(subjectsApi.createSubjectSimple).toHaveBeenCalled();
    });

    it('returns the hook result', () => {
      const { result } = renderHook(() => useCreateSubject(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });

  describe('useUpdateSubject', () => {
    it('updates a subject', async () => {
      const { result } = renderHook(() => useUpdateSubject(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'sub1', data: { name: 'Mathematics Updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(subjectsApi.updateSubjectSimple).toHaveBeenCalledWith('sub1', { name: 'Mathematics Updated' });
    });
  });

  describe('useDeleteSubject', () => {
    it('soft deletes a subject', async () => {
      const { result } = renderHook(() => useDeleteSubject(), { wrapper });
      await act(async () => {
        result.current.mutate('sub1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(subjectsApi.softDeleteSubject).toHaveBeenCalledWith('sub1');
    });
  });
});
