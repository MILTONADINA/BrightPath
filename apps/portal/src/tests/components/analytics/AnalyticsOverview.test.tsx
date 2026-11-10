import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { dashboardState, dashboardRefetch, mockFetchAnalyticsOverview } = vi.hoisted(() => ({
  dashboardState: { current: {} as Record<string, unknown> },
  dashboardRefetch: vi.fn(),
  mockFetchAnalyticsOverview: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/hooks/useDashboardData', () => ({
  useDashboardOverview: () => dashboardState.current,
}));

vi.mock('@/lib/api/analytics', () => ({
  fetchAnalyticsOverview: mockFetchAnalyticsOverview,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="metric-card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div>{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button type="button" onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/analytics/AcademicAnalytics', () => ({ AcademicAnalytics: () => null }));
vi.mock('@/components/analytics/AttendanceAnalytics', () => ({ AttendanceAnalytics: () => null }));
vi.mock('@/components/analytics/FinancialAnalytics', () => ({ FinancialAnalytics: () => null }));
vi.mock('@/components/analytics/StudentAnalytics', () => ({ StudentAnalytics: () => null }));

vi.mock('@/components/analytics/AnalyticsExportDialog', () => ({
  AnalyticsExportDialog: ({ analyticsData }: any) => (
    <div
      data-testid="analytics-export-dialog"
      data-overview-count={analyticsData.overview.length}
    />
  ),
}));

import { AnalyticsOverview } from '@/components/analytics/AnalyticsOverview';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const analyticsFixture = {
  totalStudents: 137,
  attendanceRate: 91.5,
  averageGPA: 3.41,
  collectionRate: 84.2,
  changeStudents: '+7%',
  changeAttendance: '+1%',
  changeGPA: '+0.20',
  changeCollection: '+2%',
};

const dashboardFixture = {
  total_students: 137,
  total_staff: 18,
  total_classes: 9,
  attendance_rate: 91.5,
  collection_rate: 84.2,
  pending_enrollments: 0,
  recent_activity: [],
};

function renderOverview() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter><AnalyticsOverview /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AnalyticsOverview', () => {
  beforeEach(() => {
    mockFetchAnalyticsOverview.mockReset();
    dashboardRefetch.mockReset();
    dashboardState.current = {
      data: dashboardFixture,
      isLoading: false,
      isError: false,
      error: null,
      refetch: dashboardRefetch,
    };
  });

  it('shows a retryable error and blocks export when analytics rejects', async () => {
    mockFetchAnalyticsOverview.mockRejectedValue(new Error('analytics offline'));
    renderOverview();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Analytics data unavailable',
    );
    expect(screen.getByRole('button', { name: /export report/i })).toBeDisabled();
    expect(screen.queryByText('137')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry analytics/i }));
    await waitFor(() => expect(mockFetchAnalyticsOverview).toHaveBeenCalledTimes(2));
  });

  it('shows a retryable error when the dashboard export dataset rejects', async () => {
    dashboardState.current = {
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('dashboard offline'),
      refetch: dashboardRefetch,
    };
    mockFetchAnalyticsOverview.mockResolvedValue(analyticsFixture);
    renderOverview();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Analytics data unavailable',
    );
    expect(screen.getByRole('button', { name: /export report/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /retry analytics/i }));
    expect(dashboardRefetch).toHaveBeenCalledTimes(1);
  });

  it('preserves a genuine zero-valued result as successful exportable data', async () => {
    dashboardState.current = {
      data: { ...dashboardFixture, total_students: 0, attendance_rate: 0, collection_rate: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: dashboardRefetch,
    };
    mockFetchAnalyticsOverview.mockResolvedValue({
      ...analyticsFixture,
      totalStudents: 0,
      attendanceRate: 0,
      averageGPA: 0,
      collectionRate: 0,
    });
    renderOverview();

    expect(await screen.findByText('Total Students')).toBeInTheDocument();
    expect(screen.getAllByTestId('metric-card')).toHaveLength(4);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export report/i })).toBeEnabled();
    expect(screen.getByTestId('analytics-export-dialog')).toHaveAttribute(
      'data-overview-count',
      '4',
    );
  });

  it('renders tagged successful analytics instead of a vacuous shell', async () => {
    mockFetchAnalyticsOverview.mockResolvedValue(analyticsFixture);
    renderOverview();

    expect(await screen.findByText('137')).toBeInTheDocument();
    expect(screen.getAllByTestId('metric-card')).toHaveLength(4);
  });

  it('shows "Not available" for a null attendance rate, never 0% or null%', async () => {
    mockFetchAnalyticsOverview.mockResolvedValue({
      ...analyticsFixture,
      attendanceRate: null,
    });
    renderOverview();

    expect(await screen.findByText('Not available')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText(/null%/)).not.toBeInTheDocument();
  });
});
