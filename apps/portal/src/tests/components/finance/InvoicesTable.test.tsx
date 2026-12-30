import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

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

vi.mock('@/types/common', () => ({}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

let mockInvoicesData: any[] = [];
let desktopTableProps: any = null;
let stripeDialogProps: any = null;
let mockHasNextPage = false;
let mockIsMobile = false;
let mockLoadMoreError: Error | null = null;
const mockFetchNextPage = vi.fn();
const mockRestartFromFirstPage = vi.fn();
let mockSnapshotConflict = false;
vi.mock('@/hooks/useFees', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  // useInvoices is the data source InvoicesTable filters; make it controllable.
  mocked.useInvoices = () => ({
    data: mockInvoicesData,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    hasNextPage: mockHasNextPage,
    fetchNextPage: mockFetchNextPage,
    isFetchingNextPage: false,
    loadMoreError: mockLoadMoreError,
    restartFromFirstPage: mockRestartFromFirstPage,
    snapshotConflict: mockSnapshotConflict,
  });
  return mocked;
});

vi.mock('@/hooks/useMobile', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  // Force desktop table path so the status-filter test inspects InvoicesDesktopTable.
  mocked.useIsMobile = () => mockIsMobile;
  return mocked;
});

vi.mock('@/hooks/usePdf', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: ({ children, ...props }: any) => <div data-testid="mpesapaymentdialog" {...props}>{children}</div>
}));

vi.mock('@/components/fees/StripePaymentDialog', () => ({
  StripePaymentDialog: (props: any) => {
    stripeDialogProps = props;
    return <div data-testid="stripepaymentdialog" />;
  }
}));

vi.mock('@/components/finance/InvoicesDesktopTable', () => ({
  InvoicesDesktopTable: (props: any) => {
    desktopTableProps = props;
    return (
      <div data-testid="InvoicesDesktopTable" data-count={props.invoices?.length ?? 0}>
        {(props.invoices ?? []).map((i: any) => (
          <div key={i.id} data-testid={'row-' + i.id}>{i.invoice_number}</div>
        ))}
      </div>
    );
  }
}));

vi.mock('@/components/finance/InvoiceCard', () => ({
  InvoiceCard: (props: any) => <div data-testid="InvoiceCard">{props.children || 'InvoiceCard'}</div>
}));

import InvoicesTable from '@/components/finance/InvoicesTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const makeInvoice = (over: Record<string, unknown> = {}) => ({
  id: 'inv1', invoice_number: 'INV-001', student_id: 's1', term_id: 't1',
  total_amount: 100, paid_amount: 0, status: 'overdue', due_date: '2026-01-01',
  created_at: '2026-01-01', updated_at: '2026-01-01', created_by: null, notes: null,
  students: { first_name: 'A', last_name: 'B', admission_number: 'ADM-1' },
  ...over,
});

describe('InvoicesTable', () => {
  beforeEach(() => {
    mockInvoicesData = [];
    desktopTableProps = null;
    stripeDialogProps = null;
    mockHasNextPage = false;
    mockIsMobile = false;
    mockLoadMoreError = null;
    mockFetchNextPage.mockReset();
    mockRestartFromFirstPage.mockReset();
    mockSnapshotConflict = false;
  });

  it('filters rows client-side by invoice number, student name or admission number, case-insensitively', () => {
    mockInvoicesData = [
      makeInvoice({ id: 'inv1', invoice_number: 'INV-001', students: { first_name: 'Amina', last_name: 'Otieno', admission_number: 'ADM-1' } }),
      makeInvoice({ id: 'inv2', invoice_number: 'INV-002', students: { first_name: 'Brian', last_name: 'Kip', admission_number: 'ADM-2' } }),
    ];
    const { getByTestId, queryByTestId, rerender } = wrap(<InvoicesTable searchQuery="amina otieno" />);
    expect(getByTestId('row-inv1')).toBeTruthy();
    expect(queryByTestId('row-inv2')).toBeNull();

    const again = (q: string) => (
      <QueryClientProvider client={qc}><MemoryRouter><InvoicesTable searchQuery={q} /></MemoryRouter></QueryClientProvider>
    );
    rerender(again('adm-2'));
    expect(queryByTestId('row-inv1')).toBeNull();
    expect(getByTestId('row-inv2')).toBeTruthy();

    rerender(again('inv-00'));
    expect(getByTestId('InvoicesDesktopTable').getAttribute('data-count')).toBe('2');

    rerender(again('nobody'));
    expect(getByTestId('InvoicesDesktopTable').getAttribute('data-count')).toBe('0');
  });

  // R6-28: statusFilter pre-filters rows to the matching status only.
  it('shows only matching-status invoices when statusFilter is set', () => {
    mockInvoicesData = [
      makeInvoice({ id: 'inv1', invoice_number: 'INV-001', status: 'overdue' }),
      makeInvoice({ id: 'inv2', invoice_number: 'INV-002', status: 'paid' }),
    ];
    const { getByTestId, queryByTestId } = wrap(<InvoicesTable searchQuery="" statusFilter="overdue" />);
    expect(getByTestId('InvoicesDesktopTable').getAttribute('data-count')).toBe('1');
    expect(getByTestId('row-inv1')).toBeTruthy();
    expect(queryByTestId('row-inv2')).toBeNull();
  });

  it('shows all statuses when no statusFilter (backward compatible)', () => {
    mockInvoicesData = [
      makeInvoice({ id: 'inv1', status: 'overdue' }),
      makeInvoice({ id: 'inv2', invoice_number: 'INV-002', status: 'paid' }),
    ];
    const { getByTestId } = wrap(<InvoicesTable searchQuery="" />);
    expect(getByTestId('InvoicesDesktopTable').getAttribute('data-count')).toBe('2');
  });

  it('renders the tagged older invoice when complete query data is searched', () => {
    mockInvoicesData = [
      ...Array.from({ length: 100 }, (_, index) => makeInvoice({
        id: `newer-${index + 1}`,
        invoice_number: `INV-NEWER-${index + 1}`,
      })),
      makeInvoice({ id: 'older-101', invoice_number: 'INV-OLDER-TAGGED' }),
    ];

    const { getByTestId, queryByTestId } = wrap(
      <InvoicesTable searchQuery="OLDER-TAGGED" />
    );

    expect(getByTestId('InvoicesDesktopTable').getAttribute('data-count')).toBe('1');
    expect(getByTestId('row-older-101')).toHaveTextContent('INV-OLDER-TAGGED');
    expect(queryByTestId('row-newer-1')).toBeNull();
  });

  it('offers a continuation control when the server says older invoices exist', () => {
    mockInvoicesData = [makeInvoice()];
    mockHasNextPage = true;
    const { getByRole } = wrap(<InvoicesTable searchQuery="" />);

    fireEvent.click(getByRole('button', { name: 'Load older invoices' }));
    expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('offers the same continuation control in the mounted mobile layout', () => {
    mockInvoicesData = [makeInvoice()];
    mockHasNextPage = true;
    mockIsMobile = true;
    const { getByRole } = wrap(<InvoicesTable searchQuery="" />);

    fireEvent.click(getByRole('button', { name: 'Load older invoices' }));
    expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('retains invoice rows and retries a failed continuation in place', () => {
    mockInvoicesData = [makeInvoice({ id: 'retained', invoice_number: 'INV-RETAINED' })];
    mockHasNextPage = true;
    mockLoadMoreError = new Error('older page unavailable');
    const { getByRole, getByTestId, queryByTestId } = wrap(<InvoicesTable searchQuery="" />);

    expect(getByTestId('row-retained')).toHaveTextContent('INV-RETAINED');
    expect(queryByTestId('emptystate')).toBeNull();
    expect(getByRole('alert')).toHaveTextContent('invoices already loaded are still available');
    fireEvent.click(getByRole('button', { name: 'Retry loading older invoices' }));
    expect(mockFetchNextPage).toHaveBeenCalledTimes(1);
  });

  it('shows a restart action instead of an empty-state claim after snapshot conflict', () => {
    mockInvoicesData = [];
    mockSnapshotConflict = true;
    const { getByRole, queryByTestId } = wrap(<InvoicesTable searchQuery="" />);

    expect(queryByTestId('emptystate')).toBeNull();
    expect(getByRole('alert')).toHaveTextContent('avoid showing a mixed snapshot');
    fireEvent.click(getByRole('button', { name: 'Restart from first page' }));
    expect(mockRestartFromFirstPage).toHaveBeenCalledTimes(1);
  });

  it('derives an exact two-decimal Stripe balance from Decimal strings', () => {
    mockInvoicesData = [makeInvoice({
      total_amount: '9352.22',
      paid_amount: '7479.40',
      status: 'partial',
    })];
    wrap(<InvoicesTable searchQuery="" />);

    act(() => desktopTableProps.onStripePayment(mockInvoicesData[0]));

    expect(stripeDialogProps.balance).toBe('1872.82');
    expect(stripeDialogProps.balance).not.toBe('1872.8199999999997');
  });
});
