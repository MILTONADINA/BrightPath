import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const child = { id: 'stu-1', first_name: 'Ada', last_name: 'L' };

vi.mock('@/hooks/useStudents', () => ({
  useChildrenForParent: () => ({ data: [child], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

// The DECLARED member names. Mocking `studentPortalService: vi.fn()` accepted
// any property access, so the suite could not tell a typed member from a
// runtime-only augmentation the compiler cannot check.
const invoices = vi.hoisted(() => ({ rows: [] as unknown[], getPayments: vi.fn(async () => []) }));
vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {
    getStudentInvoices: vi.fn(async () => invoices.rows),
    getStudentPayments: invoices.getPayments,
  },
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (n: number, code = 'KES') => `${code} ${n}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ error }: any) => <div data-testid="errorstate">{error.message}</div> }));

vi.mock('@/pages/parent/ChildFeesComponents', () => ({
  InvoicesTable: (props: any) => <div data-testid="InvoicesTable">{props.children || 'InvoicesTable'}</div>,
  PaymentHistoryTable: (props: any) => <div data-testid="PaymentHistoryTable">{props.children || 'PaymentHistoryTable'}</div>
}));

import ChildFees from '@/pages/parent/ChildFees';

// A FRESH client per render: the query keys are stable across tests, so a
// shared client replays the first test's payload into every later one.
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('ChildFees', () => {
  it('auto-selects the only child, reads its invoices for the tenant and then payments for those invoice ids', async () => {
    invoices.rows = [
      { id: 'i1', status: 'pending', currency: 'KES', total_amount: 100, paid_amount: 0 },
      { id: 'i2', status: 'paid', currency: 'KES', total_amount: 50, paid_amount: 50 },
    ];
    invoices.getPayments.mockClear();
    const { studentPortalService } = await import('@/lib/api/student-portal');
    vi.mocked(studentPortalService.getStudentInvoices).mockClear();
    wrap(<ChildFees />);
    expect(await screen.findByTestId('PaymentHistoryTable')).toBeInTheDocument();
    expect(screen.getByTestId('InvoicesTable')).toBeInTheDocument();
    expect(studentPortalService.getStudentInvoices).toHaveBeenCalledWith('stu-1', 't1');
    await vi.waitFor(() => expect(invoices.getPayments).toHaveBeenCalledWith(['i1', 'i2'], 't1'));
    expect(screen.queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('surfaces a payment-history outage instead of an empty history', async () => {
    invoices.rows = [{ id: 'i1', status: 'pending', currency: 'KES', total_amount: 100, paid_amount: 0 }];
    invoices.getPayments.mockRejectedValueOnce(new Error('payments offline'));
    wrap(<ChildFees />);
    expect(await screen.findByTestId('errorstate')).toHaveTextContent('payments offline');
    expect(screen.queryByTestId('PaymentHistoryTable')).not.toBeInTheDocument();
  });

  // The tiles reduced over the RAW invoice feed, which carries every status
  // (the endpoint passes `undefined` for status, so no predicate is added), so
  // a cancelled or refunded invoice's total was presented to a parent as money
  // they owe. The table below must still SHOW the void as a row.
  describe('REGRESSION: voided invoices are not debt', () => {
    it('excludes cancelled, refunded and draft from the tiles', async () => {
      invoices.rows = [
        { id: 'i1', status: 'pending', currency: 'KES', total_amount: 1000, paid_amount: 400 },
        { id: 'i2', status: 'cancelled', currency: 'KES', total_amount: 9000, paid_amount: 0 },
        { id: 'i3', status: 'refunded', currency: 'KES', total_amount: 5000, paid_amount: 0 },
        { id: 'i4', status: 'draft', currency: 'KES', total_amount: 7000, paid_amount: 0 },
      ];
      const { findByText, container } = wrap(<ChildFees />);
      // Owed = 1000 - 400 from the single real invoice.
      await findByText('KES 600.00');
      const text = container.textContent || '';
      expect(text).not.toContain('KES 21600.00');
      expect(text).not.toContain('KES 22000.00');
    });

    it('labels the tiles in the invoice currency, not a KES literal', async () => {
      invoices.rows = [
        { id: 'i1', status: 'pending', currency: 'NGN', total_amount: 1000, paid_amount: 0 },
      ];
      const { findAllByText } = wrap(<ChildFees />);
      // Owed and Invoiced both read 1000 here; the point is the UNIT.
      expect((await findAllByText('NGN 1000.00')).length).toBeGreaterThan(0);
    });

    it('calls the members that are on the declared service type', async () => {
      invoices.rows = [];
      wrap(<ChildFees />);
      const { studentPortalService } = await import('@/lib/api/student-portal');
      await vi.waitFor(() =>
        expect(studentPortalService.getStudentInvoices).toHaveBeenCalled(),
      );
    });

    it('subtracts Decimal strings in minor units without float residue', async () => {
      invoices.rows = [
        { id: 'i1', status: 'partial', currency: 'KES', total_amount: '100.30', paid_amount: '100.20' },
      ];
      const { findByText, queryByText } = wrap(<ChildFees />);

      await findByText('KES 0.10');
      expect(queryByText(/0\.099999/)).not.toBeInTheDocument();
    });
  });
});
