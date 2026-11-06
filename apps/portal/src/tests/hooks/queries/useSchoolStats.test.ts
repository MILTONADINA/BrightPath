/**
 * Tests for useSchoolStats hooks (hooks/queries/useSchoolStats.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/analytics', () => ({
  getSchoolStats: vi.fn().mockResolvedValue({ students: 500, staff: 40, classes: 20 }),
  getStudentEnrollmentStats: vi.fn().mockResolvedValue({ total: 500, active: 480, new: 20 }),
  getAttendanceTrendsData: vi.fn().mockResolvedValue([{ date: '2026-04-01', rate: 0.92 }]),
  getOnboardingStats: vi.fn().mockResolvedValue({ totalUsers: 100, completed: 75 }),
  getOnboardingProgress: vi.fn().mockResolvedValue({ step: 3, total: 5 }),
  getRecentSignups: vi.fn().mockResolvedValue([]),
}));

const authState = vi.hoisted(() => ({
  hasRole: (_role: string): boolean => true,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    hasRole: (role: string) => authState.hasRole(role),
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
  useSchoolStats,
  useStudentEnrollmentStats,
  useAttendanceTrends,
} from '@/hooks/queries/useSchoolStats';

import * as analyticsApi from '@/lib/api/analytics';

describe('useSchoolStats hooks', () => {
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

  describe('useSchoolStats', () => {
    it('fetches school statistics', async () => {
      const { result } = renderHook(() => useSchoolStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ students: 500, staff: 40, classes: 20 });
      expect(analyticsApi.getSchoolStats).toHaveBeenCalled();
    });
  });

  describe('useStudentEnrollmentStats', () => {
    it('fetches student enrollment statistics', async () => {
      const { result } = renderHook(() => useStudentEnrollmentStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 500, active: 480, new: 20 });
      expect(analyticsApi.getStudentEnrollmentStats).toHaveBeenCalled();
    });
  });

  describe('useAttendanceTrends', () => {
    it('fetches attendance trends with default days', async () => {
      const { result } = renderHook(() => useAttendanceTrends(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ date: '2026-04-01', rate: 0.92 }]);
      expect(analyticsApi.getAttendanceTrendsData).toHaveBeenCalledWith(30);
    });

    it('fetches attendance trends with custom days', async () => {
      const { result } = renderHook(() => useAttendanceTrends(14), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(analyticsApi.getAttendanceTrendsData).toHaveBeenCalledWith(14);
    });

    it('never issues the school trend read for a non-leadership caller (INV-TENANCY-020)', async () => {
      authState.hasRole = () => false;
      try {
        const { result } = renderHook(() => useAttendanceTrends(), { wrapper });
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(result.current.fetchStatus).toBe('idle');
        expect(analyticsApi.getAttendanceTrendsData).not.toHaveBeenCalled();
      } finally {
        authState.hasRole = () => true;
      }
    });
  });
});
