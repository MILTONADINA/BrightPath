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

vi.mock('@/lib/utils', () => ({
  // Honour the code. A stub that hard-codes KES cannot see the card discarding
  // the currency the server named — which is exactly what it was doing.
  formatCurrency: (val: number, code = 'KES') =>
    `${code} ${val.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

import { FinanceMetricsCards } from '@/pages/finance/FinanceMetricsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  currency: 'KES' as string | null,
  totalCollected: '100000.00',
  totalPending: '20000.00',
  pendingCount: 5,
  collectionRate: 83.3,
  totalInvoiced: '120000.00',
};

describe('FinanceMetricsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FinanceMetricsCards {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders four metric cards', () => {
    const { getAllByTestId } = wrap(<FinanceMetricsCards {...defaultProps} />);
    expect(getAllByTestId('card').length).toBe(4);
  });

  it('renders with zero values', () => {
    const { container } = wrap(
      <FinanceMetricsCards
        currency="KES"
        totalCollected="0.00"
        totalPending="0.00"
        pendingCount={0}
        collectionRate={0}
        totalInvoiced="0.00"
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders collection rate formatted', () => {
    const { container } = wrap(<FinanceMetricsCards {...defaultProps} />);
    expect(container.textContent).toContain('83.3%');
  });

  it('renders pending count', () => {
    const { container } = wrap(<FinanceMetricsCards {...defaultProps} />);
    expect(container.textContent).toContain('5');
  });

  // /finance/summary narrows its aggregate to ONE currency and returns which;
  // the card discarded it and formatted every total with formatCurrency's KES
  // default, so a Nigerian school's naira totals were labelled "KSh".
  describe('REGRESSION: labels the unit the server named', () => {
    it('renders a naira tenant in naira', () => {
      const { container } = wrap(
        <FinanceMetricsCards {...defaultProps} currency="NGN" />,
      );
      expect(container.textContent).toContain('NGN 100000.00');
      expect(container.textContent).not.toContain('KES 100000.00');
    });

    it('does not invent KES when the server named no currency', () => {
      const { container } = wrap(
        <FinanceMetricsCards {...defaultProps} currency={null} />,
      );
      // formatFeeAggregate says so plainly instead of guessing a symbol.
      expect(container.textContent).toContain('Currency unavailable');
      expect(container.textContent).not.toContain('KES 100000.00');
    });
  });
});
