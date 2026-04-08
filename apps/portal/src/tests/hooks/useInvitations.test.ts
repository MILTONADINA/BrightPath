/**
 * Tests for useInvitations hook
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Mock dependencies
vi.mock('@/lib/api/invitations', () => ({
  fetchInvitations: vi.fn().mockResolvedValue([
    { id: 'inv1', username: 'teacher1', role: 'teacher', status: 'pending' },
    { id: 'inv2', username: 'admin1', role: 'admin', status: 'accepted' },
  ]),
  createInvitation: vi.fn().mockResolvedValue({ success: true, invitation: { id: 'inv3' } }),
  resendInvitation: vi.fn().mockResolvedValue({ success: true }),
  cancelInvitation: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user1',
      tenant_id: 'tenant1',
      school_id: 'school1',
    },
    user: { id: 'user1' },
  }),
}));

import { useInvitations } from '@/hooks/useInvitations';
import * as invitationsApi from '@/lib/api/invitations';

describe('useInvitations', () => {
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

  describe('query', () => {
    it('should fetch invitations for a tenant', async () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
      expect(invitationsApi.fetchInvitations).toHaveBeenCalledWith('tenant1');
      expect(result.current.invitations).toHaveLength(2);
    });

    it('should return empty array when no tenantId', async () => {
      const { result } = renderHook(() => useInvitations(undefined), { wrapper });
      // Query should not be enabled
      expect(result.current.invitations).toEqual([]);
    });

    it('should expose isLoading state', () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      // Initially loading
      expect(result.current.isLoading).toBeDefined();
    });
  });

  describe('createInvitation', () => {
    it('should call createInvitation API', async () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.createInvitation({
          username: 'newuser',
          display_name: 'New User',
          role: 'teacher',
        });
      });

      await waitFor(() => {
        expect(invitationsApi.createInvitation).toHaveBeenCalledWith({
          username: 'newuser',
          display_name: 'New User',
          role: 'teacher',
        });
      });
    });

    it('should expose isCreating state', () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      expect(result.current.isCreating).toBe(false);
    });

    it('should handle create failure', async () => {
      vi.mocked(invitationsApi.createInvitation).mockResolvedValueOnce({
        success: false,
        error: 'Duplicate username',
      });
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.createInvitation({
          username: 'existing',
          display_name: 'Existing',
          role: 'teacher',
        });
      });

      await waitFor(() => {
        expect(invitationsApi.createInvitation).toHaveBeenCalled();
      });
    });
  });

  describe('resendInvitation', () => {
    it('should call resendInvitation API', async () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.resendInvitation('inv1');
      });

      await waitFor(() => {
        expect(invitationsApi.resendInvitation).toHaveBeenCalledWith('inv1');
      });
    });

    it('should expose isResending state', () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      expect(result.current.isResending).toBe(false);
    });
  });

  describe('cancelInvitation', () => {
    it('should call cancelInvitation API', async () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));

      act(() => {
        result.current.cancelInvitation('inv1');
      });

      await waitFor(() => {
        expect(invitationsApi.cancelInvitation).toHaveBeenCalledWith('inv1');
      });
    });

    it('should expose isCancelling state', () => {
      const { result } = renderHook(() => useInvitations('tenant1'), { wrapper });
      expect(result.current.isCancelling).toBe(false);
    });
  });
});
