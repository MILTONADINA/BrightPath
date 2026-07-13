/**
 * Tests for useReportCards hooks (hooks/queries/useReportCards.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/reports', () => ({
  generateFinancialReport: vi.fn().mockResolvedValue({ total: 50000, collected: 45000 }),
  exportToCSV: vi.fn().mockResolvedValue('csv-content'),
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
  useFinancialReport,
} from '@/hooks/queries/useReportCards';

import * as reportsApi from '@/lib/api/reports';

describe('useReportCards hooks', () => {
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

  describe('useFinancialReport', () => {
    it('fetches financial report', async () => {
      const { result } = renderHook(
        () => useFinancialReport('org1', '2026-01-01', '2026-03-31'),
        { wrapper }
      );
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ total: 50000, collected: 45000 });
      expect(reportsApi.generateFinancialReport).toHaveBeenCalledWith(
        'org1',
        '2026-01-01',
        '2026-03-31'
      );
    });

    it('is disabled when organizationId is empty', () => {
      const { result } = renderHook(
        () => useFinancialReport('', '2026-01-01', '2026-03-31'),
        { wrapper }
      );
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('is disabled when dates are empty', () => {
      const { result } = renderHook(() => useFinancialReport('org1', '', ''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });
});
