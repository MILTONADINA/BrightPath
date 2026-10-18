/**
 * Tests for useGuardians hooks (hooks/queries/useGuardians.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/guardians', () => ({
  fetchGuardians: vi.fn().mockResolvedValue([{ id: 'g1', first_name: 'Jane' }]),
  fetchGuardianById: vi.fn().mockResolvedValue({ id: 'g1', first_name: 'Jane' }),
  fetchGuardiansByStudent: vi.fn().mockResolvedValue([{ id: 'g1', first_name: 'Jane' }]),
  createGuardian: vi.fn().mockResolvedValue({ id: 'g1', first_name: 'Jane', last_name: 'Doe' }),
  updateGuardian: vi.fn().mockResolvedValue({ id: 'g1', first_name: 'Jane Updated' }),
  deleteGuardian: vi.fn().mockResolvedValue(undefined),
  linkGuardianToStudent: vi.fn().mockResolvedValue({ id: 'link1' }),
  unlinkGuardianFromStudent: vi.fn().mockResolvedValue(undefined),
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
  useGuardians,
  useGuardian,
  useGuardiansByStudent,
  useCreateGuardian,
  useUpdateGuardian,
  useDeleteGuardian,
  useLinkGuardianToStudent,
  useUnlinkGuardianFromStudent,
} from '@/hooks/queries/useGuardians';

import * as guardiansApi from '@/lib/api/guardians';

describe('useGuardians hooks', () => {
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

  describe('useGuardians', () => {
    it('fetches all guardians', async () => {
      const { result } = renderHook(() => useGuardians(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'g1', first_name: 'Jane' }]);
      expect(guardiansApi.fetchGuardians).toHaveBeenCalledWith(undefined);
    });

    it('fetches guardians by organization', async () => {
      const { result } = renderHook(() => useGuardians('org1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(guardiansApi.fetchGuardians).toHaveBeenCalledWith('org1');
    });
  });

  describe('useGuardian', () => {
    it('fetches a single guardian', async () => {
      const { result } = renderHook(() => useGuardian('g1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ id: 'g1', first_name: 'Jane' });
      expect(guardiansApi.fetchGuardianById).toHaveBeenCalledWith('g1');
    });

    it('is disabled when id is empty', () => {
      const { result } = renderHook(() => useGuardian(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useGuardiansByStudent', () => {
    it('fetches guardians for a student', async () => {
      const { result } = renderHook(() => useGuardiansByStudent('s1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(guardiansApi.fetchGuardiansByStudent).toHaveBeenCalledWith('s1');
    });

    it('is disabled when studentId is empty', () => {
      const { result } = renderHook(() => useGuardiansByStudent(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCreateGuardian', () => {
    it('creates a guardian', async () => {
      const { result } = renderHook(() => useCreateGuardian(), { wrapper });
      await act(async () => {
        result.current.mutate({
          first_name: 'Jane',
          last_name: 'Doe',
          phone: '0700000000',
          relationship: 'mother',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(guardiansApi.createGuardian).toHaveBeenCalled();
    });
  });

  describe('useUpdateGuardian', () => {
    it('updates a guardian', async () => {
      const { result } = renderHook(() => useUpdateGuardian(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'g1', data: { first_name: 'Jane Updated' } });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(guardiansApi.updateGuardian).toHaveBeenCalledWith('g1', {
        first_name: 'Jane Updated',
      });
    });
  });

  describe('useDeleteGuardian', () => {
    it('deletes a guardian', async () => {
      const { result } = renderHook(() => useDeleteGuardian(), { wrapper });
      await act(async () => {
        result.current.mutate('g1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(guardiansApi.deleteGuardian).toHaveBeenCalledWith('g1');
    });
  });

  describe('useLinkGuardianToStudent', () => {
    it('links a guardian to a student', async () => {
      const { result } = renderHook(() => useLinkGuardianToStudent(), { wrapper });
      await act(async () => {
        result.current.mutate({
          guardian_id: 'g1',
          student_id: 's1',
          relationship: 'mother',
          is_primary: true,
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(guardiansApi.linkGuardianToStudent).toHaveBeenCalled();
    });
  });

  describe('useUnlinkGuardianFromStudent', () => {
    it('unlinks a guardian from a student', async () => {
      const { result } = renderHook(() => useUnlinkGuardianFromStudent(), { wrapper });
      await act(async () => {
        result.current.mutate({ studentId: 's1', guardianId: 'g1' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(guardiansApi.unlinkGuardianFromStudent).toHaveBeenCalledWith('s1', 'g1');
    });
  });
});
