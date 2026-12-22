import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const invoicesState = {
  data: null as unknown,
  error: null as unknown,
  fetchNextPage: vi.fn(),
  hasNextPage: false,
  isError: false,
  isFetchingNextPage: false,
  isLoading: true,
  loadMoreError: null as unknown,
  refetch: vi.fn(),
};
const mockDeleteInvoice = vi.fn();
const useInvoicesFilters: unknown[] = [];

vi.mock('@/hooks/useFees', () => ({
  useInvoices: (filters: unknown) => {
    useInvoicesFilters.push(filters);
    return { ...invoicesState, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  },
  useDeleteInvoice: () => ({ data: null, isLoading: true, error: null, mutate: mockDeleteInvoice, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ open, onConfirm, confirmText }: any) => open
    ? <button data-testid="confirmationdialog" onClick={onConfirm}>{confirmText}</button>
    : null
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

vi.mock('@/components/fees/InvoiceExportDialog', () => ({
  InvoiceExportDialog: (props: any) => <div data-testid="InvoiceExportDialog">{props.children || 'InvoiceExportDialog'}</div>
}));

const manualPaymentProps: { last: any } = { last: null };
vi.mock('@/components/fees/ManualPaymentDialog', () => ({
  ManualPaymentDialog: (props: any) => {
    manualPaymentProps.last = props;
    return <div data-testid="ManualPaymentDialog">{props.children || 'ManualPaymentDialog'}</div>;
  }
}));

vi.mock('@/components/fees/InvoiceDialog', () => ({
  CreateInvoiceDialog: (props: any) => <div data-testid="CreateInvoiceDialog">{props.children || 'CreateInvoiceDialog'}</div>
}));

import { InvoicesTab } from '@/components/fees/InvoicesTab';
import { toast } from 'sonner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('InvoicesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoicesState.error = null;
    invoicesState.hasNextPage = false;
    invoicesState.isError = false;
    invoicesState.isFetchingNextPage = false;
    invoicesState.loadMoreError = null;
  });

  it('requests all statuses and shows Loading... rather than the empty state while invoices load', () => {
    invoicesState.data = null;
    invoicesState.isLoading = true;
    useInvoicesFilters.length = 0;
    const { getByText, queryByText } = wrap(<InvoicesTab />);
    expect(getByText('Loading...')).toBeInTheDocument();
    expect(queryByText('No Invoices')).toBeNull();
    expect(useInvoicesFilters[0]).toEqual({ status: undefined });
  });

  it('shows the No Invoices empty state once loading finishes with no rows', () => {
    invoicesState.data = [];
    invoicesState.isLoading = false;
    const { getByText, queryByText } = wrap(<InvoicesTab />);
    expect(getByText('No Invoices')).toBeInTheDocument();
    expect(getByText('Create your first invoice for a student')).toBeInTheDocument();
    expect(queryByText('Loading...')).toBeNull();
  });

  it('passes the paid_amount remainder, not the face value, to ManualPaymentDialog', () => {
    invoicesState.isLoading = false;
    invoicesState.data = [
      {
        id: 'inv-1',
        invoice_number: 'INV-001',
        total_amount: 50000,
        paid_amount: 40000,
        currency: 'NGN',
        status: 'partial',
        due_date: '2026-01-01',
        students: { id: 's1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'A1' },
        terms: { name: 'Term 1' },
      },
    ];
    manualPaymentProps.last = null;

    const { getByTitle } = wrap(<InvoicesTab />);
    fireEvent.click(getByTitle('Record Manual Payment'));

    expect(manualPaymentProps.last).toBeTruthy();
    // The 10,000 remainder prevents an already-paid 40,000 from being charged again.
    expect(manualPaymentProps.last.outstandingAmount).toBe('10000.00');
    expect(manualPaymentProps.last.invoiceId).toBe('inv-1');
    expect(manualPaymentProps.last.studentId).toBe('s1');
    expect(manualPaymentProps.last.currency).toBe('NGN');
  });

  it('shows an error toast when cancelling an invoice fails', () => {
    invoicesState.isLoading = false;
    invoicesState.data = [
      {
        id: 'inv-1',
        invoice_number: 'INV-001',
        total_amount: 50000,
        paid_amount: 0,
        currency: 'NGN',
        status: 'pending',
        due_date: '2026-01-01',
        students: { id: 's1', first_name: 'Ada', last_name: 'Lovelace', admission_number: 'A1' },
        terms: { name: 'Term 1' },
      },
    ];

    const { getByLabelText, getByText } = wrap(<InvoicesTab />);
    fireEvent.click(getByLabelText('Delete invoice INV-001'));
    fireEvent.click(getByText('Delete'));

    const mutationOptions = mockDeleteInvoice.mock.calls[0]?.[1];
    mutationOptions.onError(new Error('Network unavailable'));

    expect(toast.error).toHaveBeenCalledWith(
      'Failed to cancel invoice: Network unavailable',
    );
  });

  it('renders invoice amounts in the invoice row currency', () => {
    invoicesState.isLoading = false;
    invoicesState.data = [{
      id: 'inv-ng', invoice_number: 'INV-NG', total_amount: 50000, paid_amount: 20000,
      currency: 'NGN', status: 'partial', due_date: '2026-01-01',
      students: { id: 's1', first_name: 'Ada', last_name: 'Lovelace' }, terms: { name: 'Term 1' },
    }];
    const { getByText, queryByText } = wrap(<InvoicesTab />);
    expect(getByText('₦ 50,000')).toBeInTheDocument();
    expect(getByText('₦ 20,000')).toBeInTheDocument();
    expect(getByText('₦ 30,000')).toBeInTheDocument();
    expect(queryByText(/KES 50,000/)).toBeNull();
  });

  it('follows invoice continuation from the mounted fees tab', () => {
    invoicesState.data = [];
    invoicesState.isLoading = false;
    invoicesState.hasNextPage = true;
    const { getByRole } = wrap(<InvoicesTab />);

    fireEvent.click(getByRole('button', { name: 'Load older invoices' }));
    expect(invoicesState.fetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('keeps loaded invoice rows visible while retrying a continuation failure', () => {
    invoicesState.data = [{
      id: 'inv-retained', invoice_number: 'INV-RETAINED', total_amount: '100.00', paid_amount: '0.00',
      currency: 'KES', status: 'pending', due_date: '2026-01-01', students: null, terms: null,
    }];
    invoicesState.isLoading = false;
    invoicesState.hasNextPage = true;
    invoicesState.loadMoreError = new Error('continuation unavailable');
    const { getByRole, getByText } = wrap(<InvoicesTab />);

    expect(getByText('INV-RETAINED')).toBeTruthy();
    expect(getByRole('alert')).toHaveTextContent('invoices already loaded are still available');
    fireEvent.click(getByRole('button', { name: 'Retry loading older invoices' }));
    expect(invoicesState.fetchNextPage).toHaveBeenCalledTimes(1);
  });
});
