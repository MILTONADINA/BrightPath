import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { PaymentGateway, PaymentTransaction } from '@/lib/api/financial';

type Aggregate = { currency: string; amount: string; count: number };

const st = vi.hoisted(() => ({
  gateways: undefined as PaymentGateway[] | undefined,
  gwLoading: false,
  gwError: null as Error | null,
  refetchGateways: vi.fn(() => Promise.resolve()),
  toggleGateway: vi.fn(),
  transactions: undefined as PaymentTransaction[] | undefined,
  settledAggregates: undefined as Aggregate[] | undefined,
  total: undefined as number | undefined,
  txLoading: false,
  txError: null as Error | null,
  refetchTransactions: vi.fn(() => Promise.resolve()),
}));

vi.mock('@/hooks/usePaymentGateways', () => ({
  usePaymentGateways: () => ({
    gateways: st.gateways,
    isLoading: st.gwLoading,
    error: st.gwError,
    refetch: st.refetchGateways,
    toggleGateway: st.toggleGateway,
  }),
  usePaymentTransactions: () => ({
    transactions: st.transactions,
    settledAggregates: st.settledAggregates,
    total: st.total,
    isLoading: st.txLoading,
    error: st.txError,
    refetch: st.refetchTransactions,
  }),
}));

import PaymentGatewaysPage from '@/pages/finance/PaymentGatewaysPage';

function gateway(over: Partial<PaymentGateway>): PaymentGateway {
  return {
    id: 'g-1', name: 'G', provider: 'mpesa', type: 'mpesa', is_configured: true,
    is_enabled: true, is_active: true, is_test_mode: false, created_at: '2026-02-03T00:00:00Z', ...over,
  };
}
const mpesa = gateway({ id: 'g-mpesa', provider: 'mpesa', is_active: true, is_test_mode: false });
const stripe = gateway({ id: 'g-stripe', provider: 'stripe', type: 'stripe', is_active: false, is_enabled: false, is_test_mode: true });
const paystack = gateway({ id: 'g-paystack', provider: 'paystack', is_active: true });
const tx: PaymentTransaction = { id: 't-1', tenant_id: 't1', amount: '2500.00', currency: 'KES', status: 'completed', payment_method: 'mpesa', created_at: '2026-03-04T09:15:00Z' };

function renderPage() {
  return render(<MemoryRouter><PaymentGatewaysPage /></MemoryRouter>);
}

function statValue(title: string): HTMLElement {
  const heading = screen.getAllByText(title).find((el) => el.tagName !== 'TH');
  const value = heading?.parentElement?.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`no stat ${title}`);
  return value;
}

function gatewayRow(provider: string): HTMLElement {
  const row = screen.getByText(provider).closest('tr');
  if (!row) throw new Error(`no row for ${provider}`);
  return row;
}

// Dates are shown in the reader's local time: pin it so the expected day does not depend on the machine.
const originalTimezone = process.env.TZ;
beforeAll(() => { process.env.TZ = 'UTC'; });
afterAll(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

beforeEach(() => {
  st.gateways = [mpesa, stripe];
  st.gwLoading = false;
  st.gwError = null;
  st.transactions = [tx];
  st.settledAggregates = [{ currency: 'KES', amount: '2500.00', count: 1 }];
  st.total = 1;
  st.txLoading = false;
  st.txError = null;
  st.refetchGateways.mockClear();
  st.refetchTransactions.mockClear();
  st.toggleGateway.mockReset();
});

describe('PaymentGatewaysPage', () => {
  it('shows only a spinner while either gateways or transactions load', () => {
    st.txLoading = true;
    renderPage();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('Recent Transactions')).toBeNull();
  });

  it('on a transactions read failure shows the error state and its retry re-reads both sources', () => {
    st.txError = new Error('transactions failed');
    renderPage();
    expect(screen.queryByText('Recent Transactions')).toBeNull();
    expect(screen.queryByText('No transactions')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(st.refetchGateways).toHaveBeenCalledTimes(1);
    expect(st.refetchTransactions).toHaveBeenCalledTimes(1);
  });

  it('summarises gateway counts, transaction total and settled revenue per currency', () => {
    st.total = 42;
    renderPage();
    expect(screen.getByText('2 configured')).toBeInTheDocument();
    expect(statValue('Gateways')).toHaveTextContent(/^2$/);
    expect(statValue('Active')).toHaveTextContent(/^1$/);
    expect(statValue('Transactions')).toHaveTextContent(/^42$/);
    expect(statValue('Revenue')).toHaveTextContent(/^KES 2500\.00$/);
  });

  it('lists each gateway with its live/test mode, active switch and created date', () => {
    renderPage();
    const m = gatewayRow('MPESA');
    expect(within(m).getByText('Live')).toBeInTheDocument();
    expect(within(m).getByRole('switch')).toBeChecked();
    expect(within(m).getByText('Feb 3, 2026')).toBeInTheDocument();
    const s = gatewayRow('STRIPE');
    expect(within(s).getByText('Test')).toBeInTheDocument();
    expect(within(s).getByRole('switch')).not.toBeChecked();
  });

  it('toggling a supported gateway calls toggleGateway with its id and the new state', () => {
    renderPage();
    fireEvent.click(within(gatewayRow('STRIPE')).getByRole('switch'));
    expect(st.toggleGateway).toHaveBeenCalledWith({ id: 'g-stripe', is_active: true });
  });

  it('locks a coming-soon provider: shown inactive with disabled switch and settings, never toggled', () => {
    st.gateways = [paystack];
    renderPage();
    const row = gatewayRow('PAYSTACK');
    expect(within(row).getByText('Coming soon')).toBeInTheDocument();
    const sw = within(row).getByRole('switch');
    expect(sw).not.toBeChecked();
    expect(sw).toBeDisabled();
    expect(within(row).getByRole('button', { name: 'Settings' })).toBeDisabled();
    fireEvent.click(sw);
    expect(st.toggleGateway).not.toHaveBeenCalled();
  });

  it('lists recent transactions with method, status and currency-qualified amount', () => {
    renderPage();
    expect(screen.getByText('1 transactions loaded')).toBeInTheDocument();
    const row = screen.getByText('KES 2500.00', { selector: 'td' }).closest('tr');
    if (!row) throw new Error('no tx row');
    expect(within(row).getByText('mpesa')).toBeInTheDocument();
    expect(within(row).getByText('completed')).toBeInTheDocument();
  });

  it('shows empty states for no gateways, no transactions and no completed revenue', () => {
    st.gateways = [];
    st.transactions = [];
    st.settledAggregates = [];
    st.total = 0;
    renderPage();
    expect(screen.getByText('No payment gateways')).toBeInTheDocument();
    expect(screen.getByText('No transactions')).toBeInTheDocument();
    expect(screen.getByText('No completed revenue')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
