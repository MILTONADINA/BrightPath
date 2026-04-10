/**
 * Tests for useOnboardingAnalytics hooks (hooks/queries/useOnboardingAnalytics.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  getOnboardingStats: vi.fn().mockResolvedValue({ totalUsers: 100, completed: 75 }),
  getOnboardingProgress: vi.fn().mockResolvedValue({ userId: 'u1', step: 3, total: 5 }),
  getRecentSignups: vi.fn().mockResolvedValue([{ id: 'u2', name: 'New User' }]),
  getSchoolStats: vi.fn().mockResolvedValue({ students: 500, staff: 40 }),
  getStudentEnrollmentStats: vi.fn().mockResolvedValue({ total: 500, active: 480 }),
  getAttendanceTrendsData: vi.fn().mockResolvedValue([{ date: '2026-04-01', rate: 0.92 }]),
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
  useOnboardingStats,
  useOnboardingProgress,
  useRecentSignups,
} from '@/hooks/queries/useOnboardingAnalytics';

import * as analyticsApi from '@/lib/api/analytics';

describe('useOnboardingAnalytics hooks', () => {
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

  describe('useOnboardingStats', () => {
    it('fetches onboarding statistics', async () => {
      const { result } = renderHook(() => useOnboardingStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ totalUsers: 100, completed: 75 });
      expect(analyticsApi.getOnboardingStats).toHaveBeenCalled();
    });
  });

  describe('useOnboardingProgress', () => {
    it('fetches onboarding progress for a user', async () => {
      const { result } = renderHook(() => useOnboardingProgress('u1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ userId: 'u1', step: 3, total: 5 });
      expect(analyticsApi.getOnboardingProgress).toHaveBeenCalledWith('u1');
    });

    it('is disabled when userId is empty', () => {
      const { result } = renderHook(() => useOnboardingProgress(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useRecentSignups', () => {
    it('fetches recent signups with default days', async () => {
      const { result } = renderHook(() => useRecentSignups(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'u2', name: 'New User' }]);
      expect(analyticsApi.getRecentSignups).toHaveBeenCalledWith(30);
    });

    it('fetches recent signups with custom days', async () => {
      const { result } = renderHook(() => useRecentSignups(7), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(analyticsApi.getRecentSignups).toHaveBeenCalledWith(7);
    });
  });
});
