/**
 * INV-TRUTH-001 regression guard for the Network Analytics UI.
 *
 * A failed aggregated read used to render as "Total Revenue KES 0.00 /
 * Avg Collection Rate 0% / Avg Attendance Rate 0% / Avg GPA 0.00" — visually
 * identical to a real measurement — and the Export button wrote those zeros
 * into a board-ready workbook. The failure state must now be structurally
 * distinct, and export must refuse to run.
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

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, format: (_d: unknown, _fmt: string) => 'Jan 1' };
});

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number) => `KES ${amount.toLocaleString()}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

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

vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span {...p}>{children}</span> }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  TabsTrigger: ({ children, value, ...p }: any) => <button data-value={value} {...p}>{children}</button>,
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
vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, type, ...p }: any) => <input onChange={onChange} value={value ?? ''} type={type} {...p} />,
}));

import { AggregatedTab, ComparisonTab, ResourcesTab } from '@/pages/owner/NetworkAnalyticsTabs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const dateRange = { start: '2026-01-01', end: '2026-04-11' };
const readFailure = new Error('Network Error');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AggregatedTab — a failed read is not a zero report', () => {
  it('renders a retry banner instead of zero-valued metric cards', () => {
    wrap(
      <AggregatedTab isLoading={false} aggregatedReport={undefined} dateRange={dateRange} onExport={vi.fn()} error={readFailure} onRetry={vi.fn()} />
    );

    expect(screen.getByText(/could not be loaded/i)).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
    // None of the fabricated figures may appear.
    expect(screen.queryByText('Total Revenue')).toBeNull();
    expect(screen.queryByText('Avg Collection Rate')).toBeNull();
    expect(screen.queryByText('Network Summary')).toBeNull();
    expect(screen.queryByText('KES 0')).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('0.00')).toBeNull();
  });

  it('invokes onRetry when the operator retries', () => {
    const onRetry = vi.fn();
    wrap(
      <AggregatedTab isLoading={false} aggregatedReport={undefined} dateRange={dateRange} onExport={vi.fn()} error={readFailure} onRetry={onRetry} />
    );
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows an explicit "no report" state rather than zeros when no report exists', () => {
    wrap(
      <AggregatedTab isLoading={false} aggregatedReport={undefined} dateRange={dateRange} onExport={vi.fn()} />
    );
    expect(screen.getByText(/No aggregated report/i)).toBeTruthy();
    expect(screen.queryByText('Total Revenue')).toBeNull();
  });

  it('still renders real figures when the report loaded', () => {
    wrap(
      <AggregatedTab
        isLoading={false}
        aggregatedReport={{
          total_schools: 3, total_students: 900, total_revenue: '4500000.00',
          avg_collection_rate: 82, total_staff: 75, avg_attendance_rate: 91, avg_gpa: 3.4,
          enrollment_trend: [{ month: 'Jan', count: 300 }], revenue_trend: [{ month: 'Jan', amount: '1500000.00' }],
        }}
        dateRange={dateRange}
        onExport={vi.fn()}
      />
    );
    expect(screen.getByText('Total Revenue')).toBeTruthy();
    expect(screen.getByText('Network Summary')).toBeTruthy();
    expect(screen.getByText('82%')).toBeTruthy();
  });
});

describe('ComparisonTab / ResourcesTab — failed reads are not empty results', () => {
  it('ComparisonTab renders a retry banner and disables Export', () => {
    wrap(<ComparisonTab isLoading={false} schoolComparison={undefined} onExport={vi.fn()} error={readFailure} onRetry={vi.fn()} />);
    expect(screen.getByText(/NOT an empty network/i)).toBeTruthy();
    expect((screen.getByText('Export').closest('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('ResourcesTab does not claim "No shared resources found" for a failed read', () => {
    wrap(<ResourcesTab resourcesLoading={false} sharedResources={undefined} schools={[]} error={readFailure} onRetry={vi.fn()} />);
    expect(screen.queryByText('No shared resources found')).toBeNull();
    expect(screen.getByText(/NOT confirmation that nothing is shared/i)).toBeTruthy();
  });
});
