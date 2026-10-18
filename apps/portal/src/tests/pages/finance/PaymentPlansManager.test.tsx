import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const paymentPlansState: {
  plans: unknown[];
  totalPlans: number;
  statusCounts: Record<string, number>;
  hasMorePlans: boolean;
  isLoadingMorePlans: boolean;
  loadMorePlans: ReturnType<typeof vi.fn>;
  loadMoreError: unknown;
  restartFromFirstPage: ReturnType<typeof vi.fn>;
  snapshotConflict: boolean;
  isLoading: boolean;
  error: unknown;
} = {
  plans: [], totalPlans: 0, statusCounts: {}, hasMorePlans: false,
  isLoadingMorePlans: false, loadMorePlans: vi.fn(), loadMoreError: null,
  restartFromFirstPage: vi.fn(), snapshotConflict: false,
  isLoading: false, error: null,
};
vi.mock('@/hooks/usePaymentPlans', () => ({
  usePaymentPlans: () => ({ ...paymentPlansState, createPlan: vi.fn(), isCreating: false })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, message, retry, retryLabel, title, ...props }: any) => (
    <div data-testid="errorstate" {...props}>
      {title}
      {message}
      {children}
      {retry ? <button onClick={retry}>{retryLabel}</button> : null}
    </div>
  )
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

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import PaymentPlansManager from '@/pages/finance/PaymentPlansManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentPlansManager', () => {
  beforeEach(() => {
    paymentPlansState.plans = [];
    paymentPlansState.totalPlans = 0;
    paymentPlansState.statusCounts = {};
    paymentPlansState.hasMorePlans = false;
    paymentPlansState.isLoadingMorePlans = false;
    paymentPlansState.loadMorePlans.mockReset();
    paymentPlansState.loadMoreError = null;
    paymentPlansState.restartFromFirstPage.mockReset();
    paymentPlansState.snapshotConflict = false;
    paymentPlansState.isLoading = false;
    paymentPlansState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<PaymentPlansManager />);
    expect(container).toBeTruthy();
  });

  it('renders a detailed API-shaped plan without crashing', () => {
    paymentPlansState.plans = [
      {
        id: 'p1', total_amount: '100.00', currency: 'GHS', status: 'active',
        student: { first_name: 'Brian', last_name: 'Mwangi', admission_number: 'S2' },
        installments: [{ id: 'i1', due_date: '2026-02-01', amount: '100.00', status: 'pending', paid_date: null }],
      },
    ];
    const { getAllByText, getByText } = wrap(<PaymentPlansManager />);
    expect(getByText('Brian Mwangi')).toBeTruthy();
    expect(getByText('Feb 1, 2026')).toBeTruthy();
    expect(getByText('0/1')).toBeTruthy();
    expect(getAllByText(formatStoredFeeMoney('100.00', 'GHS'))).toHaveLength(2);
  });

  it('derives paid progress from the detailed endpoint installment rows', () => {
    paymentPlansState.plans = [
      {
        id: 'p2', total_amount: '300.00', currency: 'NGN', status: 'active',
        student: { first_name: 'Asha', last_name: 'Otieno', admission_number: 'S1' },
        installments: [
          { id: 'i1', due_date: '2026-01-01', amount: '100.00', status: 'paid', paid_date: '2026-01-01' },
          { id: 'i2', due_date: '2026-01-08', amount: '100.00', status: 'pending', paid_date: null },
          { id: 'i3', due_date: '2026-01-15', amount: '100.00', status: 'pending', paid_date: null },
        ],
      },
    ];
    const { getByText } = wrap(<PaymentPlansManager />);
    expect(getByText('1/3')).toBeTruthy();
    // Start date falls back to the first schedule due_date.
    expect(getByText('Jan 1, 2026')).toBeTruthy();
  });

  it('renders the canonical cancelled-plan aggregate instead of a nonexistent defaulted status', () => {
    paymentPlansState.totalPlans = 3;
    paymentPlansState.statusCounts = { active: 1, completed: 1, cancelled: 1 };
    const { getByText, queryByText } = wrap(<PaymentPlansManager />);

    expect(getByText('Cancelled')).toBeTruthy();
    expect(queryByText('Defaulted')).toBeNull();
  });

  it('REGRESSION: exposes continuation after the first 20 plans', () => {
    paymentPlansState.plans = Array.from({ length: 20 }, (_, index) => ({
      id: `p-${index}`,
      total_amount: '100.00',
      currency: 'KES',
      status: 'active',
      student: { first_name: `Student${index}`, last_name: 'Test', admission_number: `S${index}` },
      installments: [{ id: `i-${index}`, due_date: '2026-02-01', amount: '100.00', status: 'pending', paid_date: null }],
    }));

    paymentPlansState.totalPlans = 21;
    paymentPlansState.statusCounts = { active: 21 };
    paymentPlansState.hasMorePlans = true;
    paymentPlansState.loadMorePlans.mockClear();

    const { getByRole, getByText, queryByText } = wrap(<PaymentPlansManager />);
    expect(getByText('Student0 Test')).toBeTruthy();
    expect(queryByText('Student20 Test')).toBeNull();
    fireEvent.click(getByRole('button', { name: 'Load older plans (1 remaining)' }));
    expect(paymentPlansState.loadMorePlans).toHaveBeenCalledTimes(1);
  });

  it('keeps loaded plans visible and offers an in-place continuation retry', () => {
    paymentPlansState.plans = [{
      id: 'p-1',
      total_amount: '100.00',
      currency: 'KES',
      status: 'active',
      student: { first_name: 'Ada', last_name: 'Obi', admission_number: 'S1' },
      installments: [{ id: 'i-1', due_date: '2026-02-01', amount: '100.00', status: 'pending', paid_date: null }],
    }];
    paymentPlansState.totalPlans = 2;
    paymentPlansState.hasMorePlans = true;
    paymentPlansState.loadMoreError = new Error('older page unavailable');

    const { getByRole, getByText, queryByTestId } = wrap(<PaymentPlansManager />);

    expect(getByText('Ada Obi')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
    expect(getByRole('alert')).toHaveTextContent('plans already loaded are still available');
    fireEvent.click(getByRole('button', { name: 'Retry loading older plans' }));
    expect(paymentPlansState.loadMorePlans).toHaveBeenCalledTimes(1);
  });

  it('quarantines stale plans and restarts the authoritative first page', () => {
    paymentPlansState.plans = [{
      id: 'stale-plan',
      total_amount: '100.00',
      currency: 'KES',
      status: 'active',
      student: { first_name: 'Stale', last_name: 'Student', admission_number: 'S1' },
      installments: [],
    }];
    paymentPlansState.snapshotConflict = true;

    const { getByRole, getByTestId, queryByText } = wrap(<PaymentPlansManager />);

    expect(getByTestId('errorstate')).toHaveTextContent('Payment plans changed while loading');
    expect(queryByText('Stale Student')).toBeNull();
    fireEvent.click(getByRole('button', { name: 'Restart payment plans' }));
    expect(paymentPlansState.restartFromFirstPage).toHaveBeenCalledTimes(1);
    expect(paymentPlansState.loadMorePlans).not.toHaveBeenCalled();
  });
});
