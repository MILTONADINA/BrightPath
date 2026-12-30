import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { formatDbDateMock } = vi.hoisted(() => ({
  formatDbDateMock: vi.fn((value: string) => `calendar:${value}`),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, format: (_d: any, _fmt: string) => 'Jan 1' };
});

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/lib/db-calendar-date', () => ({ formatDbDate: formatDbDateMock }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...p }: any) => <button onClick={onClick} data-variant={variant} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span {...p}>{children}</span>,
}));

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, value, ...p }: any) => <div data-testid={`tab-content-${value}`} {...p}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...p }: any) => <td {...p}>{children}</td>,
  TableHead: ({ children, ...p }: any) => <th {...p}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

import { ComparisonTab, AggregatedTab, ResourcesTab } from '@/pages/owner/NetworkAnalyticsTabs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockSchoolComparison = [
  { school_id: 's1', school_name: 'Sunrise Academy', student_count: 300, staff_count: 25, total_revenue: '1500000.00', collection_rate: 85, attendance_rate: 92, avg_gpa: 3.5, active_plan: 'Pro' },
];

const mockAggregatedReport = {
  total_schools: 3,
  total_students: 900,
  total_revenue: '4500000.00',
  currency: 'USD',
  avg_collection_rate: 82,
  total_staff: 75,
  avg_attendance_rate: 91,
  avg_gpa: 3.4,
  enrollment_trend: [{ month: 'Jan', count: 300 }, { month: 'Feb', count: 310 }],
  revenue_trend: [{ month: 'Jan', amount: '1500000.00' }, { month: 'Feb', amount: '1550000.00' }],
};

const mockResources = [
  { resource_type: 'syllabus', resource_name: 'Math Syllabus', shared_by: 's1', created_at: '2026-01-01T00:00:00Z' },
];

const mockSchools = [{ id: 's1', name: 'Sunrise Academy' }];

describe('ComparisonTab', () => {
  it('with an empty comparison renders the eight column headers and no school rows or spinner', () => {
    wrap(<ComparisonTab isLoading={false} schoolComparison={[]} onExport={vi.fn()} />);
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'School', 'Students', 'Staff', 'Revenue', 'Collection Rate', 'Attendance', 'Avg GPA', 'Plan',
    ]);
    expect(screen.getAllByRole('row')).toHaveLength(1);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('renders table heading', () => {
    wrap(<ComparisonTab isLoading={false} schoolComparison={mockSchoolComparison} onExport={vi.fn()} />);
    expect(screen.getByText('School Performance Comparison')).toBeTruthy();
  });

  it('renders school row data', () => {
    wrap(<ComparisonTab isLoading={false} schoolComparison={mockSchoolComparison} onExport={vi.fn()} />);
    expect(screen.getByText('Sunrise Academy')).toBeTruthy();
    expect(screen.getByText('Pro')).toBeTruthy();
  });

  it('renders Export button', () => {
    wrap(<ComparisonTab isLoading={false} schoolComparison={mockSchoolComparison} onExport={vi.fn()} />);
    expect(screen.getByText('Export')).toBeTruthy();
  });
});

describe('AggregatedTab', () => {
  const dateRange = { start: '2026-01-01', end: '2026-04-11' };

  it('clicking Export Report calls onExport exactly once', () => {
    const onExport = vi.fn();
    wrap(<AggregatedTab isLoading={false} aggregatedReport={mockAggregatedReport} dateRange={dateRange} onExport={onExport} />);
    expect(onExport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Export Report/ }));
    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it('renders stat cards', () => {
    wrap(<AggregatedTab isLoading={false} aggregatedReport={mockAggregatedReport} dateRange={dateRange} onExport={vi.fn()} />);
    expect(screen.getByText('Total Schools')).toBeTruthy();
    expect(screen.getByText('Total Students')).toBeTruthy();
    expect(screen.getByText('Total Revenue')).toBeTruthy();
    expect(screen.getByText('Avg Collection Rate')).toBeTruthy();
  });

  it('renders Enrollment Trend card', () => {
    wrap(<AggregatedTab isLoading={false} aggregatedReport={mockAggregatedReport} dateRange={dateRange} onExport={vi.fn()} />);
    expect(screen.getByText('Enrollment Trend')).toBeTruthy();
  });

  it('renders Network Summary card', () => {
    wrap(<AggregatedTab isLoading={false} aggregatedReport={mockAggregatedReport} dateRange={dateRange} onExport={vi.fn()} />);
    expect(screen.getByText('Network Summary')).toBeTruthy();
  });

  it('INV-TIME-001: renders the report range as calendar labels, never parsed instants', () => {
    formatDbDateMock.mockClear();
    wrap(<AggregatedTab isLoading={false} aggregatedReport={mockAggregatedReport} dateRange={dateRange} onExport={vi.fn()} />);

    expect(screen.getByText('calendar:2026-01-01 - calendar:2026-04-11')).toBeTruthy();
    expect(formatDbDateMock).toHaveBeenNthCalledWith(1, dateRange.start, 'MMM d', '');
    expect(formatDbDateMock).toHaveBeenNthCalledWith(2, dateRange.end, 'MMM d, yyyy', '');
  });

  it('does not invent KES when the aggregate omits its denomination', () => {
    wrap(
      <AggregatedTab
        isLoading={false}
        aggregatedReport={{ ...mockAggregatedReport, currency: null }}
        dateRange={dateRange}
        onExport={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Currency unavailable')).toHaveLength(3);
    expect(document.body.textContent).not.toContain('KES');
  });
});

describe('ResourcesTab', () => {
  it('while loading shows a progress indicator and neither rows nor the empty message', () => {
    wrap(<ResourcesTab resourcesLoading={true} sharedResources={mockResources} schools={mockSchools} />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByText('Math Syllabus')).toBeNull();
    expect(screen.queryByText('No shared resources found')).toBeNull();
  });

  it('shows empty state when no resources', () => {
    wrap(<ResourcesTab resourcesLoading={false} sharedResources={[]} schools={[]} />);
    expect(screen.getByText('No shared resources found')).toBeTruthy();
  });

  it('renders resource rows when data provided', () => {
    wrap(<ResourcesTab resourcesLoading={false} sharedResources={mockResources} schools={mockSchools} />);
    expect(screen.getByText('Math Syllabus')).toBeTruthy();
    expect(screen.getByText('syllabus')).toBeTruthy();
  });

  it('renders Shared Resources heading', () => {
    wrap(<ResourcesTab resourcesLoading={false} sharedResources={mockResources} schools={mockSchools} />);
    expect(screen.getByText('Shared Resources')).toBeTruthy();
  });
});
