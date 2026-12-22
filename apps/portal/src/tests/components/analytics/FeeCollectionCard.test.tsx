import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const wire = vi.hoisted(() => ({ data: null as any, isLoading: false, error: null as Error | null }));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useFeeCollection: () => ({ data: wire.data, isLoading: wire.isLoading, error: wire.error, refetch: vi.fn() }),
}));

// Honours the real signature: (amount, currency = "KES"). The old stub was
// `formatCurrency: vi.fn()`, which returned UNDEFINED — no assertion about a
// rendered amount, let alone its unit, was possible.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: unknown, currency = 'KES') => `${currency} ${amount}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

// The tenant's own formatter, used only when the server names no currency.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    formatCurrency: (amount: unknown) => `TENANT ${amount}`,
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

import { FeeCollectionCard } from '@/components/analytics/FeeCollectionCard';
import { feeCollectionSeries } from '@/components/analytics/fee-collection-series';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const collection = (over: Record<string, unknown> = {}) => ({
  totalInvoiced: '500000.00',
  currency: 'NGN',
  collectionRate: 62.5,
  statusBreakdown: { paid: '312500.00', pending: '100000.00', overdue: '87500.00' },
  ...over,
});

beforeEach(() => {
  wire.data = collection();
  wire.isLoading = false;
  wire.error = null;
});

describe('FeeCollectionCard', () => {
  it('shows the titled 62.5% collection rate for loaded data', () => {
    const { getByText } = wrap(<FeeCollectionCard />);
    expect(getByText('Fee Collection Analysis')).toBeTruthy();
    expect(getByText('62.5%')).toBeTruthy();
  });

  it('shows a skeleton and no figures while loading', () => {
    wire.isLoading = true;
    wire.data = undefined;
    const { getByTestId, queryByText } = wrap(<FeeCollectionCard />);
    expect(getByTestId('skeleton')).toBeTruthy();
    expect(queryByText('62.5%')).toBeNull();
  });

  it('shows the no-data state when the server returns no collection', () => {
    wire.data = null;
    const { getByText } = wrap(<FeeCollectionCard />);
    expect(getByText('No collection data available')).toBeTruthy();
    expect(getByText('Start generating invoices to see collection analytics.')).toBeTruthy();
  });
  /**
   * The server NAMES the unit: finance-analytics.service returns
   * `{ currency: s.currency, ... }` from resolveTenantCurrency, and the rows
   * really are narrowed to it (sameCurrencyWhere). The hook discarded it and
   * this card called the one-argument formatCurrency, whose default is KES —
   * so every school on the platform read "KSh".
   */
  it("REGRESSION: labels the total in the currency the SERVER stated", () => {
    const { getByText, queryByText } = wrap(<FeeCollectionCard />);
    expect(getByText('NGN 500000.00')).toBeTruthy();
    expect(queryByText('KES 500000.00')).toBeNull();
  });

  it('falls back to the TENANT formatter, never a hard-coded unit', () => {
    wire.data = collection({ currency: null });
    const { getByText, queryByText } = wrap(<FeeCollectionCard />);
    expect(getByText('TENANT 500000.00')).toBeTruthy();
    expect(queryByText('KES 500000.00')).toBeNull();
  });

  /**
   * The Overdue bar was the literal 0 while `pending` held every unpaid
   * shilling, past due or not — so a school whose debt was entirely overdue
   * saw a destructive-coloured bar at zero. The series is asserted through
   * feeCollectionSeries because Recharts renders nothing measurable in jsdom:
   * an assertion against the rendered chart would pass either way.
   */
  it('REGRESSION: plots the real overdue figure, not a zero literal', () => {
    const series = feeCollectionSeries({ paid: '312500.00', pending: '100000.00', overdue: '87500.00' });
    expect(series.map((s) => s.name)).toEqual(['Paid', 'Pending', 'Overdue']);
    expect(series.find((s) => s.name === 'Overdue')?.value).toBe(87500);
    expect(series.find((s) => s.name === 'Pending')?.value).toBe(100000);
  });

  it('OMITS the overdue series when the server could not state it', () => {
    const series = feeCollectionSeries({ paid: '1.00', pending: '2.00', overdue: null });
    expect(series.map((s) => s.name)).toEqual(['Paid', 'Pending']);
  });

  it('still plots a genuine zero when the server measured one', () => {
    // 0 and "unknown" are different answers and must render differently.
    const series = feeCollectionSeries({ paid: '1.00', pending: '2.00', overdue: '0.00' });
    expect(series.map((s) => s.name)).toContain('Overdue');
    expect(series.find((s) => s.name === 'Overdue')?.value).toBe(0);
  });

  it('keeps an unsafe-cent amount exact until the chart boundary', () => {
    const series = feeCollectionSeries({
      paid: '90071992547409.92',
      pending: '0.00',
      overdue: null,
    });
    expect(series.find((s) => s.name === 'Paid')?.value).toBeNull();
  });

  it('renders a retryable failure instead of claiming there are no invoices', () => {
    wire.data = undefined;
    wire.error = new Error('collection unavailable');
    wrap(<FeeCollectionCard />);
    expect(screen.getByText('Fee collection unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No collection data available')).toBeNull();
  });

});
