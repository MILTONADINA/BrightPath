import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  PieChart: ({ children }: any) => <div data-testid="pie-chart">{children}</div>,
  Pie: () => <div data-testid="pie" />,
  Cell: () => <div data-testid="cell" />,
  Legend: () => <div data-testid="legend" />,
}));

vi.mock('@/lib/chart-colors', () => ({
  getChartColor: vi.fn((key: string) => `#color-${key}`),
}));

vi.mock('@/lib/array-utils', () => ({
  countByPredicates: vi.fn((arr: any[], predicates: Record<string, (item: any) => boolean>) => {
    const result: Record<string, number> = {};
    for (const [key, pred] of Object.entries(predicates)) {
      result[key] = arr.filter(pred).length;
    }
    return result;
  }),
}));

vi.mock('@/types/common', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

import { BillingAnalyticsCard } from '@/components/owner/billing/BillingAnalyticsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// The card's own invoice shape: a partial BillingInvoice DTO plus currency.
const sampleInvoices: React.ComponentProps<typeof BillingAnalyticsCard>['invoices'] = [
  {
    id: 'inv-1',
    tenant_id: 't1',
    invoice_number: 'INV-001',
    status: 'paid',
    total_amount: '50000.00',
    paid_amount: '50000.00',
    currency: 'UGX',
    billing_period_start: '2026-01-01',
    billing_period_end: '2026-01-31',
    due_date: '2026-01-15',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'inv-2',
    tenant_id: 't1',
    invoice_number: 'INV-002',
    status: 'pending',
    total_amount: '45000.00',
    paid_amount: '0.00',
    currency: 'UGX',
    billing_period_start: '2026-02-01',
    billing_period_end: '2026-02-28',
    due_date: '2026-02-15',
    created_at: '2026-02-01T00:00:00Z',
  },
  {
    id: 'inv-3',
    tenant_id: 't1',
    invoice_number: 'INV-003',
    status: 'overdue',
    total_amount: '40000.00',
    paid_amount: '10000.00',
    currency: 'UGX',
    billing_period_start: '2026-03-01',
    billing_period_end: '2026-03-31',
    due_date: '2026-03-15',
    created_at: '2026-03-01T00:00:00Z',
  },
];

describe('BillingAnalyticsCard', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  // The former "renders without crashing" body for sampleInvoices was deleted as a
  // duplicate of 'shows total revenue from paid invoices' (same props, real assertions).
  it('shows zero invoices and zero overdue when there are no invoices', () => {
    wrap(<BillingAnalyticsCard invoices={[]} />);
    const totalCard = screen.getByText('Total Invoices').closest('[data-testid="card"]');
    const overdueCard = screen.getByText('Overdue').closest('[data-testid="card"]');
    expect(totalCard?.textContent).toContain('0All time');
    expect(overdueCard?.textContent).toContain('0Requires attention');
  });

  it('shows Total Revenue card title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Total Revenue')).toBeTruthy();
  });

  it('shows Outstanding card title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Outstanding')).toBeTruthy();
  });

  it('shows Total Invoices card title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Total Invoices')).toBeTruthy();
  });

  it('shows Overdue card title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Overdue')).toBeTruthy();
  });

  it('shows Revenue Trend chart title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Revenue Trend')).toBeTruthy();
  });

  it('shows Invoice Status chart title', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Invoice Status')).toBeTruthy();
  });

  it('renders BarChart component', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByTestId('bar-chart')).toBeTruthy();
  });

  it('renders PieChart component', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByTestId('pie-chart')).toBeTruthy();
  });

  it('shows total revenue from paid invoices', () => {
    // totalRevenue = sum of all paid_amount: 50000 + 0 + 10000 = 60000
    const { container } = wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(container.textContent).toContain('60,000');
  });

  it('renders subscription totals in the invoice rows currency', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('USh 60,000')).toBeTruthy();
    expect(screen.queryByText(/KES 60,000/)).toBeNull();
  });

  it('does not stamp a denomination on a mixed-currency aggregate', () => {
    const mixedInvoices = [
      ...sampleInvoices.slice(0, 2),
      { ...sampleInvoices[2], currency: 'USD' },
    ];
    wrap(<BillingAnalyticsCard invoices={mixedInvoices} />);
    expect(screen.getAllByText('Mixed currencies').length).toBeGreaterThan(0);
  });

  it('shows total invoice count', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('3')).toBeTruthy();
  });

  it('shows From paid invoices note', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText(/From paid invoices/)).toBeTruthy();
  });

  it('shows Unpaid balance note', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Unpaid balance')).toBeTruthy();
  });

  it('shows All time note for total invoices', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('All time')).toBeTruthy();
  });

  it('shows Requires attention note for overdue', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    expect(screen.getByText('Requires attention')).toBeTruthy();
  });

  it('renders responsive containers', () => {
    wrap(<BillingAnalyticsCard invoices={sampleInvoices} />);
    const containers = screen.getAllByTestId('responsive-container');
    expect(containers.length).toBe(2);
  });
});
