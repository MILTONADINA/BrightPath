import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

const { paymentQuery } = vi.hoisted(() => ({
  paymentQuery: {
    data: [] as Array<Record<string, unknown>> | undefined,
    isLoading: false,
    isError: false,
    isSuccess: true,
    error: null as Error | null,
    refetch: vi.fn(),
  },
}));

vi.mock('@/lib/api/financial/payment-reversals', () => ({
  requestPaymentReversal: vi.fn(),
}));
vi.mock('@/hooks/queries/usePayments', () => ({
  usePaymentHistory: () => paymentQuery,
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant: _variant, size: _size, sx: _sx, ...props }: any) => (
    <button {...props}>{children}</button>
  )
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry, retryLabel }: any) => (
    <div role="alert">
      <span>{title}</span>
      <span>{message}</span>
      <button onClick={retry}>{retryLabel}</button>
    </div>
  ),
}));

import { PaymentHistoryView } from '@/components/finance/PaymentHistoryView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentHistoryView', () => {
  beforeEach(() => {
    paymentQuery.data = [];
    paymentQuery.isLoading = false;
    paymentQuery.isError = false;
    paymentQuery.isSuccess = true;
    paymentQuery.error = null;
    paymentQuery.refetch.mockReset();
  });

  it('renders a retryable outage, not an empty ledger, and blocks export', () => {
    paymentQuery.data = undefined;
    paymentQuery.isError = true;
    paymentQuery.isSuccess = false;
    paymentQuery.error = new Error('finance API offline');

    const { getByRole, getByText, queryByText } = wrap(<PaymentHistoryView />);

    expect(getByRole('alert').textContent).toContain('Payment history unavailable');
    expect(getByRole('alert').textContent).toContain('ledger could not be loaded');
    expect(queryByText('No payment history found')).toBeNull();
    expect(getByRole('button', { name: /Export CSV/i })).toBeDisabled();
    fireEvent.click(getByText('Retry payment history'));
    expect(paymentQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves the genuine successful empty-ledger state', () => {
    const { getByRole, getByText, queryByRole } = wrap(<PaymentHistoryView />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('No payment history found')).toBeTruthy();
    expect(getByRole('button', { name: /Export CSV/i })).not.toBeDisabled();
  });

  it('preserves a successful payment row and export action', () => {
    paymentQuery.data = [{
      id: 'payment-visible-1',
      amount: 875,
      currency: 'KES',
      payment_type: 'tuition',
      payment_method: 'mpesa',
      status: 'completed',
      transaction_id: 'TX-VISIBLE-1',
      transaction_ref: null,
      description: 'Tagged payment',
      created_at: '2026-08-01T10:00:00.000Z',
    }];

    const { getByRole, getByText, queryByRole } = wrap(<PaymentHistoryView />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('TX-VISIBLE-1')).toBeTruthy();
    expect(getByText('Tagged payment')).toBeTruthy();
    expect(getByText('Showing 1 of 1 transactions')).toBeTruthy();
    expect(getByRole('button', { name: /Export CSV/i })).not.toBeDisabled();
  });

  it('offers a reversal action only on completed manual payments, and opens the request dialog', () => {
    paymentQuery.data = [
      {
        id: 'payment-cash-1',
        amount: 500,
        currency: 'KES',
        payment_type: 'tuition',
        payment_method: 'cash',
        status: 'completed',
        transaction_id: 'TX-CASH-1',
        transaction_ref: null,
        description: 'Manual cash',
        created_at: '2026-08-02T10:00:00.000Z',
      },
      {
        id: 'payment-mpesa-1',
        amount: 300,
        currency: 'KES',
        payment_type: 'tuition',
        payment_method: 'mpesa',
        status: 'completed',
        transaction_id: 'TX-MPESA-1',
        transaction_ref: null,
        description: 'Provider capture',
        created_at: '2026-08-03T10:00:00.000Z',
      },
      {
        id: 'payment-cash-pending',
        amount: 200,
        currency: 'KES',
        payment_type: 'tuition',
        payment_method: 'cash',
        status: 'pending',
        transaction_id: 'TX-CASH-P',
        transaction_ref: null,
        description: 'Not settled',
        created_at: '2026-08-04T10:00:00.000Z',
      },
    ];

    const { getAllByRole, getByText } = wrap(<PaymentHistoryView />);

    const actions = getAllByRole('button', { name: 'Request reversal' });
    expect(actions).toHaveLength(1);
    fireEvent.click(actions[0]);
    expect(getByText('Request payment reversal')).toBeTruthy();
  });

  it('offers only status filters the backend export DTO accepts', () => {
    const { getAllByRole, getByRole, queryByRole } = wrap(<PaymentHistoryView />);

    const comboboxes = getAllByRole('combobox');
    fireEvent.mouseDown(comboboxes[comboboxes.length - 1]);

    expect(getByRole('option', { name: 'Pending' })).toBeTruthy();
    expect(getByRole('option', { name: 'Completed' })).toBeTruthy();
    expect(queryByRole('option', { name: 'Processing' })).toBeNull();
  });
});
