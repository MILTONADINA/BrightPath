/**
 * INV-TRUTH-001 regression guard for the Network Analytics data hook.
 *
 * The hook used to swallow every read failure and hand the page a fully
 * populated all-zero AggregatedReportData (and an empty comparison list /
 * empty shared-resources list). The page had no error field to branch on, so
 * a network outage was painted as "Total Revenue KES 0.00 / Avg Collection
 * Rate 0%" for the whole group — and the Export button wrote those zeros to
 * a workbook. A failed read must surface as an error, never as data.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));

const fetchOwnerContext = vi.fn();
const fetchSchoolsDirectoryList = vi.fn();
const fetchSchoolComparison = vi.fn();
const fetchAggregatedReport = vi.fn();
const fetchSharedResources = vi.fn();

vi.mock('@/lib/api/owner', () => ({
  fetchOwnerContext: (...a: unknown[]) => fetchOwnerContext(...a),
  fetchSchoolsDirectoryList: (...a: unknown[]) => fetchSchoolsDirectoryList(...a),
  fetchSchoolComparison: (...a: unknown[]) => fetchSchoolComparison(...a),
  fetchAggregatedReport: (...a: unknown[]) => fetchAggregatedReport(...a),
  fetchSharedResources: (...a: unknown[]) => fetchSharedResources(...a),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useNetworkAnalyticsPage } from '@/hooks/useNetworkAnalyticsPage';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchOwnerContext.mockResolvedValue({ organization_id: 'org1', organization_name: 'Net' });
  fetchSchoolsDirectoryList.mockResolvedValue([{ id: 's1', name: 'School A' }]);
  fetchSchoolComparison.mockResolvedValue([]);
  fetchAggregatedReport.mockResolvedValue({
    total_schools: 2,
    total_students: 300,
    total_staff: 40,
    total_revenue: '75000.00',
    avg_collection_rate: 85,
    avg_attendance_rate: 90,
    avg_gpa: 3,
    enrollment_trend: [],
    revenue_trend: [],
  });
  fetchSharedResources.mockResolvedValue([]);
});

describe('useNetworkAnalyticsPage — failed reads are never rendered as data', () => {
  it('does NOT fabricate an all-zero aggregated report when the read fails', async () => {
    fetchAggregatedReport.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });

    await waitFor(() => expect(result.current.reportError).toBeTruthy());
    // The zero object must not exist at all — an operator must never see
    // "Total Revenue KES 0.00" for a read that never returned.
    expect(result.current.aggregatedReport).toBeUndefined();
  });

  it('exposes an error for a failed school-comparison read instead of an empty list', async () => {
    fetchSchoolComparison.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });

    await waitFor(() => expect(result.current.comparisonError).toBeTruthy());
    expect(result.current.schoolComparison).toBeUndefined();
  });

  it('exposes an error for a failed shared-resources read instead of an empty list', async () => {
    fetchSharedResources.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });

    await waitFor(() => expect(result.current.resourcesError).toBeTruthy());
    expect(result.current.sharedResources).toBeUndefined();
  });

  it('reports an error on every surface when the organization context read fails', async () => {
    fetchOwnerContext.mockRejectedValue(new Error('401'));

    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });

    // The downstream queries never run at all in this case; their absent data
    // must still be reported as a failure, not left to render as zeros.
    await waitFor(() => expect(result.current.reportError).toBeTruthy());
    expect(result.current.comparisonError).toBeTruthy();
    expect(result.current.resourcesError).toBeTruthy();
    expect(result.current.aggregatedReport).toBeUndefined();
  });

  it('leaves every error null and returns real figures on a successful read', async () => {
    const { result } = renderHook(() => useNetworkAnalyticsPage(), { wrapper });

    await waitFor(() => expect(result.current.aggregatedReport).toBeDefined());
    expect(result.current.reportError).toBeNull();
    expect(result.current.comparisonError).toBeNull();
    expect(result.current.aggregatedReport?.total_revenue).toBe('75000.00');
  });
});
