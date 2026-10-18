import { describe, it, expect, vi } from 'vitest';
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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

const receiptsState = vi.hoisted(() => ({
  hasMoreUnmatched: false,
  fetchMoreUnmatched: vi.fn(),
  paymentQueries: [] as Array<{ status?: string; method?: string }>,
}));

vi.mock('@/hooks/useFinance', () => ({
  usePayments: (options: { status?: string; method?: string }) => {
    receiptsState.paymentQueries.push(options);
    return {
    data: [], isLoading: false, isError: false, refetch: vi.fn(),
    hasNextPage: options.status?.includes('pending')
      ? receiptsState.hasMoreUnmatched
      : false,
    fetchNextPage: receiptsState.fetchMoreUnmatched,
    isFetchingNextPage: false,
    };
  },
  useReconcilePayment: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/pages/finance/RecentReconciledTable', () => ({
  RecentReconciledTable: (props: any) => <div data-testid="RecentReconciledTable">{props.children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: (props: any) => <div data-testid="loadingspinner" {...props} />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

import PaymentsReceipts from '@/pages/finance/PaymentsReceipts';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentsReceipts', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PaymentsReceipts />);
    expect(container).toBeTruthy();
  });

  it('renders payment option cards', () => {
    const { getAllByTestId } = wrap(<PaymentsReceipts />);
    expect(getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('renders Record Payment button', () => {
    const { getAllByTestId } = wrap(<PaymentsReceipts />);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });

  it('does not render reconcile dialog initially', () => {
    const { container } = wrap(<PaymentsReceipts />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('loads older pending payments through the server continuation', () => {
    receiptsState.hasMoreUnmatched = true;
    receiptsState.fetchMoreUnmatched.mockClear();
    const view = wrap(<PaymentsReceipts />);
    fireEvent.click(view.getByText('Reconcile M-Pesa'));
    fireEvent.click(view.getByText('Load older pending payments'));
    expect(receiptsState.fetchMoreUnmatched).toHaveBeenCalledTimes(1);
    receiptsState.hasMoreUnmatched = false;
  });

  it('requests only payment statuses the backend DTO accepts', () => {
    // PAYMENT_RESPONSE_STATUSES (backend/src/finance/dto/payment-response-vocabulary.ts)
    const accepted = ['pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified', 'disputed', 'rejected', 'flagged'];
    receiptsState.paymentQueries.length = 0;
    wrap(<PaymentsReceipts />);
    const statuses = receiptsState.paymentQueries.flatMap((q) => (q.status ? q.status.split(',') : []));
    expect(statuses.length).toBeGreaterThan(0);
    for (const status of statuses) expect(accepted).toContain(status);
    expect(statuses).not.toContain('processing');
  });
});
