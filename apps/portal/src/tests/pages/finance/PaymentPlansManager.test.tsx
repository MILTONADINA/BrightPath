import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const paymentPlansState: { plans: unknown[]; isLoading: boolean; error: unknown } = { plans: [], isLoading: false, error: null };
vi.mock('@/hooks/usePaymentPlans', () => ({
  usePaymentPlans: () => ({ ...paymentPlansState, createPlan: vi.fn(), isCreating: false })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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
  it('renders without crashing', () => {
    paymentPlansState.plans = [];
    const { container } = wrap(<PaymentPlansManager />);
    expect(container).toBeTruthy();
  });

  it('renders a real API-shaped plan without crashing (installments count, no start_date/installment_amount)', () => {
    // Real backend shape: `installments` count, no installment_amount /
    // installments_paid / num_installments / start_date. The old code crashed
    // on new Date(undefined) and undefined.toLocaleString().
    paymentPlansState.plans = [
      { id: 'p1', student_id: 's1', total_amount: 1200, installments: 12, frequency: 'monthly', status: 'active', payment_schedule: [] },
    ];
    const { getByText } = wrap(<PaymentPlansManager />);
    // Per-installment amount derived from total_amount / installments = 100.
    expect(getByText('100')).toBeTruthy();
    // Progress paid/total from installments count with an empty schedule.
    expect(getByText('0/12')).toBeTruthy();
  });

  it('derives paid progress from payment_schedule status', () => {
    paymentPlansState.plans = [
      {
        id: 'p2', student_id: 's2', total_amount: 300, installments: 3, frequency: 'weekly', status: 'active',
        payment_schedule: [
          { due_date: '2026-01-01', amount: 100, status: 'paid' },
          { due_date: '2026-01-08', amount: 100, status: 'pending' },
          { due_date: '2026-01-15', amount: 100, status: 'pending' },
        ],
      },
    ];
    const { getByText } = wrap(<PaymentPlansManager />);
    expect(getByText('1/3')).toBeTruthy();
    // Start date falls back to the first schedule due_date.
    expect(getByText('Jan 1, 2026')).toBeTruthy();
  });
});
