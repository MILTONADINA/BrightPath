import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(() => ({
    profile: { id: 'user-1', tenant_id: 'tenant-abc' },
  })),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

// Mock the underlying analytics API
vi.mock('@/lib/api/analytics', () => ({
  fetchStudentRiskScores: vi.fn().mockResolvedValue([
    { id: 'rs1', student_id: 'stu1', risk_level: 'high', overall_score: 65 },
  ]),
  fetchStudentRiskScore: vi.fn().mockResolvedValue({
    id: 'rs1', student_id: 'stu1', risk_level: 'high', overall_score: 65,
  }),
  fetchRiskAlerts: vi.fn().mockResolvedValue([
    { id: 'al1', student_id: 'stu1', status: 'active', severity: 'high' },
  ]),
  fetchRiskDashboardStats: vi.fn().mockResolvedValue({
    total_at_risk: 12, critical: 3, high: 4, moderate: 5, low: 0,
  }),
  acknowledgeAlert: vi.fn().mockResolvedValue({ id: 'al1', status: 'acknowledged' }),
  resolveAlert: vi.fn().mockResolvedValue({ id: 'al1', status: 'resolved' }),
  dismissAlert: vi.fn().mockResolvedValue({ id: 'al1', status: 'dismissed' }),
  calculateRiskScore: vi.fn().mockResolvedValue({ overall_score: 70 }),
  bulkCalculateRiskScores: vi.fn().mockResolvedValue({ successCount: 10, total: 10 }),
}));

import { useRiskAnalytics } from '@/hooks/useRiskAnalytics';
import * as analyticsApi from '@/lib/api/analytics';

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useRiskAnalytics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('alert status filter', () => {
    it('only requests statuses the backend RISK_ALERT_STATUSES enum accepts', async () => {
      renderHook(() => useRiskAnalytics(), { wrapper: makeWrapper() });
      await vi.waitFor(() => expect(analyticsApi.fetchRiskAlerts).toHaveBeenCalled());
      const filters = vi.mocked(analyticsApi.fetchRiskAlerts).mock.calls[0][0];
      const allowed = ['new', 'acknowledged', 'resolved', 'dismissed'];
      const sent = [filters?.status].flat();
      expect(sent.length).toBeGreaterThan(0);
      for (const status of sent) expect(allowed).toContain(status);
    });
  });

  describe('return shape', () => {
    it('returns all filter state fields', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('selectedRiskLevel');
      expect(result.current).toHaveProperty('setSelectedRiskLevel');
    });

    it('returns query data fields', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('stats');
      expect(result.current).toHaveProperty('statsLoading');
      expect(result.current).toHaveProperty('riskScores');
      expect(result.current).toHaveProperty('scoresLoading');
      expect(result.current).toHaveProperty('alerts');
      expect(result.current).toHaveProperty('alertsLoading');
    });

    it('returns resolve dialog state fields', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('resolveDialogOpen');
      expect(result.current).toHaveProperty('setResolveDialogOpen');
      expect(result.current).toHaveProperty('selectedAlert');
      expect(result.current).toHaveProperty('setSelectedAlert');
      expect(result.current).toHaveProperty('resolutionNotes');
      expect(result.current).toHaveProperty('setResolutionNotes');
    });

    it('returns mutation objects', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current).toHaveProperty('acknowledgeAlert');
      expect(result.current).toHaveProperty('resolveAlert');
      expect(result.current).toHaveProperty('dismissAlert');
      expect(result.current).toHaveProperty('bulkCalculate');
      expect(result.current).toHaveProperty('handleResolve');
    });
  });

  describe('initial state', () => {
    it('starts with selectedRiskLevel="all"', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.selectedRiskLevel).toBe('all');
    });

    it('starts with resolveDialogOpen=false', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.resolveDialogOpen).toBe(false);
    });

    it('starts with selectedAlert=null', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.selectedAlert).toBeNull();
    });

    it('starts with resolutionNotes=""', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      expect(result.current.resolutionNotes).toBe('');
    });
  });

  describe('filter state mutations', () => {
    it('updates selectedRiskLevel', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      act(() => {
        result.current.setSelectedRiskLevel('high');
      });

      expect(result.current.selectedRiskLevel).toBe('high');
    });

    it('updates resolveDialogOpen', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      act(() => {
        result.current.setResolveDialogOpen(true);
      });

      expect(result.current.resolveDialogOpen).toBe(true);
    });

    it('updates selectedAlert', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      const mockAlert = { id: 'al1', status: 'active' } as never;

      act(() => {
        result.current.setSelectedAlert(mockAlert);
      });

      expect(result.current.selectedAlert).toEqual(mockAlert);
    });

    it('updates resolutionNotes', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      act(() => {
        result.current.setResolutionNotes('Student counseled.');
      });

      expect(result.current.resolutionNotes).toBe('Student counseled.');
    });
  });

  describe('handleResolve', () => {
    it('does nothing when selectedAlert is null', () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      const mutateSpy = vi.spyOn(result.current.resolveAlert, 'mutate');

      act(() => {
        result.current.handleResolve();
      });

      expect(mutateSpy).not.toHaveBeenCalled();
    });

    it('calls resolveAlert.mutate with alertId and notes when alert selected', async () => {
      const { result } = renderHook(() => useRiskAnalytics(), {
        wrapper: makeWrapper(),
      });

      act(() => {
        result.current.setSelectedAlert({ id: 'al1', status: 'active' } as never);
        result.current.setResolutionNotes('Intervention done.');
      });

      const mutateSpy = vi.spyOn(result.current.resolveAlert, 'mutate');

      act(() => {
        result.current.handleResolve();
      });

      expect(mutateSpy).toHaveBeenCalledWith(
        { alertId: 'al1', notes: 'Intervention done.' },
        expect.any(Object)
      );
    });
  });
});
