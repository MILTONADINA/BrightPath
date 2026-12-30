import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mtn = vi.hoisted(() => ({
  initiateMutate: vi.fn(),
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

const invoiceState = vi.hoisted(() => ({
  data: [
    { id: 'inv-1', invoice_number: 'INV-001', total_amount: 1000, paid_amount: 200, currency: 'USD', status: 'partial' },
    { id: 'inv-2', invoice_number: 'INV-002', total_amount: 500, paid_amount: 500, currency: 'KES', status: 'paid' },
  ] as Array<Record<string, unknown>>,
  error: null as Error | null,
  fetchNextPage: vi.fn(),
  hasNextPage: false,
  isError: false,
  isFetchingNextPage: false,
  loadMoreError: null as Error | null,
  refetch: vi.fn(),
}));

vi.mock('@/hooks/useMTNMobileMoney', () => ({
  useInitiateMTNPayment: () => ({ data: [], isLoading: false, error: null, mutate: mtn.initiateMutate, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useMTNPaymentStatus: () => ({ data: [], isLoading: false, error: mtn.statusError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: mtn.refetchStatus })
}));

vi.mock('@/hooks/useFees', () => ({
  useInvoices: () => ({ ...invoiceState, isLoading: false }),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <button data-testid="select" onClick={() => onValueChange('inv-1')}>{children}</button>,
  SelectContent: ({ children }: any) => <div data-testid="selectcontent">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid="selectitem" data-value={value}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div data-testid="selectvalue">{placeholder}</div>,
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import MTNMobileMoneyPayments from '@/pages/finance/MTNMobileMoneyPayments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MTNMobileMoneyPayments', () => {
  beforeEach(() => {
    mtn.statusError = null;
    providerOutcome.checkStatus.mockClear();
    providerOutcome.checkStatus.mockResolvedValue('CONFIRMED');
    invoiceState.data = [
      { id: 'inv-1', invoice_number: 'INV-001', total_amount: 1000, paid_amount: 200, currency: 'USD', status: 'partial' },
      { id: 'inv-2', invoice_number: 'INV-002', total_amount: 500, paid_amount: 500, currency: 'KES', status: 'paid' },
    ];
    invoiceState.error = null;
    invoiceState.fetchNextPage.mockReset();
    invoiceState.hasNextPage = false;
    invoiceState.isError = false;
    invoiceState.isFetchingNextPage = false;
    invoiceState.loadMoreError = null;
    invoiceState.refetch.mockReset();
  });

  it('keeps Initiate Payment disabled until an invoice and phone number are chosen, charging nothing', () => {
    mtn.initiateMutate.mockClear();
    wrap(<MTNMobileMoneyPayments />);
    const initiate = screen.getByRole('button', { name: 'Initiate Payment' });
    expect(initiate).toBeDisabled();
    expect(screen.getByPlaceholderText('e.g. 256771234567')).toHaveValue('');
    fireEvent.click(initiate);
    expect(mtn.initiateMutate).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('lists only invoices with an outstanding balance in the picker', () => {
    const { getAllByTestId } = wrap(<MTNMobileMoneyPayments />);
    const items = getAllByTestId('selectitem');
    // INV-001 has 800 outstanding; INV-002 is fully paid and excluded.
    expect(items).toHaveLength(1);
    expect(items[0].getAttribute('data-value')).toBe('inv-1');
    expect(items[0].textContent).toContain('INV-001');
  });

  it('uses the selected invoice currency for display and initiation', () => {
    mtn.initiateMutate.mockClear();
    wrap(<MTNMobileMoneyPayments />);

    fireEvent.click(screen.getByTestId('select'));
    fireEvent.change(screen.getByPlaceholderText('e.g. 256771234567'), {
      target: { value: '256700000000' },
    });
    expect(screen.getAllByText('USD').length).toBeGreaterThan(0);
    expect(screen.getAllByDisplayValue('$ 800').length).toBeGreaterThan(0);
    expect(screen.queryByText('UGX')).toBeNull();

    fireEvent.click(screen.getByTestId('button'));
    expect(mtn.initiateMutate).toHaveBeenCalledWith(
      // INV-MONEY-002: the outstanding balance leaves as an exact decimal string.
      { invoiceId: 'inv-1', phoneNumber: '256700000000', amount: '800.00', currency: 'USD' },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('surfaces a status outage after initiation instead of offering another charge', async () => {
    mtn.statusError = new Error('status unavailable');
    mtn.refetchStatus.mockClear();
    mtn.initiateMutate.mockImplementationOnce((_variables, options) => {
      options?.onSuccess?.({ paymentId: 'pay-1' });
    });
    wrap(<MTNMobileMoneyPayments />);

    fireEvent.click(screen.getByTestId('select'));
    fireEvent.change(screen.getByPlaceholderText('e.g. 256771234567'), {
      target: { value: '256700000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Initiate Payment' }));

    // FR-010: an unknown provider outcome offers reconciliation by the
    // original reference only; the charge control stays locked.
    expect(screen.getByRole('heading', { name: 'We could not confirm this yet' })).toBeTruthy();
    expect(screen.getByText('pay-1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Initiate Payment' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(providerOutcome.checkStatus).toHaveBeenCalledWith('pay-1'));
    await waitFor(() => expect(screen.getByText('Confirmed. This was recorded.')).toBeTruthy());
    await waitFor(() => expect(mtn.refetchStatus).toHaveBeenCalledTimes(1));
    mtn.statusError = null;
  });

  it('loads older invoices so an outstanding invoice beyond row 100 is reachable', () => {
    invoiceState.data = Array.from({ length: 100 }, (_, index) => ({
      id: `paid-${index + 1}`, invoice_number: `PAID-${index + 1}`,
      total_amount: '100.00', paid_amount: '100.00', currency: 'GHS', status: 'paid',
    }));
    invoiceState.hasNextPage = true;
    const { rerender } = wrap(<MTNMobileMoneyPayments />);

    fireEvent.click(screen.getByRole('button', { name: 'Load older invoices' }));
    expect(invoiceState.fetchNextPage).toHaveBeenCalledTimes(1);

    invoiceState.data = [...invoiceState.data, {
      id: 'older-outstanding', invoice_number: 'OLDER-OUTSTANDING',
      total_amount: '731.25', paid_amount: '0.00', currency: 'GHS', status: 'overdue',
    }];
    invoiceState.hasNextPage = false;
    rerender(<QueryClientProvider client={qc}><MemoryRouter><MTNMobileMoneyPayments /></MemoryRouter></QueryClientProvider>);

    const items = screen.getAllByTestId('selectitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveAttribute('data-value', 'older-outstanding');
  });

  it('preserves the payable picker and retries a failed continuation in place', () => {
    invoiceState.hasNextPage = true;
    invoiceState.loadMoreError = new Error('older page unavailable');
    wrap(<MTNMobileMoneyPayments />);

    expect(screen.getAllByTestId('selectitem')[0]).toHaveTextContent('INV-001');
    expect(screen.getByRole('alert')).toHaveTextContent('invoices already loaded are still available');
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading older invoices' }));
    expect(invoiceState.fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('renders an initial invoice failure separately and retries the first page', () => {
    invoiceState.data = [];
    invoiceState.error = new Error('invoice list unavailable');
    invoiceState.isError = true;
    wrap(<MTNMobileMoneyPayments />);

    expect(screen.getByText('Invoices unavailable')).toBeTruthy();
    fireEvent.click(screen.getByText('Retry invoices'));
    expect(invoiceState.refetch).toHaveBeenCalledTimes(1);
  });
});
