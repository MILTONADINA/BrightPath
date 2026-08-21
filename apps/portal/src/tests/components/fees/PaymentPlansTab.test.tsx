import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const fetchPaymentPlansWithDetails = vi.fn();
const recordInstallmentPayment = vi.fn();
vi.mock('@/lib/api/financial', () => ({
  fetchPaymentPlansWithDetails: (...a: unknown[]) => fetchPaymentPlansWithDetails(...a),
  recordInstallmentPayment: (...a: unknown[]) => recordInstallmentPayment(...a),
}));

const toast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));

vi.mock('@/lib/utils', () => ({ formatCurrency: (n: number) => `$${n}` }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children }: any) => <td>{children}</td>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/fees/PaymentPlanDialog', () => ({
  CreatePaymentPlanDialog: () => <div data-testid="CreatePaymentPlanDialog" />,
}));

import { PaymentPlansTab } from '@/components/fees/PaymentPlansTab';

const planWithPendingInstallment = [{
  id: 'plan-1',
  total_amount: 1000,
  status: 'active',
  student: { first_name: 'Ada', last_name: 'Obi', admission_number: 'A-100' },
  installments: [
    { id: 'inst-1', amount: 500, due_date: '2026-01-01', status: 'pending', paid_date: null },
  ],
}];

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('PaymentPlansTab', () => {
  beforeEach(() => {
    fetchPaymentPlansWithDetails.mockReset();
    recordInstallmentPayment.mockReset();
    toast.mockReset();
  });

  it('renders PaymentPlansTab without crashing', () => {
    fetchPaymentPlansWithDetails.mockResolvedValue([]);
    const { container } = wrap(<PaymentPlansTab />);
    expect(container).toBeTruthy();
  });

  it('records a payment for the clicked pending installment', async () => {
    fetchPaymentPlansWithDetails.mockResolvedValue(planWithPendingInstallment);
    recordInstallmentPayment.mockResolvedValue({
      id: 'inst-1', amount: 500, due_date: '2026-01-01', status: 'paid', paid_date: '2026-06-30',
    });
    wrap(<PaymentPlansTab />);

    const btn = await screen.findByRole('button', { name: /record payment/i });
    fireEvent.click(btn);

    await waitFor(() =>
      expect(recordInstallmentPayment).toHaveBeenCalledWith('plan-1', 'inst-1')
    );
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Payment recorded' })
      )
    );
  });
});
