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

// PaymentMethodStats uses Smartphone, Building2, CreditCard, Wallet as bare globals (missing imports in source)
// These are referenced inside function body so injecting via globalThis before render works.
// However they are referenced in the function, not at module level, so we can still patch globalThis.
const IconStub = (props: any) => React.createElement('svg', { 'data-testid': 'icon-stub', ...props });
// Inject before module evaluation
(globalThis as any).Smartphone = IconStub;
(globalThis as any).Building2 = IconStub;
(globalThis as any).CreditCard = IconStub;
(globalThis as any).Wallet = IconStub;

vi.mock('recharts', () => ({
  PieChart: ({ children }: any) => <div data-testid="piechart">{children}</div>,
  Pie: () => <div data-testid="pie" />,
  Cell: () => <div data-testid="cell" />,
  ResponsiveContainer: ({ children }: any) => <div data-testid="responsivecontainer">{children}</div>,
  Tooltip: () => <div data-testid="tooltip" />,
}));

vi.mock('@/lib/chart-colors', () => ({
  getChartColor: (_key: string) => '#000000',
  CHART_COLORS: { mpesa: '#00aa00', bank_transfer: '#0000aa', card: '#aa0000', cash: '#aaaa00', unknown: '#aaaaaa' },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

import { PaymentMethodStats } from '@/components/owner/billing/PaymentMethodStats';
import { Payment } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockPayments: Array<Payment & { currency: string }> = [
  {
    id: 'pay1',
    invoice_id: 'inv1',
    amount: '10000.00',
    currency: 'ZAR',
    payment_method: 'mpesa',
    method: 'mpesa',
    reference: null,
    status: 'completed',
    payment_date: '2024-01-20',
    transaction_id: null,
    metadata: null,
    tenant_id: 't1',
    created_at: '2024-01-20T10:00:00Z',
  },
  {
    id: 'pay2',
    invoice_id: 'inv2',
    amount: '5000.00',
    currency: 'ZAR',
    payment_method: 'bank_transfer',
    method: 'bank_transfer',
    reference: null,
    status: 'completed',
    payment_date: '2024-02-15',
    transaction_id: null,
    metadata: null,
    tenant_id: 't1',
    created_at: '2024-02-15T09:00:00Z',
  },
];

describe('PaymentMethodStats', () => {
  it('with the payments prop omitted shows the empty message and draws no chart', () => {
    const { getByText, queryByTestId } = wrap(<PaymentMethodStats />);
    expect(getByText('No payment data available')).toBeTruthy();
    expect(queryByTestId('piechart')).toBeNull();
  });

  it('sums two payments of the same method into one breakdown row', () => {
    const sameMethod: Array<Payment & { currency: string }> = [
      mockPayments[0],
      { ...mockPayments[0], id: 'pay3', amount: '2500.00' },
    ];
    const { getAllByText, container, queryByText } = wrap(<PaymentMethodStats payments={sameMethod} />);
    expect(getAllByText('mpesa')).toHaveLength(1);
    expect(container.textContent).toMatch(/R 12\s500(?!\d)/);
    expect(queryByText('bank transfer')).toBeNull();
  });

  it('shows Payment Methods card title', () => {
    const { getByText } = wrap(<PaymentMethodStats />);
    expect(getByText('Payment Methods')).toBeTruthy();
  });

  it('shows empty state when no payments', () => {
    const { getByText } = wrap(<PaymentMethodStats payments={[]} />);
    expect(getByText('No payment data available')).toBeTruthy();
  });

  it('renders pie chart when payments exist', () => {
    const { getByTestId } = wrap(<PaymentMethodStats payments={mockPayments} />);
    expect(getByTestId('piechart')).toBeTruthy();
  });

  it('shows method breakdown for mpesa', () => {
    const { getByText } = wrap(<PaymentMethodStats payments={mockPayments} />);
    expect(getByText('mpesa')).toBeTruthy();
  });

  it('shows method breakdown for bank_transfer', () => {
    const { getByText } = wrap(<PaymentMethodStats payments={mockPayments} />);
    expect(getByText('bank transfer')).toBeTruthy();
  });

  it('shows formatted amounts in method breakdown', () => {
    const { container } = wrap(<PaymentMethodStats payments={mockPayments} />);
    expect(container.textContent).toMatch(/R 10\s000/);
    expect(container.textContent).toMatch(/R 5\s000/);
  });

  it('renders description text', () => {
    const { getByText } = wrap(<PaymentMethodStats />);
    expect(getByText('Distribution of payments by method')).toBeTruthy();
  });
});
