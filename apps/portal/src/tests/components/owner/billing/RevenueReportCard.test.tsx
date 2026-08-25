import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'owner' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="card-header" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="card-description" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, defaultValue }: any) => <div data-testid="tabs" data-default={defaultValue}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('recharts', () => ({
  LineChart: ({ children, data }: any) => <div data-testid="line-chart" data-series={JSON.stringify(data)}>{children}</div>,
  BarChart: ({ children }: any) => <div data-testid="bar-chart">{children}</div>,
  Line: () => <div data-testid="line" />,
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  CartesianGrid: () => <div data-testid="cartesian-grid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsive-container">{children}</div>,
  Legend: () => <div data-testid="legend" />,
}));

import { RevenueReportCard } from '@/components/owner/billing/RevenueReportCard';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const paidInvoice = (id: string, amount: number, daysAgo = 0): any => ({
  id,
  status: 'paid',
  total_amount: amount,
  paid_amount: amount,
  currency: 'GHS',
  paid_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
  billing_period_start: '2024-01-01T00:00:00Z',
  billing_period_end: '2024-01-31T00:00:00Z',
  issued_at: new Date(Date.now() - (daysAgo + 5) * 86400000).toISOString(),
  created_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
});

describe('RevenueReportCard', () => {
  it('renders without crashing (empty invoices)', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    // RevenueReportCard renders nested cards for the 4 metric cards
    expect(screen.getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('shows Revenue Analytics title', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('Revenue Analytics')).toBeTruthy();
  });

  it('shows detailed revenue metrics description', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText(/Detailed revenue metrics/i)).toBeTruthy();
  });

  it('shows MRR metric card', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('MRR')).toBeTruthy();
  });

  it('shows Total Revenue metric card', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('Total Revenue')).toBeTruthy();
  });

  it('shows Collection Rate metric card', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('Collection Rate')).toBeTruthy();
  });

  it('shows Avg Collection Time metric card', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('Avg Collection Time')).toBeTruthy();
  });

  it('shows Revenue Trend tab', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByTestId('tab-trend')).toBeTruthy();
  });

  it('shows Invoice Volume tab', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByTestId('tab-volume')).toBeTruthy();
  });

  it('renders chart for trend tab content', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByTestId('tab-content-trend')).toBeTruthy();
  });

  it('renders bar chart for volume tab content', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByTestId('tab-content-volume')).toBeTruthy();
  });

  it('computes 0% collection rate with no invoices', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText('0.0%')).toBeTruthy();
  });

  it('renders with paid invoices data', () => {
    const invoices = [paidInvoice('i1', 10000, 10), paidInvoice('i2', 12000, 5)];
    render(wrap(<RevenueReportCard invoices={invoices} />));
    expect(screen.getByText('Revenue Analytics')).toBeTruthy();
  });

  it('shows the invoice rows currency in the collection breakdown', () => {
    render(wrap(<RevenueReportCard invoices={[paidInvoice('i1', 10000)]} />));
    expect(screen.getAllByText(/GH₵/).length).toBeGreaterThan(0);
  });

  it('shows days label for avg collection time', () => {
    render(wrap(<RevenueReportCard invoices={[]} />));
    expect(screen.getByText(/days/)).toBeTruthy();
  });

  // LOCKING TEST: /finance/subscription-invoices returns { amount, status, paid_date }
  // with NO total_amount/paid_amount. The card must read `amount` and never render NaN.
  it('renders finite numbers (never NaN) for real subscription-invoice shape', () => {
    const subscriptionInvoices: any[] = [
      { id: 's1', tenant_id: 't1', amount: 10000, currency: 'GHS', status: 'paid', due_date: '2024-02-01', paid_date: '2024-01-28' },
      { id: 's2', tenant_id: 't1', amount: 5000, currency: 'GHS', status: 'pending', due_date: '2024-03-01' },
    ];
    const { container } = render(wrap(<RevenueReportCard invoices={subscriptionInvoices} />));
    expect(container.textContent).not.toMatch(/NaN/);
    // Total invoiced = 15000, collected = 10000 (paid only) → 66.7% collection rate
    expect(screen.getByText('66.7%')).toBeTruthy();
    // Collected total appears formatted (10,000), proving `amount` was summed not undefined
    expect(screen.getAllByText(/10,000/).length).toBeGreaterThan(0);
  });

  it('sorts reverse-arrival subscription invoices before selecting current MRR', () => {
    const invoices: any[] = [
      { id: 'mar', amount: 200, currency: 'GHS', status: 'paid', paid_date: '2026-03-10T00:00:00Z' },
      { id: 'feb', amount: 150, currency: 'GHS', status: 'paid', paid_date: '2026-02-10T00:00:00Z' },
      { id: 'jan', amount: 100, currency: 'GHS', status: 'paid', paid_date: '2026-01-10T00:00:00Z' },
    ];
    render(wrap(<RevenueReportCard invoices={invoices} />));

    const series = JSON.parse(screen.getByTestId('line-chart').getAttribute('data-series') || '[]');
    expect(series.map((row: { key: string }) => row.key)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(screen.getByText('+33.3% from last month')).toBeTruthy();
    expect(screen.getAllByText(/GH₵ 200/).length).toBeGreaterThan(0);
  });
});
