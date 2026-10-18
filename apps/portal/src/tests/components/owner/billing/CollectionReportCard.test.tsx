import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('recharts', () => ({
  BarChart: ({ children }: any) => <div data-testid="barchart">{children}</div>,
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="xaxis" />,
  YAxis: () => <div data-testid="yaxis" />,
  CartesianGrid: () => <div data-testid="cartesiangrid" />,
  Tooltip: () => <div data-testid="tooltip" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsivecontainer">{children}</div>,
  Legend: () => <div data-testid="legend" />,
}));

vi.mock('@/lib/chart-colors', () => ({
  getChartColor: (key: string) => '#000000',
  CHART_COLORS: { info: '#000', success: '#000', unknown: '#000' },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { CollectionReportCard } from '@/components/owner/billing/CollectionReportCard';
import { BillingInvoice } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockInvoices: Array<BillingInvoice & { currency: string }> = [
  {
    id: 'inv1',
    tenant_id: 't1',
    amount: 8000,
    currency: 'GHS',
    status: 'paid',
    due_date: new Date().toISOString(),
    paid_date: new Date().toISOString(),
  } as unknown as BillingInvoice & { currency: string },
  {
    id: 'inv2',
    tenant_id: 't1',
    amount: 2000,
    currency: 'GHS',
    status: 'pending',
    due_date: new Date().toISOString(),
    paid_date: null,
  } as unknown as BillingInvoice & { currency: string },
];

describe('CollectionReportCard', () => {
  it('renders without crashing with no invoices', () => {
    const { container } = wrap(<CollectionReportCard />);
    expect(container).toBeTruthy();
  });

  it('renders with empty invoices array', () => {
    const { container } = wrap(<CollectionReportCard invoices={[]} />);
    expect(container).toBeTruthy();
  });

  it('displays the card title', () => {
    const { getByText } = wrap(<CollectionReportCard />);
    expect(getByText('Collection Report')).toBeTruthy();
  });

  it('shows total invoiced metric', () => {
    const { getByText } = wrap(<CollectionReportCard />);
    expect(getByText('Total Invoiced')).toBeTruthy();
  });

  it('shows total collected metric', () => {
    const { getByText } = wrap(<CollectionReportCard />);
    expect(getByText('Total Collected')).toBeTruthy();
  });

  it('shows collection rate metric', () => {
    const { getByText } = wrap(<CollectionReportCard />);
    expect(getByText('Collection Rate')).toBeTruthy();
  });

  it('renders with invoice data', () => {
    const { container } = wrap(<CollectionReportCard invoices={mockInvoices} />);
    expect(container).toBeTruthy();
  });

  it('renders subscription aggregates in the invoice rows currency', () => {
    const { getByText, queryByText } = wrap(<CollectionReportCard invoices={mockInvoices} />);
    expect(getByText('GH₵ 10,000')).toBeTruthy();
    expect(getByText('GH₵ 8,000')).toBeTruthy();
    expect(queryByText(/KES 10,000/)).toBeNull();
  });

  it('renders the bar chart', () => {
    const { getByTestId } = wrap(<CollectionReportCard />);
    expect(getByTestId('barchart')).toBeTruthy();
  });

  it('shows monthly collection rates label', () => {
    const { getByText } = wrap(<CollectionReportCard />);
    expect(getByText('Monthly Collection Rates')).toBeTruthy();
  });

  it('shows 0.0% collection rate with no invoices', () => {
    const { getAllByText } = wrap(<CollectionReportCard invoices={[]} />);
    const rateElements = getAllByText('0.0%');
    expect(rateElements.length).toBeGreaterThan(0);
  });
});
