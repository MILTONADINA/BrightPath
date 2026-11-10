vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));
/**
 * INV-TRUTH-001: Export must refuse to write a workbook from data that failed
 * to load. The transient "Failed to load" toast is long gone by the time an
 * operator opens the downloaded file, so a workbook of zeros would read as a
 * board-ready statement that the network collected nothing.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const exportNetworkData = vi.fn().mockResolvedValue(undefined);
vi.mock('@/components/owner/ExcelExportButton', () => ({
  exportNetworkData: (...a: unknown[]) => exportNetworkData(...a),
}));

const toastError = vi.fn();
vi.mock('sonner', () => ({
  toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, type, ...p }: any) => <input onChange={onChange} value={value ?? ''} type={type} {...p} />,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsTrigger: ({ children, value, ...p }: any) => <button data-value={value} {...p}>{children}</button>,
}));

// The tabs are stubbed so both export entry points are always clickable —
// this exercises the page's own guard, independent of whatever the tab
// chooses to render in its failure state.
vi.mock('@/pages/owner/NetworkAnalyticsTabs', () => ({
  ComparisonTab: ({ onExport }: any) => <button data-testid="export-comparison" onClick={onExport}>ec</button>,
  AggregatedTab: ({ onExport }: any) => <button data-testid="export-report" onClick={onExport}>er</button>,
  ResourcesTab: () => <div data-testid="resources-tab" />,
}));

const hookState: Record<string, unknown> = {};
vi.mock('@/hooks/useNetworkAnalyticsPage', () => ({
  useNetworkAnalyticsPage: () => hookState,
}));

import NetworkAnalytics from '@/pages/owner/NetworkAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const goodReport = {
  total_schools: 3, total_students: 900, total_revenue: '4500000.00',
  avg_collection_rate: 82, total_staff: 75, avg_attendance_rate: 91, avg_gpa: 3.4,
  enrollment_trend: [], revenue_trend: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.keys(hookState).forEach((k) => delete hookState[k]);
  Object.assign(hookState, {
    dateRange: { start: '2026-01-01', end: '2026-04-11' },
    setDateRange: vi.fn(),
    schools: [{ id: 's1', name: 'School A' }],
    schoolComparison: [],
    aggregatedReport: goodReport,
    sharedResources: [],
    isLoading: false,
    resourcesLoading: false,
    comparisonError: null,
    reportError: null,
    resourcesError: null,
    refetchComparison: vi.fn(),
    refetchReport: vi.fn(),
    refetchResources: vi.fn(),
  });
});

describe('NetworkAnalytics export guard', () => {
  it('refuses to export a report whose read failed', () => {
    hookState.reportError = new Error('Network Error');
    hookState.aggregatedReport = undefined;
    wrap(<NetworkAnalytics />);

    fireEvent.click(screen.getByTestId('export-report'));

    expect(exportNetworkData).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('refuses to export a comparison whose read failed', () => {
    hookState.comparisonError = new Error('Network Error');
    hookState.schoolComparison = undefined;
    wrap(<NetworkAnalytics />);

    fireEvent.click(screen.getByTestId('export-comparison'));

    expect(exportNetworkData).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalled();
  });

  it('exports normally when the reads succeeded', () => {
    wrap(<NetworkAnalytics />);

    fireEvent.click(screen.getByTestId('export-report'));

    expect(exportNetworkData).toHaveBeenCalledTimes(1);
    expect(exportNetworkData).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'report', aggregatedReport: goodReport })
    );
    expect(toastError).not.toHaveBeenCalled();
  });
});
