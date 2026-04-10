/**
 * Tests for useGradeLevels hooks (hooks/queries/useGradeLevels.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/classes', () => ({
  fetchGradeLevels: vi.fn().mockResolvedValue([{ id: 'gl1', name: 'Grade 1', level: 1 }]),
  createGradeLevel: vi.fn().mockResolvedValue({ id: 'gl1', name: 'Grade 1', level: 1 }),
  updateGradeLevel: vi.fn().mockResolvedValue({ id: 'gl1', name: 'Grade 1 Updated', level: 1 }),
  deleteGradeLevel: vi.fn().mockResolvedValue(undefined),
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
  useGradeLevels,
  useCreateGradeLevel,
  useUpdateGradeLevel,
  useDeleteGradeLevel,
} from '@/hooks/queries/useGradeLevels';

import * as classesApi from '@/lib/api/classes';

describe('useGradeLevels hooks', () => {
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

  describe('useGradeLevels', () => {
    it('fetches grade levels', async () => {
      const { result } = renderHook(() => useGradeLevels(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'gl1', name: 'Grade 1', level: 1 }]);
      expect(classesApi.fetchGradeLevels).toHaveBeenCalled();
    });
  });

  describe('useCreateGradeLevel', () => {
    it('creates a grade level', async () => {
      const { result } = renderHook(() => useCreateGradeLevel(), { wrapper });
      await act(async () => {
        result.current.mutate({ name: 'Grade 1', level: 1 });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(classesApi.createGradeLevel).toHaveBeenCalledWith({ name: 'Grade 1', level: 1 });
    });

    it('returns the hook result', () => {
      const { result } = renderHook(() => useCreateGradeLevel(), { wrapper });
      expect(result.current).toBeDefined();
      expect(typeof result.current.mutate).toBe('function');
    });
  });

  describe('useUpdateGradeLevel', () => {
    it('updates a grade level', async () => {
      const { result } = renderHook(() => useUpdateGradeLevel(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'gl1', data: { name: 'Grade 1 Updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(classesApi.updateGradeLevel).toHaveBeenCalledWith('gl1', { name: 'Grade 1 Updated' });
    });
  });

  describe('useDeleteGradeLevel', () => {
    it('deletes a grade level', async () => {
      const { result } = renderHook(() => useDeleteGradeLevel(), { wrapper });
      await act(async () => {
        result.current.mutate('gl1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(classesApi.deleteGradeLevel).toHaveBeenCalledWith('gl1');
    });
  });
});
