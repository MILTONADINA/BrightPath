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

// Honours the real signature: (amount, currency = "KES"). The old stub took
// ONE argument and hard-coded the very literal this card was wrong about, so a
// discarded currency was unobservable here by construction.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: unknown, currency = 'KES') => `${currency} ${n}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

// The tenant's own formatter, used only when the server names no currency.
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ formatCurrency: (n: unknown) => `TENANT ${n}` }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: (props: any) => <div data-testid="skeleton" {...props} />
}));

const useFeeCollectionMock = vi.fn();

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useFeeCollection: () => useFeeCollectionMock(),
}));

import { InvoiceSummaryCard } from '@/components/analytics/InvoiceSummaryCard';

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

  const showing = (over: Record<string, unknown> = {}) =>
  useFeeCollectionMock.mockReturnValue({
    data: collection(over),
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });

describe('InvoiceSummaryCard', () => {
  beforeEach(() => {
    useFeeCollectionMock.mockReset();
  });

  it('renders a loading skeleton while fetching', () => {
    useFeeCollectionMock.mockReturnValue({ data: undefined, isLoading: true, error: null, refetch: vi.fn() });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByTestId('skeleton')).toBeTruthy();
  });

  it('renders an empty state when there is no collection data', () => {
    useFeeCollectionMock.mockReturnValue({ data: null, isLoading: false, error: null, refetch: vi.fn() });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByText(/Start generating invoices/i)).toBeTruthy();
  });

  it('renders real tenant-scoped status amounts (no fabricated figures)', () => {
    useFeeCollectionMock.mockReturnValue({
      data: {
        totalInvoiced: '1000.00',
        // The endpoint states the unit it narrowed the aggregate to; the
        // fixture says so because the wire does.
        currency: 'KES',
        collectionRate: 60,
        statusBreakdown: { paid: '600.00', pending: '400.00', overdue: '0.00' },
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByText('Paid')).toBeTruthy();
    expect(screen.getByText('KES 600.00')).toBeTruthy();
    expect(screen.getByText('KES 400.00')).toBeTruthy();
    // The old hardcoded figures must be gone.
    expect(screen.queryByText('KES 890000')).toBeNull();
    expect(screen.queryByText(/234 invoices/)).toBeNull();
  });
  it("REGRESSION: labels each row in the currency the SERVER stated", () => {
    showing();
    const { getByText, queryByText } = wrap(<InvoiceSummaryCard />);
    expect(getByText('NGN 312500.00')).toBeTruthy();
    expect(getByText('NGN 87500.00')).toBeTruthy();
    expect(queryByText('KES 312500.00')).toBeNull();
  });

  it('falls back to the TENANT formatter when the server names none', () => {
    showing({ currency: null });
    const { getByText } = wrap(<InvoiceSummaryCard />);
    expect(getByText('TENANT 312500.00')).toBeTruthy();
  });

  it('omits the Overdue row rather than showing an unmeasured zero', () => {
    showing({ statusBreakdown: { paid: '1.00', pending: '2.00', overdue: null } });
    const { queryByText } = wrap(<InvoiceSummaryCard />);
    expect(queryByText('Overdue')).toBeNull();
  });

  it('renders a failure instead of the new-tenant empty state', () => {
    useFeeCollectionMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('invoice summary failed'),
      refetch: vi.fn(),
    });
    wrap(<InvoiceSummaryCard />);
    expect(screen.getByText('Invoice summary unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/Start generating invoices/i)).toBeNull();
  });
});
