import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const airtel = vi.hoisted(() => ({
  mutate: vi.fn(),
  statusError: null as Error | null,
  refetchStatus: vi.fn(),
}));

const providerOutcome = vi.hoisted(() => ({
  checkStatus: vi.fn(async () => 'CONFIRMED' as const),
}));

// FR-010: ProviderOutcomePanel reconciles through the backend by reference,
// not through the page's status query, so pin that boundary for this test.
vi.mock('@/components/ux/ux-provider-outcome', async () => {
  const actual = await vi.importActual<typeof import('@/components/ux/ux-provider-outcome')>('@/components/ux/ux-provider-outcome');
  return { ...actual, checkFinancePaymentStatus: providerOutcome.checkStatus };
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useAirtelMoney', () => ({
  useInitiateAirtelPayment: () => ({ data: [], isLoading: false, error: null, mutate: airtel.mutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAirtelPaymentStatus: () => ({ data: [], isLoading: false, error: airtel.statusError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: airtel.refetchStatus })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import AirtelMoneyPayments from '@/pages/finance/AirtelMoneyPayments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AirtelMoneyPayments', () => {
  beforeEach(() => {
    airtel.mutate.mockClear();
    airtel.statusError = null;
    airtel.refetchStatus.mockClear();
    providerOutcome.checkStatus.mockClear();
    providerOutcome.checkStatus.mockResolvedValue('CONFIRMED');
  });

  it('renders without crashing', () => {
    const { container, getByText, queryByText } = wrap(<AirtelMoneyPayments />);
    expect(container).toBeTruthy();
    expect(getByText('From invoice')).toBeTruthy();
    expect(getByText('Amount (invoice currency)')).toBeTruthy();
    expect(queryByText('UGX')).toBeNull();
  });

  it('keeps the send button disabled until invoice, phone, and amount are all valid', () => {
    const { getByText, getAllByTestId } = wrap(<AirtelMoneyPayments />);
    const button = getByText('Send Payment Request').closest('button')!;
    expect(button).toBeDisabled();

    const inputs = getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: 'inv-1' } });
    fireEvent.change(inputs[1], { target: { value: '+256772123456' } });
    // amount still empty -> button stays disabled (backend DTO @Min(1))
    expect(button).toBeDisabled();

    fireEvent.change(inputs[2], { target: { value: '5000' } });
    expect(button).not.toBeDisabled();
  });

  it('passes amount as an exact decimal string (MobileMoneyInitiateDto @IsExactMoney)', () => {
    const { getByText, getAllByTestId } = wrap(<AirtelMoneyPayments />);
    const inputs = getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: 'inv-1' } });
    fireEvent.change(inputs[1], { target: { value: '+256772123456' } });
    fireEvent.change(inputs[2], { target: { value: '5000' } });

    fireEvent.click(getByText('Send Payment Request').closest('button')!);

    expect(airtel.mutate).toHaveBeenCalledTimes(1);
    expect(airtel.mutate.mock.calls[0][0]).toEqual({
      invoiceId: 'inv-1',
      phoneNumber: '+256772123456',
      // INV-MONEY-002: the operator's typed text leaves as an exact decimal
      // string — never re-parsed into a float on the way to the ledger.
      amount: '5000.00',
    });
    // no `currency` in the POSTed payload — forbidNonWhitelisted would reject it
    expect(airtel.mutate.mock.calls[0][0]).not.toHaveProperty('currency');
  });

  it('surfaces a status outage after initiation instead of offering another charge', async () => {
    airtel.statusError = new Error('status unavailable');
    airtel.mutate.mockImplementationOnce((_variables, options) => {
      options?.onSuccess?.({ paymentId: 'pay-1' });
    });
    const view = wrap(<AirtelMoneyPayments />);
    const inputs = view.getAllByTestId('input');
    fireEvent.change(inputs[0], { target: { value: 'inv-1' } });
    fireEvent.change(inputs[1], { target: { value: '+256772123456' } });
    fireEvent.change(inputs[2], { target: { value: '5000' } });
    fireEvent.click(view.getByText('Send Payment Request'));

    // FR-010: an unknown provider outcome offers reconciliation by the
    // original reference only; it never claims the payment is absent.
    expect(view.getByRole('heading', { name: 'We could not confirm this yet' })).toBeTruthy();
    expect(view.getByText('pay-1')).toBeTruthy();
    expect(view.getByText('Do not submit or pay again. Check the status using the reference below.')).toBeTruthy();
    const chargeButton = view.getByText('Send Payment Request').closest('button');
    expect(chargeButton).toBeDisabled();

    fireEvent.click(view.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(providerOutcome.checkStatus).toHaveBeenCalledWith('pay-1'));
    await waitFor(() => expect(view.getByText('Confirmed. This was recorded.')).toBeTruthy());
    await waitFor(() => expect(airtel.refetchStatus).toHaveBeenCalledTimes(1));
  });
});
